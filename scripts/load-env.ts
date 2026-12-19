// Loads .env.local then .env for scripts/tests run outside Next.js (Next loads these itself).
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });
