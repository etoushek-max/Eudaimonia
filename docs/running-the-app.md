# Running the Eudaimonia prototype app

## One-time setup

1. **AI key.** For now the coach runs on a free **Google AI Studio** key: create one at [aistudio.google.com/apikey](https://aistudio.google.com/apikey). On the free tier Google may use what's sent to improve its products, so test with made-up details, not real personal stories. (Later: a Claude key from [platform.claude.com](https://platform.claude.com), billed separately from a Claude subscription.)
2. Copy `.env.example` to `.env` in the project folder and paste the key after `GEMINI_API_KEY=`. `.env` is git-ignored; never commit it or put the key anywhere in `src/`. If only `ANTHROPIC_API_KEY` is set, the coach uses Claude; with both, set `COACH_PROVIDER=claude` to choose Claude.
3. Install packages: `npm install`.
4. On your phone, install **Expo Go** (App Store / Google Play).

## Run it

```powershell
npx expo start
```

- **Phone:** scan the QR code with the camera (iPhone) or Expo Go (Android). Phone and computer must be on the same Wi-Fi. The app calls the coach through your computer, so keep the terminal running.
- **Browser:** press `w` in the terminal.

Restart the server after changing `.env`.

## How it fits together

| Part | File | What it does |
|---|---|---|
| Coach server route | `src/app/api/coach+api.ts` | Receives the conversation from the app, validates it, calls the AI. Holds the API key; the app never sees it. |
| AI connection | `src/server/coach.ts`, `src/server/gemini.ts` | Builds the request: coach instructions (`src/coach/coach-instructions.md`) + app rules + today's context. With a Gemini key: `gemini-3.8-flash`, and `gemini-3.5-flash-lite` for check-ins (override with `GEMINI_MODEL` / `GEMINI_CHECKIN_MODEL`). With a Claude key: Claude Opus 5.5, and Claude Haiku 5.5 for check-ins. |
| Welcome | `src/components/welcome.tsx`, `src/lib/consent.ts` | First run: what's ahead (intention, objectives, accountability, daily progress), coach-not-therapist + crisis line, AI can make mistakes, privacy, and "Yes, I agree, and I'm ready to create". Shown again if `TERMS_VERSION` changes. Set `TERMS_URL` once the website's terms page is live; set `PROTOTYPE_AI_NOTICE` to false when the coach leaves Gemini's free tier. |
| Setup → Today tab | `src/app/(tabs)/index.tsx`, `src/components/setup-screen.tsx`, `src/components/today-objectives.tsx`, `src/lib/setup.ts` | Until the first session saves a Vision Profile: **Setup** ("Creating the Life You Want", 3 steps: life map, make it yours, first session). Then **Today**: today's objectives from the week plan, today's habits (done / not today, with each habit's next step), add a habit, add habits to calendar, and the ⚙ gear to Settings. |
| Zoom in | `src/app/zoom.tsx`, `src/components/area-detail-form.tsx`, `src/components/zoom-in.tsx`, `src/lib/area-detail.ts` | Breaks a coached area into parts rated 1–10 (Body → sleep, eating, movement, strength, energy, body image, health & pain; each part has a one-line hint), plus up to 3 parts of their own, and the one that matters most. Offered on Today for focus areas (one a day; again after a life map retake), and any time from Settings → Area breakdowns. Sent to the coach next to the overall score. |
| Settings | `src/app/settings.tsx` | Behind the ⚙ gear, top right on every tab (`src/components/settings-button.tsx`): life map (update), area breakdowns, influences & coaching style, terms & privacy, delete all data. Pushed on top of the tabs by the root Stack in `src/app/_layout.tsx`. |
| Coach | `src/app/(tabs)/coach.tsx` | Chat with the coach, plus a short daily check-in thread. Tap 🎙 to answer by voice: the recording is transcribed (`src/app/api/transcribe+api.ts`, Gemini) into the text box to check before sending. When the coach asks a short multiple-choice question, its options show as buttons (pick one, or tap in order to rank): `src/components/quick-replies.tsx`, `src/lib/choices.ts`. When the coach asks for the flourishing pulse (six 1–10 questions, at the end of the first session and every two weeks), it shows as a tap card in the chat and is saved on the device: `src/components/pulse-card.tsx`, `src/lib/pulse.ts`. |
| Week | `src/app/(tabs)/week.tsx`, `src/lib/week.ts` | This week's plan: calendar strip + day-by-day list of habits (on their days) and one-off items. "Plan my week with my coach" fills it; items can be added by hand and sent to the phone calendar. |
| Life map | `src/components/life-map.tsx`, `src/components/life-map-areas.tsx`, `src/components/philosopher-guide.tsx`, `src/lib/life-map.ts`, `src/lib/guide.ts` | First step of onboarding, guided by Theo the philosopher (speech bubbles): choose the areas you care about (at least 3, plus up to 3 of your own), mark each 1–10 where 10 is your full potential (the gap is room for growth on the wheel), pick the one area that would make the biggest difference, say why now ("I will use this to give you the most personalised coaching I can"). Retake from Settings; the old map shows as a dashed line. |
| Make it yours | `src/components/influences-form.tsx`, `src/lib/influences.ts` | After the life map: swipe 20 cards (right = love, left = not for me, up = don't know), search or add anyone else (`src/components/own-influences.tsx`; unknown names are identified by the AI via `src/app/api/identify+api.ts` → `src/server/identify.ts`, then confirmed by the user), pick a coaching tone. Sent to the coach so it speaks the user's language. Edit from Settings. |
| Area playbooks | `src/coach/playbooks/*.md` | Leading frameworks, questions, habits and limits per coached area. The server loads the ones for the user's focus areas. |
| Progress | `src/app/(tabs)/progress.tsx` | Vision panels that gain colour as habits are done (never fades), 14-day history per habit, weekly review. |
| Vision | `src/app/(tabs)/vision.tsx` | The saved Vision Profile. |
| Data | `src/state/store.tsx` | Everything is stored on the device only (AsyncStorage). |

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
- Voice input needs the Gemini key (Claude doesn't take audio); recordings are sent to Google for transcription and not stored.
- The coach's replies show markdown (e.g. **bold**) as plain text.
