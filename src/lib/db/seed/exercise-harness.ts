/** Included at the top of every C test harness: CHECK / CHECK_EQ print the PASS/FAIL lines the runner counts. */
export const HARNESS = `#include <stdio.h>
#include <stdint.h>
#include <stdbool.h>
#include <stddef.h>
#define CHECK(name, cond) do { if (cond) printf("PASS %s\\n", name); else printf("FAIL %s\\n", name); } while (0)
#define CHECK_EQ(name, got, want) do { unsigned long long g_ = (unsigned long long)(got), w_ = (unsigned long long)(want); \\
  if (g_ == w_) printf("PASS %s\\n", name); else printf("FAIL %s: got 0x%llx, want 0x%llx\\n", name, g_, w_); } while (0)
`;
