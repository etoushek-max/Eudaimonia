# Accountability partner

Theo follows up on anything with a set time and gets closer to the time when things slip: push first, then a text (if the user confirmed their number), then a Regroup offer after repeated misses, and, only if they set one up, one text to their buddy. Product rules are in the [spec](product-spec.md#accountability-partner).

## How it fits together

```
pg_cron (every 5 min) ──POST──▶ /api/accountability/tick ──▶ src/server/accountability.ts runTick()
                                                              │  loads habits, plan, log, events per user
                                                              │  src/lib/accountability.ts planActions()  ← pure, tested
                                                              ├─▶ Expo push (Done / Later / Skip buttons)
                                                              └─▶ Twilio SMS (user, or buddy)

Notification button ──▶ app logs it (syncs) + POST /api/accountability {action:'respond'}
Text reply          ──▶ Twilio ──POST──▶ /api/sms ──▶ handleInboundSms()  (writes habit_logs / plan_items)
Settings screen     ──▶ /api/accountability (settings, push token)
```

- **Tables** (`supabase/migrations/20261220000000_accountability.sql`): `accountability` (settings and SMS/buddy consent), `push_tokens`, `nudge_events` (everything sent or heard; unique per commitment and step, so overlapping ticks never double-send). Users can read their own rows; only the server writes.
- **Commitments** are worked out from the existing `habits` and `plan_items` rows, so no new sync is needed. Only items with a set time are followed.
- **Time zone:** the phone sends its IANA zone when the partner is turned on and whenever it changes.
- **No doubles:** once this phone has a push token registered, local habit nudges and timed task nudges step aside (`serverNudges` in `src/lib/reminders.ts`). The evening check-in and untimed tasks stay local.

## Setup

### 1. Database

Run the migration (SQL Editor → paste → Run, or `supabase db push`). It enables `pg_cron` and `pg_net` and schedules the job. Then add two Vault secrets (SQL Editor):

```sql
select vault.create_secret('https://eudaimonia.expo.app/api/accountability/tick', 'accountability_tick_url');
select vault.create_secret('<a long random string>', 'accountability_cron_secret');
```

Until both exist the job runs and does nothing.

### 2. Server environment (EAS Hosting → Environment variables, and `.env` locally)

| Variable | What |
|---|---|
| `SUPABASE_SECRET_KEY` | Supabase secret key (`sb_secret_…`). Server only; never `EXPO_PUBLIC_`. |
| `ACCOUNTABILITY_CRON_SECRET` | Same value as the Vault secret above (16+ characters). |
| `EXPO_ACCESS_TOKEN` | Optional, only if "enhanced push security" is on in the Expo dashboard. |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` | Twilio credentials. Leave empty to run push-only. |
| `TWILIO_FROM` or `TWILIO_MESSAGING_SERVICE_SID` | The sending number (E.164) or a messaging service. |
| `TWILIO_WEBHOOK_URL` | Optional: the exact public URL of `/api/sms`, if `request.url` differs behind a proxy. |

### 3. Twilio

- Buy a number that can text Canada and the US. US numbers need A2P 10DLC registration (or use a toll-free number with toll-free verification) before carriers deliver at volume.
- On the number: **A message comes in → Webhook → `https://eudaimonia.expo.app/api/sms` (HTTP POST)**.
- Leave Twilio's Advanced Opt-Out on: it handles STOP/START/HELP replies at the carrier level; our webhook mirrors them in the database.

### 4. Push

Remote push needs a development or store build (not Expo Go on Android) built with the `expo-notifications` plugin in `app.json` (added 2026-12-20: it gives iOS the push entitlement, so builds before then can't get a push token), and push credentials: run `npx eas-cli@latest credentials` (iOS: an APNs key; Android: FCM V1 and `google-services.json`). To check a phone end to end: Settings → Reminders → **Send me a test** (local), then Settings → Accountability partner → **Send a test nudge** (from the server). The Done / Later / Skip buttons are JavaScript-only, so they ship over the air with EAS Update.

## Consent and limits (enforced in code)

- Texts go only to numbers whose owner replied **YES** to the opt-in text. STOP sets them to `stopped`; re-saving the number re-invites.
- A buddy must reply YES themselves. They get at most one text per habit per week, worded as an invitation, with the habit named only if the user allows.
- At most 2 texts a day to the user; nothing in quiet hours (from Reminders settings); a nudge more than 15 minutes stale is dropped, not sent late.
- Discreet mode (Reminders settings) also makes the partner's pushes and texts generic.
- A text mentioning suicide or self-harm gets an immediate reply pointing to 988 / 911 and a trusted person.
- Get legal advice on CASL (Canada) and TCPA (US) before launch. The opt-in text, STOP handling and records in `accountability` (`*_invited_at`, `*_consent_at`) are designed for this, but they aren't a legal review.

## Testing

- Logic: `npx tsx tests/accountability.test.ts` (the ladder, levels, snooze, quiet hours, caps, Regroup, buddy, reply parsing, phone numbers, Twilio signatures).
- A real tick by hand: `curl -X POST -H "x-cron-secret: $ACCOUNTABILITY_CRON_SECRET" https://eudaimonia.expo.app/api/accountability/tick` → `{ users, sent, errors }`.
- `select * from nudge_events order by created_at desc limit 50;` shows what was sent, heard or skipped.
