# Running the Eudaimonia prototype app

## One-time setup

1. **AI key.** For now the coach runs on a free **Google AI Studio** key: create one at [aistudio.google.com/apikey](https://aistudio.google.com/apikey). On the free tier Google may use what's sent to improve its products, so test with made-up details, not real personal stories. (Later: a Claude key from [platform.claude.com](https://platform.claude.com), billed separately from a Claude subscription.)
2. Copy `.env.example` to `.env` in the project folder and paste the key after `GEMINI_API_KEY=`. `.env` is git-ignored; never commit it or put the key anywhere in `src/`. If only `ANTHROPIC_API_KEY` is set, the coach uses Claude; with both, set `COACH_PROVIDER=claude` to choose Claude.
3. Install packages: `npm install`.
4. On your phone, install **Expo Go** (App Store / Google Play).

## Accounts and cloud sync (Supabase, optional)

Without these settings the app runs as before, with data only on the device. With them, people sign in during onboarding, after Theo's life map and "make it yours" and before the first session (Continue with Apple on iPhone, Continue with Google, or email + password for now; later a 6-digit email code); returning people tap "Already have an account? Sign in" at the start, and their data is saved to their own private account.

1. Create a project at [supabase.com](https://supabase.com) (the free plan is fine).
2. **Tables:** Dashboard → SQL Editor → paste `supabase/migrations/20261206000000_init.sql` → Run. This creates the tables and the rules that let each user see only their own rows.
3. **Sign-in (for now: email + password):** Authentication → Sign In / Providers → **Email**: keep Email enabled, turn **off "Confirm email"**, Save. (Supabase's built-in email sender only reaches your own team and its templates can't be edited, so no emails are sent for now.)
   - **Later, email codes:** once there is a domain and custom SMTP (e.g. Resend) under Authentication → SMTP, edit the **Magic link** and **Confirm signup** templates to show `{{ .Token }}` instead of the link, turn "Confirm email" back on, and set `EXPO_PUBLIC_AUTH_MODE=code` in `.env`.
4. **Keys:** Project Settings → API keys. Copy the Project URL and the **publishable** key into `.env` as `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Never use the secret key in the app.
5. Recommended: Project Settings → JWT Keys → switch to asymmetric signing keys, so the server checks logins without a round trip to Supabase.
6. **Google:** in [Google Cloud Console](https://console.cloud.google.com), create a project → Google Auth Platform: fill in Branding (app name, support email), Audience = External (while in testing, add your own Google accounts as test users) → Clients → Create client → **Web application**, with Authorized redirect URI = the Callback URL shown in Supabase → Authentication → Sign In / Providers → Google. Paste the Client ID and Client secret into that Supabase page, enable Google, Save.
7. **Apple (iPhone):** Supabase → Authentication → Sign In / Providers → Apple → enable, Client IDs = `host.exp.Exponent` (Expo Go); add the app's bundle ID when we make real builds (and turn on "Sign in with Apple" for that App ID in Apple Developer). The secret key fields are only for Apple on web/Android, which we don't offer yet.
8. **Redirect URLs:** Authentication → URL Configuration → Redirect URLs: add `exp://**` (Expo Go), `eudaimonia://**` (real builds) and `http://localhost:8081/**` (web).
9. Restart `npx expo start`.

Notes: no "forgot password" yet; reset a password from the Supabase dashboard (Authentication → Users) if needed. Before inviting testers, get a domain, add custom SMTP, and switch to email codes. With Supabase set, the AI routes reject requests that aren't from a signed-in user.

## Run it

```powershell
npx expo start
```

- **Phone:** scan the QR code with the camera (iPhone) or Expo Go (Android). Phone and computer must be on the same Wi-Fi. The app calls the coach through your computer, so keep the terminal running.
- **Browser:** press `w` in the terminal.

Restart the server after changing `.env`.

## Hosted server and TestFlight

- **AI server:** the API routes run on EAS Hosting at https://eudaimonia.expo.app (project `@ethantoushek/eudaimonia`). Built apps call it (`origin` in the `expo-router` plugin in `app.json`); Expo Go and the browser still use your local server. Its keys are EAS environment variables (`production`): `OPENAI_API_KEY` (sensitive), `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Deployments are fixed once made, so after changing server code or a variable, redeploy:
  ```powershell
  npm run deploy
  ```
  (This regenerates `src/server/coach-text.ts` from `src/coach/*.md`, since the hosted server can't read .md files, then exports and deploys.)
- **iPhone build to TestFlight** (bundle ID `com.ethantoushek.eudaimonia`; build numbers go up automatically):
  ```powershell
  npx eas-cli@latest build --platform ios --profile production --auto-submit
  ```
  It asks for your Apple ID the first time and manages certificates itself. After about 20 minutes of building and a few more of Apple processing, the build appears in TestFlight.
- **Updates without a new build (EAS Update):** builds made since `expo-updates` was added download new JavaScript, styling and images on launch, so most changes don't use up a build. Both the TestFlight builds and the internal Android (`preview`) builds use the `production` channel, so one update reaches both:
  ```powershell
  npx eas-cli@latest update --channel production --environment production --message "What changed"
  ```
  The app picks it up the next time it's opened (sometimes the launch after). `runtimeVersion` uses the `fingerprint` policy: if a change touches native code (a new native package, permissions, app icon or splash, `app.json` plugins, an SDK upgrade), the fingerprint changes, the update won't go to older builds, and a new build is needed. Server code (`src/app/api`, `src/server`) isn't part of an update; deploy it with `npm run deploy`.

## How it fits together

| Part | File | What it does |
|---|---|---|
| Coach server route | `src/app/api/coach+api.ts` | Receives the conversation from the app, validates it, calls the AI. Holds the API key; the app never sees it. |
| AI connection | `src/server/coach.ts`, `src/server/openai.ts`, `src/server/gemini.ts` | Builds the request: coach instructions (`src/coach/coach-instructions.md`) + app rules + today's context. With an OpenAI key (`OPENAI_API_KEY`, used first): `gpt-6.1-terra` with low reasoning for chat and none for check-ins (override with `OPENAI_MODEL` / `OPENAI_CHECKIN_MODEL`; it replaced `gpt-5-mini`, which OpenAI retired in December 2026), conversations not stored at OpenAI (`store: false`). With a Gemini key: `gemini-3.8-flash`, and `gemini-3.5-flash-lite` for check-ins (override with `GEMINI_MODEL` / `GEMINI_CHECKIN_MODEL`). With a Claude key: Claude Opus 5.5, and Claude Haiku 5.5 for check-ins. |
| Welcome | `src/components/welcome.tsx`, `src/lib/consent.ts` | First run: what's ahead (intention, objectives, accountability, daily progress), coach-not-therapist + crisis line, AI can make mistakes, privacy, and "Yes, I agree, and I'm ready to create". Shown again if `TERMS_VERSION` changes. Set `TERMS_URL` once the website's terms page is live; `TESTING_NOTICE` shows the "While we're testing" note (data sent to OpenAI); turn it off after beta. `PROTOTYPE_AI_NOTICE` is off (the coach uses our paid OpenAI key); turn it back on only if the coach runs on a free-tier provider. |
| Onboarding → Today tab | `src/app/onboarding.tsx`, `src/components/coach-screen.tsx`, `src/app/(tabs)/_layout.tsx`, `src/components/tab-tour.tsx`, `src/app/(tabs)/index.tsx`, `src/components/today-objectives.tsx` | Until the first session saves a Vision Profile there are no tabs: `(tabs)/_layout` redirects to **Onboarding**, a full-screen flow (life map with Theo → make it yours → first session with the coach). When the vision is saved, Theo offers "Show me around": the **tour** opens each tab in turn (Today, Week, Coach, Progress, Vision, then the ⚙ gear); skippable, and Settings → "Show me around again". Then **Today**: today's objectives from the week plan, today's habits (done / not today, with each habit's next step), add a habit, add habits to calendar, and the ⚙ gear to Settings. |
| Zoom in | `src/app/zoom.tsx`, `src/components/area-detail-form.tsx`, `src/components/zoom-in.tsx`, `src/lib/area-detail.ts` | Breaks a coached area into parts rated 1–10 (Body → sleep, eating, movement, strength, energy, body image, health & pain; each part has a one-line hint), plus up to 3 parts of their own, and the one that matters most. Offered on Today for focus areas (one a day; again after a life map retake), and any time from Settings → Area breakdowns. Sent to the coach next to the overall score. |
| Settings | `src/app/settings.tsx` | Behind the ⚙ gear, top right on every tab (`src/components/settings-button.tsx`): life map (update), area breakdowns, influences & coaching style, terms & privacy, delete all data. Pushed on top of the tabs by the root Stack in `src/app/_layout.tsx`. |
| Reminders | `src/lib/reminders.ts`, `src/state/reminders.tsx`, `src/lib/notifications.ts`, `src/server/reminders.ts`, `src/app/api/reminders+api.ts`, `src/components/reminder-settings.tsx` | Phone notifications (local, so they work in Expo Go; none on web). Turned on in Settings → Reminders or from the calendar offer. Once a day, or when habits or the plan change, the coach (cheap model) writes the next 7 days' words from the user's goals and picks up to 3 extra touchpoints, with a reason shown in Settings. Code decides how many and when: the user's check-in frequency is a ceiling, quiet hours, at most 5 a day, back-off after 3 ignored check-ins, habit nudges fade once a habit sticks. Tapping one opens the check-in, Today, Week or Coach. |
| Calendar offer | `src/components/calendar-offer.tsx` | After the coach saves a week plan or habits, the chat asks "Want these in your calendar?" (adds them via a calendar file, with alerts) and offers reminders if they're off. |
| Coach | `src/app/(tabs)/coach.tsx` → `src/components/coach-screen.tsx` | Chat with the coach, plus a short daily check-in thread. Tap 🎙 to answer by voice: the recording is transcribed (`src/app/api/transcribe+api.ts`: OpenAI `gpt-4o-mini-transcribe`, or Gemini without an OpenAI key) into the text box to check before sending. When the coach asks a short multiple-choice question, its options show as buttons (pick one, or tap in order to rank): `src/components/quick-replies.tsx`, `src/lib/choices.ts`. When the coach asks for the flourishing pulse (six 1–10 questions, at the end of the first session and every two weeks), it shows as a tap card in the chat and is saved on the device: `src/components/pulse-card.tsx`, `src/lib/pulse.ts`. |
| Week | `src/app/(tabs)/week.tsx`, `src/lib/week.ts` | This week's plan: calendar strip + day-by-day list of habits (on their days) and one-off items. "Plan my week with my coach" fills it; items can be added by hand and sent to the phone calendar. |
| Life map | `src/components/life-map.tsx`, `src/components/life-map-areas.tsx`, `src/components/philosopher-guide.tsx`, `src/lib/life-map.ts`, `src/lib/guide.ts` | First step of onboarding, guided by Theo the philosopher (speech bubbles): choose the areas you care about (at least 3, plus up to 3 of your own), mark each 1–10 where 10 is your full potential (the gap is room for growth on the wheel), pick the one area that would make the biggest difference, say why now ("I will use this to give you the most personalised coaching I can"). Retake from Settings; the old map shows as a dashed line. |
| Make it yours | `src/components/influences-form.tsx`, `src/lib/influences.ts` | After the life map: swipe 20 cards (right = love, left = not for me, up = don't know), search or add anyone else (`src/components/own-influences.tsx`; unknown names are identified by the AI via `src/app/api/identify+api.ts` → `src/server/identify.ts`, then confirmed by the user), pick a coaching tone. Sent to the coach so it speaks the user's language. Edit from Settings. |
| Area playbooks | `src/coach/playbooks/*.md` | Leading frameworks, questions, habits and limits per coached area. The server loads the ones for the user's focus areas. |
| Progress | `src/app/(tabs)/progress.tsx` | Vision panels that gain colour as habits are done (never fades), 14-day history per habit, weekly review. |
| Vision | `src/app/(tabs)/vision.tsx` | The saved Vision Profile. |
| Data | `src/state/store.tsx` | The working copy lives on the device (AsyncStorage), so the app works offline. |
| Accounts & sync | `src/lib/supabase.ts`, `src/state/auth.tsx`, `src/components/sign-in.tsx`, `src/state/sync.tsx`, `src/lib/sync.ts`, `src/server/auth.ts`, `supabase/migrations/` | Optional (when Supabase is set in `.env`). Sign in by email + password for now (email code when `EXPO_PUBLIC_AUTH_MODE=code`); data is saved to the user's own rows in Supabase (one table per kind: habits, habit logs, life maps, area details, pulses, plan items, messages, plus one row of vision/influences/consent), protected by row-level security. Sync: at sign-in the account and the device are merged without losing anything; after that each change is saved ~1.5 s later, and retried when offline. Settings shows the account, saving status and Sign out (which keeps the account and clears the device). API routes check the sign-in token. |

When the coach outputs a Vision Profile, the app saves it and creates habits from its "Active habits" table automatically.

## Calendar

"Add habits to my calendar" creates a calendar file with one daily event per habit (at its time, with an alert and a line of encouragement) and opens it, so the phone's calendar app adds them. Expo Go can't write to the calendar directly; a development build can switch to `expo-calendar` later. "Discreet titles" hides habit names for shared calendars.

## Tests

```powershell
npx tsx tests/profile.test.ts
npx tsx tests/life-map.test.ts
npx tsx tests/week.test.ts
npx tsx tests/influences.test.ts
npx tsx tests/consent.test.ts
npx tsx tests/setup.test.ts
npx tsx tests/area-detail.test.ts
npx tsx tests/choices.test.ts
npx tsx tests/pulse.test.ts
```

## Known limits of this prototype

- No accounts or cloud sync: data lives on one device.
- No push notifications yet (reminders come from the calendar).
- Vision picture is coloured panels with the coach's scene text, not AI images yet.
- Voice input uses the OpenAI key (`gpt-4o-mini-transcribe`, override with `OPENAI_TRANSCRIBE_MODEL`); without it, the Gemini key. iPhone and web record WAV, Android records .m4a. Recordings are sent for transcription and not stored by the app.
- The coach's replies show markdown (e.g. **bold**) as plain text.
