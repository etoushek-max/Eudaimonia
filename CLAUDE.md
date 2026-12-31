# Eudaimonia

A mobile AI life-coach app that helps people define and build lives of eudaimonia. Built by David and Ethan.

Product spec: [docs/product-spec.md](docs/product-spec.md) — read it before product or coaching work.

## Status

- Prototype app built: Expo (React Native, SDK 58, Expo Router). The AI is called only from the server route `src/app/api/coach+api.ts` → `src/server/coach.ts` (API key in `.env`, never in app code). The coach uses OpenAI `gpt-6.1-terra` when `OPENAI_API_KEY` is set (`src/server/openai.ts`, model via `OPENAI_MODEL`); otherwise the free Gemini key (`src/server/gemini.ts`), or Claude when only `ANTHROPIC_API_KEY` is set (`COACH_PROVIDER` forces one). Voice transcription uses OpenAI too (Gemini as fallback). Data is on-device (AsyncStorage); with Supabase set in `.env`, users sign in by email code and their data syncs to their account (schema: `supabase/migrations/`, setup: [docs/running-the-app.md](docs/running-the-app.md)). How to run: [docs/running-the-app.md](docs/running-the-app.md).
- Before writing Expo code, follow [AGENTS.md](AGENTS.md) (check versioned Expo docs; use `npx expo install`).
- Tests: `npx tsx tests/profile.test.ts`, `npx tsx tests/life-map.test.ts`, `npx tsx tests/week.test.ts`, `npx tsx tests/influences.test.ts`, `npx tsx tests/consent.test.ts`, `npx tsx tests/setup.test.ts`, `npx tsx tests/area-detail.test.ts`, `npx tsx tests/choices.test.ts`, `npx tsx tests/pulse.test.ts`, `npx tsx tests/sync.test.ts` and `npx tsx tests/auth-url.test.ts`, `npx tsx tests/reminders.test.ts`, `npx tsx tests/coach-text.test.ts`, `npx tsx tests/daily.test.ts`, `npx tsx tests/onboarding-draft.test.ts`, `npx tsx tests/accountability.test.ts`, `npx tsx tests/weekly.test.ts`. Typecheck: `npx tsc --noEmit`. Lint: `npx expo lint`.
- Accountability partner (server loop: push → SMS → Regroup → optional buddy): rules in `src/lib/accountability.ts`, server in `src/server/accountability.ts`, setup in [docs/accountability.md](docs/accountability.md).
- Coach prototype: instructions in [src/coach/coach-instructions.md](src/coach/coach-instructions.md), two-week test plan in [docs/prototype-guide.md](docs/prototype-guide.md). After editing them run `node scripts/build-coach-text.mjs` (the hosted server bundles them via `src/server/coach-text.ts`). Keep the instructions and area playbooks (`src/coach/playbooks/`) in sync with the spec's coaching rules (scope, safety, tone) and its Area playbooks table.

## Conventions

- Source in `/src`, tests in `/tests`, docs in `/docs`, config in `/config`, scripts in `/scripts`.
- Never commit secrets or `.env` files.
- Run tests after code changes; make sure the build passes before committing.
