# Firmware Academy

A private, single-user, mobile-first AI learning platform for firmware and embedded-systems
engineering. Installable as a PWA; lessons, quizzes, spaced-repetition flashcards and an AI
tutor powered by the Anthropic API.

- **Stack:** Next.js 16 · TypeScript · Tailwind CSS v4 · PostgreSQL 16 · Drizzle ORM · PWA · Anthropic API
- **Docs:** [Architecture](docs/ARCHITECTURE.md) · [Implementation plan](docs/IMPLEMENTATION_PLAN.md) ·
  [Progress](docs/PROGRESS.md) · [Decisions](docs/DECISIONS.md) · [Deployment](deploy/README.md)
- **Contributor/agent guide:** [CLAUDE.md](CLAUDE.md)

## Quick start (cloud container or Ubuntu with PostgreSQL 16)

```bash
bash scripts/dev-setup.sh   # deps, Postgres, .env.local with throwaway secrets, migrate, seed
npm run dev                 # http://localhost:3000 — dev password is printed by the script
```

Without an `ANTHROPIC_API_KEY` the app runs in **AI mock mode** (deterministic fake responses,
no cost).

## Security

This repository is public. It contains no credentials; all secrets are supplied through
environment variables on the server. See `.env.example` for the variable list.
