/*
 * confine PROGRAM [ARG...]: run a submitted program under a seccomp syscall allowlist (PW-26, ADR-045).
 *
 * The container already limits files, network, memory and processes, but its seccomp profile must allow what
 * Node and gcc need. A submitted program needs far less: memory, reading files (dynamic loader), writing to
 * its open descriptors, clocks and exit. Everything else fails with EPERM.
 *
 * Fails closed: if the filter can't be installed, the program is not started.
 */
#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <linux/audit.h>
#include <linux/filter.h>
#include <linux/seccomp.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/prctl.h>
#include <sys/syscall.h>
#include <unistd.h>

#if defined(__x86_64__)
#define ARCH AUDIT_ARCH_X86_64
#elif defined(__aarch64__)
#define ARCH AUDIT_ARCH_AARCH64
#else
#error "confine: unsupported architecture"
#endif

/* Allowed with any arguments. */
static const int allowed[] = {
    __NR_read, __NR_pread64, __NR_readv, __NR_write, __NR_writev, __NR_close, __NR_lseek,
    __NR_fstat, __NR_newfstatat, __NR_statx, __NR_faccessat, __NR_readlinkat, __NR_getcwd,
    __NR_brk, __NR_mmap, __NR_munmap, __NR_mprotect, __NR_mremap, __NR_madvise,
    __NR_rt_sigaction, __NR_rt_sigprocmask, __NR_rt_sigreturn, __NR_sigaltstack,
    __NR_exit, __NR_exit_group, __NR_futex, __NR_set_tid_address, __NR_set_robust_list, __NR_prlimit64,
    __NR_getpid, __NR_gettid, __NR_getuid, __NR_geteuid, __NR_getgid, __NR_getegid,
    __NR_uname, __NR_sysinfo, __NR_getrandom, __NR_getrusage, __NR_sched_yield, __NR_sched_getaffinity,
    __NR_clock_gettime, __NR_clock_getres, __NR_gettimeofday, __NR_nanosleep, __NR_clock_nanosleep,
#ifdef __NR_rseq
    __NR_rseq,
#endif
#ifdef __NR_access
    __NR_access,
#endif
#ifdef __NR_readlink
    __NR_readlink,
#endif
#ifdef __NR_stat
    __NR_stat, __NR_lstat,
#endif
#ifdef __NR_arch_prctl
    __NR_arch_prctl,
#endif
#ifdef __NR_time
    __NR_time,
#endif
};

#define COUNT(a) (sizeof(a) / sizeof((a)[0]))
static struct sock_filter prog[2 * COUNT(allowed) + 64];
static unsigned short len;

static void op(uint16_t code, uint32_t k, uint8_t jt, uint8_t jf) {
    prog[len++] = (struct sock_filter)BPF_JUMP(code, k, jt, jf);
}
static void load(size_t off) { op(BPF_LD | BPF_W | BPF_ABS, (uint32_t)off, 0, 0); }
static void ret(uint32_t action) { op(BPF_RET | BPF_K, action, 0, 0); }
#define NR offsetof(struct seccomp_data, nr)
#define ARG(n) (offsetof(struct seccomp_data, args) + 8 * (n)) /* low 32 bits; both targets are little-endian */
#define DENY (SECCOMP_RET_ERRNO | EPERM)

int main(int argc, char **argv) {
    if (argc < 2) {
        fputs("usage: confine PROGRAM [ARG...]\n", stderr);
        return 126;
    }
    /* If the container runs out of memory, the kernel should pick this process, not the server. */
    int fd = open("/proc/self/oom_score_adj", O_WRONLY | O_CLOEXEC);
    if (fd >= 0) {
        if (write(fd, "1000", 4) != 4) { /* best effort */ }
        close(fd);
    }

    load(offsetof(struct seccomp_data, arch));
    op(BPF_JMP | BPF_JEQ | BPF_K, ARCH, 1, 0);
    ret(SECCOMP_RET_KILL_PROCESS); /* another ABI would have other syscall numbers */
    load(NR);
    for (size_t i = 0; i < COUNT(allowed); i++) {
        op(BPF_JMP | BPF_JEQ | BPF_K, (uint32_t)allowed[i], 0, 1);
        ret(SECCOMP_RET_ALLOW);
    }

    /* openat: read-only, never creating. */
    op(BPF_JMP | BPF_JEQ | BPF_K, __NR_openat, 0, 4);
    load(ARG(2));
    op(BPF_JMP | BPF_JSET | BPF_K, O_WRONLY | O_RDWR | O_CREAT | O_TRUNC, 0, 1);
    ret(DENY);
    ret(SECCOMP_RET_ALLOW);

    /* tgkill (abort, raise): only itself. exec keeps the pid. */
    op(BPF_JMP | BPF_JEQ | BPF_K, __NR_tgkill, 0, 4);
    load(ARG(0));
    op(BPF_JMP | BPF_JEQ | BPF_K, (uint32_t)getpid(), 1, 0);
    ret(DENY);
    ret(SECCOMP_RET_ALLOW);

    /* execve: only the call below, recognised by the address of its path. The address is random (PIE, stack ASLR). */
    uint64_t path = (uint64_t)(uintptr_t)argv[1];
    op(BPF_JMP | BPF_JEQ | BPF_K, __NR_execve, 0, 6);
    load(ARG(0));
    op(BPF_JMP | BPF_JEQ | BPF_K, (uint32_t)path, 0, 3);
    load(ARG(0) + 4);
    op(BPF_JMP | BPF_JEQ | BPF_K, (uint32_t)(path >> 32), 0, 1);
    ret(SECCOMP_RET_ALLOW);
    ret(DENY);

    ret(DENY);

    struct sock_fprog filter = { .len = len, .filter = prog };
    if (prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0) || prctl(PR_SET_SECCOMP, SECCOMP_MODE_FILTER, &filter)) {
        fprintf(stderr, "confine: can't install the syscall filter: %s\n", strerror(errno));
        return 126;
    }
    extern char **environ;
    execve(argv[1], argv + 1, environ);
    fprintf(stderr, "confine: %s: %s\n", argv[1], strerror(errno));
    return 126;
}
