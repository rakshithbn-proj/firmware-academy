// A tiny stand-in for api.github.com and raw.githubusercontent.com, used by integration and E2E
// tests so they never touch the network. Run directly: `node tests/support/fake-github.mjs <port>`.
import { createServer } from "node:http";

export const FAKE_SHA = "0123456789abcdef0123456789abcdef01234567";

export const UART_C = `/* Minimal polled UART driver (fixture). */
#include <stdint.h>

#define UART_SR   (*(volatile uint32_t *)0x40011000u)
#define UART_DR   (*(volatile uint32_t *)0x40011004u)
#define SR_TXE    (1u << 7)
#define SR_RXNE   (1u << 5)

void uart_putc(char c)
{
    while ((UART_SR & SR_TXE) == 0) {
        /* wait for the transmit register to empty */
    }
    UART_DR = (uint32_t)c;
}

int uart_getc(void)
{
    if ((UART_SR & SR_RXNE) == 0) {
        return -1;
    }
    return (int)(UART_DR & 0xFFu);
}
`;

export const GPIO_C = `// SPDX-License-Identifier: GPL-2.0-only OR MIT
/* GPIO toggle (fixture with a per-file licence tag). */
void gpio_toggle(volatile unsigned *odr, unsigned pin) { *odr ^= 1u << pin; }
`;

const LICENSE = "MIT License\n\nCopyright (c) Acme (fixture)\n";

const tree = {
  "": [
    { name: "LICENSE", path: "LICENSE", type: "file", size: LICENSE.length },
    { name: "README.md", path: "README.md", type: "file", size: 40 },
    { name: "src", path: "src", type: "dir", size: 0 },
  ],
  src: [
    { name: "blob.bin", path: "src/blob.bin", type: "file", size: 6 },
    { name: "gpio.c", path: "src/gpio.c", type: "file", size: GPIO_C.length },
    { name: "uart.c", path: "src/uart.c", type: "file", size: UART_C.length },
  ],
};
const files = {
  LICENSE,
  "README.md": "# acme/firmware\n\nFixture repository.\n",
  "src/uart.c": UART_C,
  "src/gpio.c": GPIO_C,
  "src/blob.bin": "\0\x01\x02\x03\x04\x05",
};

function json(res, status, body, headers = {}) {
  res.writeHead(status, { "content-type": "application/json", ...headers });
  res.end(JSON.stringify(body));
}

export function createFakeGitHub() {
  return createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    const p = decodeURIComponent(url.pathname);
    if (p === "/health") return json(res, 200, { ok: true });
    if (p === "/repos/acme/limited" || p.startsWith("/repos/acme/limited/")) return json(res, 403, { message: "rate limited" }, { "x-ratelimit-reset": "1893456000" });
    if (p === "/repos/acme/firmware") return json(res, 200, { description: "Fixture firmware", default_branch: "main", private: false });
    if (p === "/repos/acme/firmware/commits/main" || p === `/repos/acme/firmware/commits/${FAKE_SHA}`)
      return json(res, 200, { sha: FAKE_SHA });
    // Licence detection at a ref (PW-19): MIT at the fixture commit, nothing at any other ref.
    if (p === "/repos/acme/firmware/license") {
      if (url.searchParams.get("ref") !== FAKE_SHA) return json(res, 404, { message: "Not Found" });
      return json(res, 200, { name: "LICENSE", path: "LICENSE", license: { key: "mit", name: "MIT License", spdx_id: "MIT" } });
    }
    // Recursive tree at the fixture commit (PW-22).
    if (p === `/repos/acme/firmware/git/trees/${FAKE_SHA}` && url.searchParams.get("recursive") === "1") {
      const blobs = Object.keys(files).map((path) => ({ path, type: "blob", size: files[path].length }));
      return json(res, 200, { sha: FAKE_SHA, truncated: false, tree: [{ path: "src", type: "tree" }, ...blobs] });
    }
    const contents = p.match(/^\/repos\/acme\/firmware\/contents\/?(.*)$/);
    if (contents) {
      if (url.searchParams.get("ref") !== FAKE_SHA) return json(res, 404, { message: "Not Found" });
      const path = contents[1];
      if (tree[path]) return json(res, 200, tree[path]);
      if (files[path] !== undefined) return json(res, 200, { type: "file", path, size: files[path].length });
      return json(res, 404, { message: "Not Found" });
    }
    const raw = p.match(new RegExp(`^/raw/acme/firmware/${FAKE_SHA}/(.+)$`));
    if (raw && files[raw[1]] !== undefined) {
      res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
      return res.end(files[raw[1]]);
    }
    json(res, 404, { message: "Not Found" });
  });
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) {
  const port = Number(process.argv[2] ?? 3190);
  createFakeGitHub().listen(port, "127.0.0.1", () => console.log(`fake GitHub on ${port}`));
}
