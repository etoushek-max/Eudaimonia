# Eudaimonia

An AI life coach in your pocket. Eudaimonia helps people define what a flourishing life means *for them*, turn it into habits and plans, and walks with them every day with daily check-ins, reminders and a weekly review. It holds them accountable with both challenge and kindness.

Built by David and Ethan. Status: prototype. It runs in Expo Go and the browser, and iPhone builds go to TestFlight.

## What's in the app

- **Welcome:** what's ahead, the coach-not-therapist note, AI limits and privacy, then consent.
- **Onboarding with Theo**, a philosopher guide:
  - **Life map:** choose the areas you care about, rate each 1–10 against your full potential, pick the one that would make the biggest difference, and say why now.
  - **Make it yours:** swipe cards of thinkers, authors and courses you love or don't, add your own, and pick a coaching tone. The coach then speaks your language.
  - **First session** with the coach, which saves your Vision Profile and habits.
  - A guided tour of the tabs.
- **Today:** the day's objectives and habits, and a zoom-in on a focus area's parts.
- **Week:** this week's plan as a calendar strip and list. Plan it with the coach, then send it to your phone calendar.
- **Coach:** chat and daily check-ins, voice input (🎙), quick-reply buttons, and a flourishing pulse every two weeks.
- **Progress:** vision panels that fill with colour as habits get done, habit history and the weekly review.
- **Vision:** your saved Vision Profile.
- **Settings (⚙):**
  - life map, area breakdowns, influences and coaching style
  - reminders: phone notifications whose words the coach writes
  - accountability partner: Theo follows up at each habit's time, gets closer to the time when things slip, texts if you opt in, offers a Regroup after repeated misses, and can text a buddy you choose ([how it works](docs/accountability.md))
  - account and sync, terms, and delete all data

The coach works from named, evidence-based methods, including Motivational Interviewing, Self-Determination Theory, WOOP, Tiny Habits and Ryff's well-being model. It also has an area playbook for each coached area: Body, Time & attention, and Relationships. See [docs/research-basis.md](docs/research-basis.md).

## Tech

- **App:** Expo SDK 58 (React Native, Expo Router), TypeScript.
- **AI:** called only from server API routes (`src/app/api/*+api.ts`), so keys never ship in the app.
  - Coach: OpenAI `gpt-6.1-terra` when `OPENAI_API_KEY` is set. Otherwise it falls back to Gemini, or Claude when only `ANTHROPIC_API_KEY` is set. `COACH_PROVIDER` forces one.
  - Voice: transcribed with `gpt-4o-mini-transcribe`, with Gemini as the fallback.
- **Data:** stored on the device (AsyncStorage), so the app works offline. With Supabase configured, users sign in (Apple, Google or email) and their data syncs to their own account, protected by row-level security. The schema is in `supabase/migrations/`.
- **Hosting:** the API routes run on EAS Hosting (`npm run deploy`), and iPhone builds go through EAS Build to TestFlight. JavaScript-only changes reach installed builds over the air with EAS Update, with no new build needed.

## Quick start

```powershell
npm install
```

```powershell
copy .env.example .env
```

Put your keys in `.env`. It is git-ignored, so never commit it. Then:

```powershell
npx expo start
```

Scan the QR code with Expo Go on your phone (it must be on the same Wi-Fi as the computer), or press `w` to open the app in the browser.

Full setup is in [docs/running-the-app.md](docs/running-the-app.md): Supabase accounts, Google and Apple sign-in, the hosted server, TestFlight, and how the code fits together.

## Checks

```powershell
npx tsc --noEmit
```

```powershell
npx expo lint
```

Tests are in `tests/`. Run each one with `npx tsx`, for example:

```powershell
npx tsx tests/life-map.test.ts
```

After editing the coach instructions or playbooks (`src/coach/`), run `node scripts/build-coach-text.mjs`. The hosted server bundles them through `src/server/coach-text.ts`.

## Docs

- [Product spec](docs/product-spec.md): vision, scope, coaching rules, pricing, decisions log.
- [Running the app](docs/running-the-app.md): setup, deployment, architecture map.
- [Research basis](docs/research-basis.md): the science behind the coaching.
- [Prototype guide](docs/prototype-guide.md): the two-week coach test plan.
- [Accountability partner](docs/accountability.md): the nudge loop, SMS, buddy, and setup.
- [Coach instructions](src/coach/coach-instructions.md) and [area playbooks](src/coach/playbooks/).
- [AGENTS.md](AGENTS.md): rules for writing Expo code in this repo.
