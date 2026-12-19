// Produce an APP_PASSWORD_HASH value.
//   npm run hash-password -- 'my password'      (or omit to be prompted)
//   tsx scripts/hash-password.ts 'pw' --raw      (prints only the hash)
import { createInterface } from "node:readline/promises";
import { hashPassword } from "../src/lib/auth/password";

async function main() {
  const args = process.argv.slice(2);
  const raw = args.includes("--raw");
  let password = args.find((a) => a !== "--raw");
  if (!password) {
    const rl = createInterface({ input: process.stdin, output: process.stderr });
    password = await rl.question("Password: ");
    rl.close();
  }
  if (!password || password.length < 8) {
    console.error("Password must be at least 8 characters.");
    process.exit(1);
  }
  const hash = await hashPassword(password);
  if (raw) {
    process.stdout.write(hash);
  } else {
    console.log("Add this to your server-side env file:");
    console.log(`APP_PASSWORD_HASH=${hash}`);
  }
}

main();
