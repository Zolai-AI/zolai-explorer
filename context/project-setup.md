# Project Setup — zolai-explorer

## Stack
- Bun, Vite 6, React 19, TypeScript, Tailwind v4

## Setup
- `bun install`
- Copy `.env.example` to `.env` and set `VITE_ZOLAI_API_URL` as needed.

## Development
- `bun run dev`

## Validation
- `bun run test`
- `bun run build`

## Notes
- Read `zolai-explorer/AGENTS.md` before editing.
- Keep secrets in env vars/secret stores; never commit `.env`.
- Use Conventional Commits and verify changes before handoff.
