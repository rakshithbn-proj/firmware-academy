## The idea

Systems code rarely calls `malloc` in a hot path, rarely tolerates an O(n) surprise inside an interrupt,
and often needs one object to sit on several lists at once. The data structures that suit it are
simple ones built with those constraints in mind: **intrusive lists**, **ring buffers**, **bitmaps**,
**fixed-block pools**, **hash tables** with bounded chains, and **timer wheels**. What matters in an
interview and in review is not the textbook complexity alone, but the **worst case**, the **memory
overhead**, and what happens when the structure is full.

**Background:** the single-producer/single-consumer ring buffer and lock-free queues are taught in [Lock-Free Data Structures](/lessons/lock-free-programming#spsc-ring-buffer-wait-free-with-two-indices). This lesson does not repeat them. A C++ pool with placement new is in [C++ Without the Heap or Exceptions](/lessons/cpp-without-heap-or-exceptions#fixed-capacity-containers-and-pools), and complexity versus constant factors is in [Throughput, Latency, Queueing and Complexity](/lessons/performance-math#complexity-and-constant-factors).

## Why it matters

Kernel, RTOS and firmware interviews at every target company include "implement X in C" questions:
a linked list with `container_of`, a memory pool, an ID allocator, an LRU cache, a timer service.
Interviewers watch for pointer discipline (no special cases, no leaks), for a defined behaviour when
the structure is exhausted, and for whether you can say what the worst case costs. The same structures
appear throughout the Linux kernel (`list_head`, `hlist`, `idr`/`ida`, the timer wheel) and in every RTOS.

All code below was compiled with `gcc -std=c11 -Wall -Wextra` and tested on the host under
AddressSanitizer and UBSan: list operations, pool exhaustion and double free, the full ID range, a
200-entry hash table with removal, and a timer wheel across a 32-bit tick wrap with re-arming timers.

## Intrusive linked lists and container_of

A textbook list allocates a node that *points to* the data. An **intrusive** list embeds the link
*in* the data object, so there is no separate allocation, insertion cannot fail, and one object can
be on several lists at once by embedding several links. `container_of` gets back from the link to the
enclosing object by subtracting the member's offset:

```c
#define container_of(ptr, type, member) \
	((type *)((char *)(ptr) - offsetof(type, member)))

struct list_node { struct list_node *next, *prev; };

static inline void list_init(struct list_node *head) { head->next = head->prev = head; }
static inline bool list_empty(const struct list_node *head) { return head->next == head; }

static inline void list_insert_before(struct list_node *pos, struct list_node *n)
{
	n->prev = pos->prev;
	n->next = pos;
	pos->prev->next = n;
	pos->prev = n;
}
#define list_add_tail(head, n) list_insert_before((head), (n))

static inline void list_del(struct list_node *n)
{
	n->prev->next = n->next;
	n->next->prev = n->prev;
	n->next = n->prev = NULL;        /* a stale use now faults instead of corrupting */
}

#define list_for_each(pos, head) \
	for ((pos) = (head)->next; (pos) != (head); (pos) = (pos)->next)

struct request {
	uint32_t id;
	struct list_node queue;          /* on the device's pending queue */
	struct list_node all;            /* on the global list, at the same time */
};
```

Design points:

- **Circular with a sentinel head.** The head is a node whose `next` and `prev` point to itself when
  empty. Insertion and deletion then have no special cases for the first or last element: four pointer
  writes, O(1), whatever the position.
- **Deletion needs no search**, because the node knows its neighbours. That is why the Linux kernel
  uses this layout (`struct list_head` in `include/linux/list.h`) for almost every list.
- **Poison after delete.** Setting the links to NULL (the kernel uses poison values such as
  `LIST_POISON1`) turns a second `list_del` or a use after removal into an immediate fault instead of
  silent corruption.
- `container_of` is only correct if the pointer really points to that member of that type. The
  kernel's version adds a compile-time type check for this reason.
- For hash buckets, the kernel uses `hlist`: a head with a single pointer halves the memory of a large
  bucket array.

## Fixed-block pools

A pool hands out blocks of one size from a static array. Allocation and release are O(1), there is no
fragmentation, and exhaustion is a defined, testable return value. The free list is threaded through
the free blocks themselves, so the bookkeeping costs nothing extra:

```c
#define POOL_BLOCK  64u                  /* bytes per block, multiple of the alignment */
#define POOL_COUNT  32u

struct pool {
	_Alignas(max_align_t) uint8_t mem[POOL_BLOCK * POOL_COUNT];
	void *free;                      /* singly linked through the free blocks themselves */
	uint32_t used;                   /* bitmap, 1 = allocated (POOL_COUNT <= 32): catches double free */
};

static void pool_init(struct pool *p)
{
	p->free = NULL;
	p->used = 0;
	for (unsigned i = POOL_COUNT; i-- > 0;) {
		void **blk = (void **)&p->mem[i * POOL_BLOCK];
		*blk = p->free;
		p->free = blk;
	}
}

static void *pool_alloc(struct pool *p)
{
	void **blk = p->free;
	if (!blk)
		return NULL;                 /* exhausted: a defined, testable outcome */
	p->free = *blk;
	p->used |= 1u << (((uint8_t *)blk - p->mem) / POOL_BLOCK);
	return blk;
}

static bool pool_free(struct pool *p, void *ptr)
{
	uintptr_t off = (uintptr_t)ptr - (uintptr_t)p->mem;
	if (off >= sizeof(p->mem) || off % POOL_BLOCK)
		return false;                /* not a block of this pool */
	uint32_t bit = 1u << (off / POOL_BLOCK);
	if (!(p->used & bit))
		return false;                /* double free */
	p->used &= ~bit;
	*(void **)ptr = p->free;
	p->free = ptr;
	return true;
}
```

- **Alignment.** Every block must satisfy the strictest alignment of anything stored in it, so the
  block size is a multiple of it and the array itself is aligned (`_Alignas(max_align_t)`).
- **Validation.** Freeing a pointer that is not a block of this pool, or freeing twice, would corrupt
  the free list. A one-bit-per-block bitmap catches both for the price of a word.
- **Concurrency.** Protect alloc and free with a critical section or a lock, or give each pool one
  owner. A pool per size class (32, 64, 256 bytes) is how RTOS memory partitions and the kernel's slab
  caches work.
- In debug builds, fill freed blocks with a pattern (such as `0xDEADBEEF`) to make use-after-free
  visible.

## Bitmaps and an ID allocator

A bitmap stores one bit per resource: IDs, DMA channels, pages, slots. Finding a free one is a scan
for a word that is not all ones, and inside it the count-trailing-zeros instruction finds the lowest
free bit in one instruction (`RBIT`+`CLZ` on Arm, `TZCNT` on x86):

```c
#define ID_WORDS 4                       /* 128 IDs */
static uint32_t id_map[ID_WORDS];        /* 1 = in use */

static int id_alloc(void)
{
	for (unsigned w = 0; w < ID_WORDS; w++) {
		uint32_t freebits = ~id_map[w];
		if (freebits) {
			unsigned b = (unsigned)__builtin_ctz(freebits);  /* lowest free bit */
			id_map[w] |= 1u << b;
			return (int)(w * 32 + b);
		}
	}
	return -1;
}

static void id_free(int id) { id_map[id / 32] &= ~(1u << (id % 32)); }
```

128 IDs cost 16 bytes. Allocation is O(words), which is small and bounded. For large maps, keep a hint
of where the last free bit was found, or a second-level bitmap of "word not full" bits, which makes
allocation O(1) at any size. The kernel's `ida` (ID allocator) and `find_first_zero_bit()` work this
way.

## Hash tables with bounded worst cases

For lookups by key (a CAN ID, a connection handle, a file descriptor), a hash table gives O(1)
average time. In systems code, the questions are what the *worst* case is and whether an attacker or
an unlucky key set can trigger it.

```c
#define HASH_BITS 6
#define HASH_SIZE (1u << HASH_BITS)

struct conn {
	uint32_t key;                    /* e.g. a CAN ID or connection handle */
	struct conn *hnext;              /* intrusive chain */
};

static struct conn *buckets[HASH_SIZE];

static inline unsigned hash32(uint32_t k)
{
	return (k * 0x9E3779B1u) >> (32 - HASH_BITS);   /* multiplicative (Fibonacci) hashing */
}

static void conn_insert(struct conn *c)
{
	unsigned b = hash32(c->key);
	c->hnext = buckets[b];
	buckets[b] = c;
}

static struct conn *conn_find(uint32_t key)
{
	for (struct conn *c = buckets[hash32(key)]; c; c = c->hnext)
		if (c->key == key)
			return c;
	return NULL;
}

static bool conn_remove(uint32_t key)
{
	for (struct conn **pp = &buckets[hash32(key)]; *pp; pp = &(*pp)->hnext) {
		if ((*pp)->key == key) {
			*pp = (*pp)->hnext;      /* pointer-to-pointer: no special case for the head */
			return true;
		}
	}
	return false;
}
```

- **Power-of-two buckets with multiplicative hashing.** Multiplying by a constant near 2³² / φ and
  keeping the top bits spreads sequential keys well (the kernel's `hash_32()` uses the same idea). A
  plain `key % size` with a power-of-two size keeps only the low bits, which for many key sets are
  all the same.
- **Pointer to pointer** in `conn_remove` makes removing the first element the same code as removing
  any other.
- **Worst case.** With chaining, all keys in one bucket makes every lookup O(n). If keys come from
  outside (network packets), use a keyed hash, as the kernel's `siphash` does, so an attacker cannot
  choose colliding keys.
- **Resizing** costs O(n) at one moment, a latency spike that is unacceptable in an interrupt or a
  real-time loop. Size the table up front, or resize incrementally. The kernel's `rhashtable` resizes
  in the background with RCU.
- Open addressing (linear probing in one array) is more cache-friendly and needs no link pointer, but
  deletion needs tombstones, and performance falls sharply above roughly 70 % load.

## Timer wheels

A timer service must support three operations: arm a timer, cancel it, and fire whatever expires on
each tick. The choice of structure decides their cost:

| Structure | Arm | Cancel | Per tick | Notes |
|---|---|---|---|---|
| Sorted linked list | O(n) | O(1) (doubly linked) | O(1) | simple; insertion cost grows with the timer count |
| Binary min-heap | O(log n) | O(log n) with an index | O(log n) per expiry | exact ordering; good for few timers with arbitrary deadlines |
| **Hashed timing wheel** | **O(1)** | **O(1)** | O(timers in the slot) | most timers are cancelled before they fire (timeouts), so cheap arm/cancel matters most |
| Hierarchical wheel | O(1) | O(1) | O(1) amortised | coarser resolution for far-future timers (Linux since 4.8) |

A single-level hashed wheel puts each timer in the slot `expires mod N`. Timers more than one
revolution away share a slot with nearer ones and are skipped until their tick comes round:

```c
#define WHEEL_SLOTS 256u                 /* power of two */

struct timer {
	struct list_node link;
	uint32_t expires;                /* absolute tick */
	void (*fn)(struct timer *);
};

struct wheel {
	struct list_node slot[WHEEL_SLOTS];
	uint32_t now;                    /* current tick */
};

static void wheel_init(struct wheel *w, uint32_t now)
{
	for (unsigned i = 0; i < WHEEL_SLOTS; i++)
		list_init(&w->slot[i]);
	w->now = now;
}

/* O(1): the slot is the expiry tick modulo the wheel size. */
static void timer_add(struct wheel *w, struct timer *t, uint32_t delay)
{
	t->expires = w->now + (delay ? delay : 1);
	list_add_tail(&w->slot[t->expires & (WHEEL_SLOTS - 1)], &t->link);
}

static void timer_cancel(struct timer *t) { list_del(&t->link); }   /* O(1) */

/* Called once per tick. Timers more than one revolution away stay in the slot. */
static void wheel_tick(struct wheel *w)
{
	struct list_node *head = &w->slot[++w->now & (WHEEL_SLOTS - 1)];
	struct list_node *pos = head->next;

	while (pos != head) {
		struct timer *t = container_of(pos, struct timer, link);
		pos = pos->next;             /* fn may re-arm t: step first */
		if (t->expires == w->now) {
			list_del(&t->link);
			t->fn(t);
		}
	}
}
```

- **Wrap-safe.** The test arms timers four ticks before the 32-bit tick counter wraps. Slot selection
  and the equality check both work modulo 2³², so wrap needs no special code. Comparisons of the form
  `expires < now` would not be safe; use the signed difference `(int32_t)(expires - now) < 0` when an
  ordering is needed.
- **Re-arming from the callback** is allowed because the loop steps to the next node before calling it.
- **Cost model.** Each tick scans one slot. With N slots and T timers, the average scan is T/N, but
  far-future timers make some slots long. Hierarchical wheels fix that. The Linux timer wheel has levels
  with coarser granularity; a far-future timer is placed in a coarse slot and fires slightly late
  rather than being cascaded down. That is acceptable for timeouts, which are almost always cancelled,
  and why precise timers use `hrtimer` (a red-black tree) instead.

## Choosing a structure

| Need | Choose | Watch out for |
|---|---|---|
| FIFO between one producer and one consumer (ISR → task) | ring buffer, power-of-two size | full versus empty; memory ordering on multi-core |
| Objects on several lists, O(1) removal | intrusive doubly linked list | use after `list_del`; type safety of `container_of` |
| Fixed-size objects without a heap | fixed-block pool | exhaustion policy; double free; alignment |
| Allocating small integer IDs or channels | bitmap with count-trailing-zeros | scanning large maps without a hint |
| Lookup by key | hash table sized up front, keyed hash for external keys | O(n) worst case; resize spikes |
| Many timeouts, mostly cancelled | hashed or hierarchical timer wheel | slot length with far timers; tick wrap |
| Few precise deadlines | min-heap or red-black tree | O(log n) per operation; rebalancing cost |

## Debug this

*A protocol stack keeps sessions on two intrusive lists: `active` and `by_peer`. Under load, a
crash happens inside `list_for_each` on `active`, with `pos` pointing into a session that was freed
a moment earlier. Session teardown calls `list_del(&s->by_peer)` and then `pool_free(s)`.*

Diagnosis: the session is still on the `active` list when its memory goes back to the pool. Removing
it from one list removes nothing from the other: each embedded link is independent. The next walk of
`active` follows a link inside a block that has been reused. Fix: teardown must delete every link the
object is on, `active` as well as `by_peer`, before freeing it. A debug build that poisons freed pool
blocks turns this into a fault on the first bad walk. Check in code review that every embedded link
member has a matching `list_del` on the free path.

## Interview answer

> **"Implement a memory pool, and tell me its properties."**
> "I'd use a static array of equal-size blocks, sized to a multiple of the strictest alignment, with
> the free list threaded through the free blocks themselves, so the overhead is one pointer for the
> head. Allocation pops the head and free pushes the block back: both O(1), no fragmentation, and when
> the pool is exhausted, allocation returns NULL. That's a defined outcome the caller must handle, and
> I'd size the pool from a worst-case analysis. Freeing an invalid pointer or freeing twice would
> corrupt the free list, so I check that the pointer lies on a block boundary inside the array, and a
> bitmap with one bit per block catches double frees. If several contexts use it, alloc and free go
> under a short critical section, or each context gets its own pool. For several sizes I'd use one pool
> per size class, which is the same idea as the kernel's slab caches and RTOS memory partitions. In a
> debug build I'd poison freed blocks so a use-after-free shows up immediately."

## References

- Linux kernel `include/linux/list.h`, `include/linux/hash.h`, `include/linux/idr.h`,
  `lib/rhashtable.c` and `kernel/time/timer.c` (header comment on the non-cascading wheel) (v6.17).
- G. Varghese and A. Lauck, "Hashed and Hierarchical Timing Wheels: Data Structures for the Efficient
  Implementation of a Timer Facility", *Proceedings of the 11th ACM SOSP*, 1987.
- D. E. Knuth, *The Art of Computer Programming*, Vol. 3, *Sorting and Searching*, section 6.4
  (hashing, including multiplicative hashing).
- J.-P. Aumasson and D. J. Bernstein, "SipHash: a fast short-input PRF", INDOCRYPT 2012.
