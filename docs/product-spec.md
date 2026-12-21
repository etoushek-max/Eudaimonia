# Eudaimonia — Product Spec (v0.1, draft)

_Owners: David, Ethan · Last updated: 2026-11-25_

## Vision

Eudaimonia is an AI life coach in your pocket. It helps people define what a flourishing life means *for them*, build the habits and systems to create it, and walks with them every day — holding them accountable with both challenge and kindness.

It judges progress by eudaimonia (the long-term life a person says they want), not by moment-to-moment happiness. Sadness, grief, anger and failure are part of the road, not signs of being off it.

## The three jobs

1. **Discover** — learn what eudaimonia means to this person across every area of life: short-term, near-term and long-term.
2. **Build** — turn that vision into concrete goals, habits and plans that set them up to succeed.
3. **Walk with them** — daily check-ins on what they said they'd do, digging into why when they don't, and helping them stay kind to themselves through failure.

## Structure: meta coach + area coaches

One **meta coach** holds the person's whole life vision and decides where attention goes. Underneath it sit **area coaches**, each with its own methods, measures and safety rules.

Life areas (long-term roadmap):

| Area | Notes |
|---|---|
| Body | Sleep, eating, movement, strength, energy, body image, health & pain (weight-neutral) |
| Time & attention | Screen time, gaming, work hours |
| Mental health | Mood, stress — coaching only, never therapy |
| Relationships | Friends, family, partner, community and groups (shown as "Relationships & community" in coaching; stored as "Relationships") |
| Purpose & spirituality | Meaning, values, practice |
| Career | Work, skills, ambition |
| Money | Finances, stress, freedom |
| Contribution & service | Volunteering, giving |
| Home & environment | Cleanliness, space |
| Learning & growth | Reading, skills, curiosity |
| Play & rest | Fun, recovery, hobbies |

## MVP scope

**Approach:** full meta coach from day one, but only one or two area coaches go deep.

- **Discovery starts from what they care about — show everything, coach a few.** The life map (below) shows all 11 areas and lets them add their own; they keep the ones that matter, so the coach knows the whole person (including what they left out) and where help is wanted, even in areas it doesn't coach yet. The onboarding conversation then produces a written personal vision.
- **Deep coaching at launch:** **Body**, **Time & attention**, and **Relationships** (habits model — see below). These get habits, check-ins, tracking and accountability.
- **Relationships scope:** relationship *habits* are in (call a friend weekly, host a dinner, family time). Relationship *counseling* is out (breakups, conflict mediation, abuse → referral to human professionals and crisis lines).
- **Other areas:** the coach can discuss them generally; full coaching marked "coming soon."
- **Architecture:** area coaches are modules under the meta coach, so adding one is configuration, not a rebuild.

### MVP features

- **Life map first** (see below): a visual, 2-minute start before any chat, guided by a philosopher character — choose the areas you care about, mark how close each is to your potential, pick the two that would make the biggest difference, zoom into each, see where to start, say why now
- Onboarding interview → personal vision document (editable) + vision picture (see below)
  - **Adaptive, like a first session with a therapist or coach** — not a static intake form. The AI follows a guide of life areas to cover, but asks follow-up questions based on each answer to dig deeper.
  - **Voice answers (no video).** Each turn, the user can type or tap the in-app mic to record their answer; it's transcribed and they can correct the text before sending. Questions can optionally be read aloud. Turn-based, not live conversation.
- Goals + up to 3 active habits at a time, each on chosen days (daily, weekdays, Mon/Wed/Fri…)
- **Week tab:** this week's plan as a calendar strip and a day-by-day list — habits on their days plus one-off actions (call Mum, meal prep, book a physio). The weekly review ends by planning the coming week with the coach, which fills it in; users can add items themselves and send the week to their phone calendar.
- Check-ins via push notification; **the user decides how often check-ins happen**
- Coach chat with memory of the vision, goals, habits and history
- Weekly review: what went well, what didn't, what to adjust
- User-chosen coach tone (gentle ↔ tough)
- Periodic well-being check (based on Ryff's psychological well-being scale) and life map retakes to show progress beyond streaks

### Not in MVP

Health/screen-time integrations, community/social features, payments, area coaches beyond the launch set, Google/Microsoft calendar accounts, the agentic coach (phase 2).

## Day-one value

Principle: anyone who spends time on the interview must get a lot back immediately.

- **Short first interview** (~10 min, 2–3 areas) that already delivers the payoff; later conversations deepen it.
- At the end they receive: **their vision picture**, **a written vision in their own words**, **one insight they didn't expect** ("you mentioned your kids in every area"), and **1–2 tiny first habits** ready for tomorrow.

## Not just a chatbot

Feedback from the first prototype test (David, 2026-11-25): onboarding felt like any free AI chat. People won't pay for what ChatGPT, Gemini or Claude give them for free. What makes Eudaimonia different, and must be visible from the first minute:

- **Less typing, more doing.** Visual and tap-based steps (life map, pickers, quick replies) wherever a structured answer works; typing only where their own words matter.
  - **Quick replies (2026-11-26):** when the coach asks a short question with a few real answers ("which area first?"), the options appear as buttons under its message: tap one, or tap them in order to **rank** when order matters ("1. Time, 2. Money, 3. Learning"). The text box and voice stay available. Never for open questions about feelings, reasons or stories.
  - **Lead when they're overwhelmed (2026-11-26):** if they sound overwhelmed or stuck ("all three are a mess"), the coach doesn't ask them to choose. It acknowledges the feeling, suggests where to start and why (from their life map and what unlocks the rest), and checks: buttons **Yes, let's start there** / **I'd rather start with …**. When they do choose, it asks "which would make the biggest difference?", never "which worries you most?" (Motivational Interviewing "ask, offer, check"; autonomy from Self-Determination Theory.)
- **They leave with things, not just advice.** After the first session: life map, written vision, vision picture, and habits already in their calendar.
- **It remembers and comes back.** The coach holds the vision and history, checks in, notices patterns, and re-measures the life map so change is visible over time.
- **Visible expertise.** Every area coach works from named, leading frameworks and says so in plain words ("this is a Gottman technique"), so users can see the method behind the advice.

## Life map

The visual first step of onboarding, based on the coaching "Wheel of Life" and the domains of the Harvard Human Flourishing measure (VanderWeele).

**Guide (2026-12-06):** an original character, Theo, an old Greek philosopher with a laurel wreath, walks them through it in speech bubbles beside the steps. He reacts to each choice in a line (e.g. Relationships: "Aristotle thought friendship was one of the greatest goods"), never lectures, and only appears in the life map. His lines are in `src/lib/guide.ts`. He is not the coach and never claims to be a real philosopher.

1. **Choose the areas you care about.** Tap any of the 11 areas (at least 3), and add up to 3 of your own ("Being a dad", "Music"). The wheel grows a wedge for each one.
2. **Mark how far from your potential you are.** One area at a time: "If 10 is you at your best, where are you now?" The wedge fills to their mark; the light beyond it, out to a dotted edge (their full potential), is their **room for growth** (10 − score).
3. **"Which two would make the biggest difference in your life to improve?"** They pick two; these become their focus areas. (Older maps may have one, or up to 3.) Then they **zoom into each focus area** (below) and see **Where you could start**: for each focus area, the part that matters most and the lowest one, each with one tiny first step to take with Theo (also on Progress until they have habits going).
4. **"What brought you here today?"** — the real reason they're here, in their words. Theo adds: "I will use this to give you the most personalised coaching I can." On a retake this becomes **"What keeps you coming back to this work?"**, shown with their previous answer, so the coach can see how their reason is shifting.

The coach receives the map and opens the first session from it (reflecting one pattern, then going deep on their chosen areas) instead of asking generic questions. It also sees the areas they *didn't* choose and their own areas. Areas we don't coach yet are still known, so the coach can keep them in view or point to other help.

**Zoom in (area breakdowns, 2026-11-26):** an area's single score hides its parts. Body at 6 might be sleep 1, eating 10, movement 4, energy 1. Every life area has suggested parts (Money → Spending, Saving, Earning, Debt, Money worry; Career → Enjoying the work, Skills, Direction, Recognition, Work relationships; and so on), so any focus area can be broken down:

- **When (2026-12-20):** during setup, right after picking the two focus areas (each can be skipped), and again for focus areas on a life map retake. Theo's first session then goes through the parts of each focus area, starting with the part that matters most. Beyond that, Today offers "Zoom in on <area> · 1 minute" for each focus area, one per day, before the coach builds habits there. On a life map retake it is offered again for focus areas and for any area whose score moved 2 or more. Any area can be zoomed in from Settings at any time; nothing outside the focus areas is required.
- **How:** tap 1–10 for each part (suggested parts per area, skip any that don't apply), **add their own parts** (up to 3, e.g. "drinking" under Body), pick the one that matters most right now, and an optional one-line why.
- **Keep the gut score.** The area's overall rating is not replaced by an average of the parts; the gap between them is itself an insight the coach can name.
- **Coach use:** aim at the lowest part that matters most, and notice links (sleep 1 and energy 1 → start with sleep). Scores give month-to-month comparisons; the conversation gives the why.
- **Every part has a one-line hint** so people rate the same thing (e.g. Eating: "how well you nourish yourself: regular meals, variety, and how you feel about food").
- **Body is weight-neutral (2026-11-26):** Sleep, Eating, Movement, Strength, Energy, Body image, Health & pain. No "diet" or "physique": we rate how the body feels and what it can do, never how it looks. Body image is about how they feel about and treat their body. Health & pain: the coach asks whether they've seen someone (doctor, physio, chiropractor) and what they advised, then helps them follow it (e.g. turning prescribed back exercises into a tiny daily habit), instead of just saying "see a doctor".
- **Stored per area with a date**, separate from the life map, so each area's parts are tracked over time.
- **Launch areas:** Body, Relationships, Time & attention (the coached areas). Other areas get parts as they get playbooks.

**Re-measure:** the user can retake the life map any time (prompted roughly monthly). The wheel shows the previous map as an outline, and the coach reflects on what changed. This is a progress measure beyond streaks, alongside the periodic well-being check.

## Make it yours (influences)

David's idea (2026-11-25): people already learn from someone, so the coach should speak their language. Straight after the life map, onboarding shows swipe cards of well-known thinkers, authors, teachers and courses (e.g. *Atomic Habits*, Mel Robbins, Brené Brown, the Stoics, Jesus, the Buddha, GTD, Landmark). Swipe right = love, left = not for me, up = don't know them. Then "Anyone else who's shaped you?" and a coaching tone (gentle / balanced / straight-talking), suggested from the swipes. Editable any time from Settings.

**Adding their own (2026-11-26):** type or say any name. Our cards are suggested as they type (one tap = love). Anything else is identified by the light AI model (person, book, podcast, course, tradition), with a one-line description and a lens for the coach, and **shown back for them to confirm** ("Is this who you mean?"; two options if ambiguous). Not recognised → kept in their words and the coach asks about it. People from their own life ("my grandad") are never sent for identification. Figures known for contempt for groups, hate, violence or scams are not blocked but flagged, so the coach engages with what draws them without endorsing the views. Up to 10. Later, with a backend, entries many people add can be reviewed and promoted into cards.

How the coach uses it:

- **Speaks their language.** Frames advice through ideas from people they love, credited briefly ("Mel Robbins' 5-second rule fits here"), in its own words.
- **Frames, never overrides.** Influences change how advice is framed, not what is recommended: the method, playbooks and safety rules still decide.
- **Avoids what they dislike.** Steers away from the style of people marked "not for me" (no hype for someone who dislikes Tony Robbins).
- **Faith follows their lead.** If they love a religious or spiritual figure, the coach may draw on that tradition in their language; it never preaches or tells them what to believe.

Rules:

- Never impersonate, speak as, or imply endorsement by any real person. Cards use symbols and colours, not photos of real people.
- Figures known for harmful views (e.g. contempt for women or other groups) are not offered as cards. If a user types one in, the coach doesn't endorse those views or lecture; it engages with what draws them (discipline, strength, ambition, respect) and coaches towards that in healthy ways.
- Before launch, check card names and descriptions with a lawyer (name use, trademarks such as course names).

## Area playbooks

Each area coach is a **playbook**: a file with the leading frameworks for that area, its interview questions, its go-to techniques and habits, and its limits (when to refer out). The meta coach loads only the playbooks for the user's focus areas. Adding an area = writing and testing a playbook, not rebuilding the app.

**Core method (every area):** Motivational Interviewing (Miller & Rollnick) for how the coach talks; Self-Determination Theory (Deci & Ryan) for autonomy and motivation; WOOP (Oettingen) and implementation intentions (Gollwitzer) for plans; Tiny Habits (Fogg) and *Atomic Habits* (Clear) for habit design; self-compassion (Neff) for setbacks.

| Area | Leading frameworks | Limits | Status |
|---|---|---|---|
| Body | Physical activity guidelines (WHO/ACSM), progressive overload; Precision Nutrition coaching method; CBT-I sleep principles; body appreciation & functionality (Tylka, Alleva); adherence support for professional advice | No calorie targets or weight-loss regimes; never rate or target appearance; pain and conditions: ask what a professional advised and help them follow it, urgent warning signs → care now; disordered-eating referral | Launch |
| Time & attention | Cal Newport (*Deep Work*, *Digital Minimalism*); Oliver Burkeman (*Four Thousand Weeks*); Nir Eyal (*Indistractable*) | No moralising; addiction signs → professional help | Launch |
| Relationships & community | Gottman Institute research (bids, 5:1 ratio, rituals of connection); attachment theory; Nonviolent Communication (Rosenberg); friendship and belonging research (Dunbar, Hall; Surgeon General 2023) — group habits (clubs, classes, teams, faith and volunteer groups) | Habits, not counselling; abuse → crisis protocol | Launch |
| Mental health | Positive psychology (Seligman, PERMA); behavioural activation; ACT (Hayes) | Coaching for well-being, never therapy or diagnosis | Roadmap |
| Career | *Designing Your Life* (Burnett & Evans); *So Good They Can't Ignore You* (Newport); career capital (80,000 Hours) | — | Roadmap |
| Money | Conscious spending (Ramit Sethi); Bogleheads principles; behavioural finance | Education and habits only — never personal investment advice | Roadmap |
| Purpose & spirituality | Aristotle and the Stoics; values work (ACT); Frankl | Respect all beliefs; draw on a faith only when the user loves it (see Make it yours), never preach | Roadmap |
| Other areas | Playbooks written as each area is added | — | Roadmap |

**Quality:** each playbook gets a small test set of example conversations, used to check the coach actually applies its frameworks rather than generic advice (dspy.ts, see Technology). Before launch, have the playbooks reviewed by practising coaches in each area.

## Vision picture

An AI-illustrated picture of the life they described, which gains colour as they make progress.

- **Built from panels, one per life area** (a trail run, a home, a family table, a workplace) composed into one scene. Each panel is generated once in full colour; the app shows it as a pencil sketch and reveals colour progressively. No regeneration needed.
- **Illustration, not photo.** Stylised (e.g. watercolour/sketch). Shows the *life*, never an idealised body shape or weight. User chooses how they're represented; no face photos.
- **Colour is never taken away.** Neglected areas stop gaining colour but keep what was earned.
- **Rewards consistency, not perfection** (e.g. 5 of 7 workouts, completing a weekly review, honest reflection after a miss).
- **Vision can evolve.** Users can update it; old pictures are kept as a timeline of how their vision grew.
- **Paired with obstacles (WOOP).** The picture shows the destination; the coach asks what will get in the way.
- **Cost:** one set at onboarding; regenerations limited on the free tier.

## Check-ins & reminders

Principle: a reminder is support when it's the user's own plan, nagging when it's the app's demand.

**Default design:**
- **Plans in their own words.** Habit setup captures when/where ("Tuesday 7am, before work, I run"); reminders quote it back.
- **One evening check-in** covering the day's habits by default. Pre-habit reminders are opt-in per habit.
- **Ask, don't command** ("How did the run go?" not "Time to run!").
- **Back off when ignored.** After 3 ignored check-ins, reduce frequency and ask once in-app whether the plan still fits.
- **Fade as habits stick.** Consistent habits get fewer reminders.
- **Kind with misses.** No guilt the day after one miss; after two in a row ("never miss twice"), one supportive message asking what got in the way.
- **Quiet hours, varied wording,** and the gentle ↔ tough tone dial apply.
- **Encouragement in every reminder**, rotating: their own *why*, identity ("every run is a vote for who you're becoming"), real progress ("3rd run this week"), short lines from Aristotle / Marcus Aurelius / Seneca / Epictetus (public domain), small practical tips. Cheap model writes a week's worth in one batch, matched to tone.

**Reminder method, chosen per habit:** app notification, calendar event, or none. The evening check-in stays in the app either way.

**Calendar (launch):** write habit events to the phone's own calendars (Google/iCloud/Outlook via the device; no account sign-in). Short encouragement in the event title, longer message in notes. Only the next 1–2 weeks are written, with varied text, refreshed when the app is opened.

**Later:** Google/Microsoft calendar accounts for fresh text per event and free-time-aware scheduling.

## Accountability partner

Opt-in (Settings). Like a paid coach who notices: Theo follows up on anything with a set time, and gets closer to the time when things slip. Setup and internals: [accountability.md](accountability.md).

- **Rules decide when; AI writes a few of the words.** A server loop runs every 5 minutes (pg_cron). Code picks each nudge's time and channel; a cheap model rewrites only the follow-up, the text and the Regroup offer, with fixed lines as fallback.
- **The ladder, by support level per habit:** sticking (≥70% of the last week done) gets one push at the time; normal gets a push at the time, a follow-up at +30 min, a text at +60; after one miss, a heads-up an hour before too; after two in a row, closer all round (−60, −15, 0, +20 push; +45 text).
- **Answer on the notification:** Done / Later (30 min) / Skip. Texts take DONE / LATER / SKIP (and "yes" to "did it happen?"). Three hours with no answer counts as a miss.
- **Being ignored escalates, within limits** (this replaces "back off when ignored" when the partner is on): push → text, never in quiet hours, at most 2 texts a day, only to a number the user confirmed by replying YES.
- **Repeated misses: stop pushing, offer a Regroup.** After 3 misses in 7 days, one push opens a Regroup on that habit (once a week per habit); for 3 days after, no heads-ups or texts for it unless they get back on track.
- **Buddy (optional):** a friend the user names, who must reply YES themselves. One text at most a week per habit, after N misses in 7 days (user picks 2–5), worded as an invitation to check in, never a report; the habit is named only if the user allows. The user gets a heads-up on the nudge before the miss that would trigger it.
- **No voice calls** from the partner (phase 2 voice stays a separate, booked feature).
- **Safety:** a text mentioning suicide or self-harm gets an immediate reply pointing to 988 / 911 and a trusted person; the partner never coaches by text. STOP / HELP / START work everywhere.

## Security & privacy

- **Sign in once** (Sign in with Apple, Google, or passkey) and stay signed in — no sign-in on every open, so check-ins stay fast.
- **Optional app lock** (Face ID / fingerprint / PIN), recommended during onboarding, re-locks after ~5 minutes in the background.
- **Discreet notifications** ("Your check-in is ready"), on by default for mental health and relationships.
- **Discreet calendar titles** option ("🌱 Eudaimonia: morning habit") for shared calendars.
- **Blur the app in the app switcher.**
- Tokens in the phone's secure storage; data encrypted in transit and at rest; tightly limited access.
- Users can **sign out other devices** and **delete all their data** from settings.

## Phase 2: Agentic coach

The meta coach becomes proactive: it decides what to do, when, and which area coach to involve, instead of following fixed rules.

- **How it runs:** event-driven wake-ups, not a constantly running agent. Triggers: scheduled plan times (e.g. a 5pm run), user actions (logged, skipped, ignored), a daily planning pass, the weekly review.
- **Daily planning pass:** once a day per user (cheap model), the meta coach reviews the person's state and decides the day's touchpoints — which, when, which area coach, what tone.
- **Area coaches as specialists:** each has domain knowledge and methods; the meta coach routes to them.
- **Tools the agent can use:** send a message, schedule a follow-up, write a calendar event, adjust a plan (e.g. offer a 20-min version), note something to memory, escalate a crisis.
- **Self-review:** the meta coach checks whether coaching is working (adherence trends, engagement, well-being score) and changes strategy — easier habit, new timing, different approach.
- **AI decides what; code decides how much.** Hard limits enforced in code, not left to the AI: the user's check-in frequency is a ceiling, quiet hours, back-off rules, daily message caps, deterministic crisis handling.
- **Transparency:** users can see why the coach did something and turn proactivity down.
- **Testing:** simulated users to test coach behaviour before release.
- **Voice calls (paid tier):** live, real-time voice conversation with the coach. Users can book calls ("Sunday 7pm weekly review call") and opt in to "call me if I'm slipping." Calls ring as an in-app incoming call (iOS CallKit / Android equivalent). Explicit, revocable consent; short and purposeful; the code-enforced limits apply.
- **Crisis is never handled by an AI call** — route to human crisis lines (988 in the US and Canada) and a user-chosen emergency contact. Elsewhere we link to a maintained, verified directory (findahelpline.com) rather than keeping our own list of numbers, which could go out of date.
- **Not planned:** FaceTime (no API for this), AI avatar video, using the user's camera.
- **Phase 1 groundwork:** build phase 1 on the same loop — rules decide *when*, AI writes *what* — so phase 2 swaps the rules for AI decisions instead of rebuilding.

## Coaching method

Drawn from established research and philosophy:

- **Eudaimonic well-being:** Ryff's model, Self-Determination Theory (autonomy, competence, relatedness), Seligman's PERMA
- **Ryff as a lens (v0.2):** the coach reads flourishing through Ryff's six dimensions (self-acceptance, positive relations, autonomy, mastery of daily life, purpose, personal growth). The person's own vision comes first; the dimensions are a lens, not a checklist.
- **Self-determination theory in every conversation (v0.2):** autonomy (they choose; ask before advising, except lead-and-check when overwhelmed), competence (tiny wins, visible progress, growth paths), relatedness (point to real people and groups, not the coach).
- **Flourishing pulse (v0.2):** six original 1–10 questions, one per Ryff dimension (not items from Ryff's published scale). Taken as a tap card in the chat at the end of the first session, before habits, and every week at the weekly review (two-weekly until 2026-12-20); the coach shows the change and asks which number they'd most like to move. Stored on the device with a date and summarised in the Vision Profile. It is the before/after measure for the two-week test.
- **Safety check (v0.2):** before choosing habits, the coach asks once whether money, housing, health or safety is weighing on them. If yes: acknowledge without pressing, offer a supporting first habit, keep others extra tiny, refer out where needed (health follows the Body rule), Crisis protocol for danger. Noted in a few neutral words only.
- **Growth paths (v0.2):** every habit has a next step beyond its tiny version ("two push-ups now, ten by January"), shown on Today. Move up only when it feels easy and they want to. Reviews ask "Where did you get better at something this week?"
- **Philosophy:** Aristotle (virtue, flourishing), the Stoics
- **Habits:** *Atomic Habits* (James Clear), *Tiny Habits* (BJ Fogg), implementation intentions, WOOP
- **Accountability conversations:** motivational interviewing — challenge without shaming
- **Kindness:** self-compassion (Kristin Neff); "never miss twice" instead of streak shame

## Principles & safety

- **It's a coach, not a therapist.** Never marketed or framed as therapy (several US states restrict AI therapy).
- **Crisis detection from day one.** Signs of self-harm, abuse or crisis → hand off to crisis lines and human professionals.
- **No dependency.** Success is measured by the person's life, not time in the app. Check-ins are short. The coach regularly points people toward real people. A coach that becomes someone's primary relationship has failed.
- **Privacy is the trust model.** No ads, no selling data. Sensitive data encrypted.

## Technology

**Principle:** boring, proven technology for anything holding user data; newer tools only where they add clear value and can be swapped out.

**Foundation**
- **App:** Expo (React Native) for iOS and Android.
- **Backend:** Postgres with vector search (pgvector), hosted on a managed platform such as Supabase — encryption, per-user access control, backups and simple "delete all my data."
- **AI calls run on the server only;** API keys never ship in the app. A cheap model handles routine check-ins; a stronger model handles onboarding, weekly reviews and deeper conversations.

**From Reuven Cohen's (ruvnet) open-source stack** — all MIT-licensed on npm:

| Tool | What it does | How we use it | When |
|---|---|---|---|
| **dspy.ts** | Automatic prompt optimisation against examples and a quality score (TypeScript port of Stanford's DSPy) | Measure and improve coach quality; help the cheap model approach the strong model's quality (lowers AI cost). Pairs with simulated-user testing. Works on prompts, holds no user data. | Coach prototype |
| **AgentDB / RuVector** | Vector memory that learns which memories were actually useful | Pilot as coach memory behind a swappable memory interface; adopt only if it recalls better than pgvector | Pilot during MVP build |
| **Ruflo** | Coordinates AI coding agents (already installed on the dev machine) | Development tooling only, used selectively — not part of the app | Now, as needed |
| **MidStream** | Analyses an AI reply while it's still streaming | Possible safety gate for live voice calls (catch crisis language mid-reply) | Evaluate in phase 2 |

**Not using:** agentic-flow (model switching is a few lines of our own code), SAFLA (Python; overlaps AgentDB), RuView (WiFi presence/vital-sign sensing — not relevant and too invasive for a privacy-first app).

**Caution:** the ruvnet projects move very fast (often several releases a week) and are largely single-maintainer. Before adopting any in production: pin exact versions, review the code, and keep it behind an interface we control.

## Pricing & AI cost

- **Free tier:** discovery across all areas, vision picture, + deep coaching in **one area of growth** of the user's choice. Runs on a cheaper AI model.
- **Paid tier — $14.99/month or $99/year:** deep coaching in **all areas** (all launch coaches now; new coaches as they ship). Annual plan is the promoted option.
- **7-day free trial** of the full paid tier.
- **Considering:** founding-member discount for early subscribers; a premium tier (~$24.99–29.99/mo) when live voice calls arrive in phase 2.
- **Unit economics (to verify in prototype):** app stores take 15% (small-developer rate), so $14.99 nets ~$12.75; expected AI cost ~$1–3 per active user per month.
- **Market reference (2026):** AI journals/wellness apps $8–15/mo (Reflection, Finch, Rosebud, Headspace, Mindsera, Calm); Noom ~$59–70/mo.
- **Routine check-ins use a cheap model** for every tier; deeper conversations (onboarding, weekly review, "why didn't I?" regroups) can use a stronger model.

## Decisions log

- 2026-11-23 — Launch coaches: Body, Time & attention, Relationships.
- 2026-11-23 — Relationships uses the habits-not-counseling model (resolves David/Ethan debate).
- 2026-11-23 — Free = 2 areas on a cheaper model; paid = all areas. Cheap model for routine check-ins. _(Superseded below: free = 1 area.)_
- 2026-11-23 — User controls check-in frequency.
- 2026-11-23 — Check-in/reminder design, device-calendar reminders, security approach, vision picture and day-one value principle adopted.
- 2026-11-23 — Agentic meta coach planned for phase 2, with phase 1 built on the same loop.
- 2026-11-23 — MVP interview is adaptive with turn-based voice answers (no video). Live voice and coach calls are phase 2.

- 2026-11-23 — Pricing: free = 1 area; paid = $14.99/month or $99/year, all areas.
- 2026-11-25 — In-app mic button (transcribed on the server) and a Week tab with this week's plan (calendar strip + list), filled by the weekly review / "plan my week" with the coach.
- 2026-11-24 — Technology: Postgres/pgvector foundation; dspy.ts for coach quality; AgentDB/RuVector piloted as swappable memory; Ruflo for dev only; MidStream evaluated in phase 2.
- 2026-11-25 — Prototype coach temporarily runs on a free Gemini key (Google AI Studio); Claude when a Claude key is set. Free tier: test with made-up details only.
- 2026-11-25 — "Not just a chatbot" principle, visual life map onboarding (assess all areas, coach a few) and evidence-based area playbooks adopted (David's prototype feedback).

- 2026-11-26 — Coach instructions v0.2: Ryff lens, self-determination theory section, flourishing pulse (tap card, every two weeks), safety check before habits, habit growth paths (Next step column), Relationships widened to community and groups (stored name unchanged). Research summary in docs/research-basis.md.
- 2026-12-06 — Reminders (first step toward the agentic coach): local phone notifications for the evening check-in, week-plan tasks and opt-in habit nudges, plus up to 3 coach-chosen touchpoints a week (with a visible reason). A daily cheap-model pass writes the words from the user's goals; code enforces the limits (frequency ceiling, quiet hours, daily cap, back-off, fade, discreet mode). After the coach saves a plan or habits, the app asks whether to add them to the calendar. Server-sent push (reminders while the app hasn't been opened for days) comes with EAS Hosting and a development build.
- 2026-12-20 — Ethan's feedback round: pick **two** focus areas (not one); zoom into each right after picking them, with parts for every life area; **Where you could start** (tiny first steps per part) on the first open and on Progress; Theo asks about the parts in the first session and now and then after. **Weekly check-in** gets its own weekly timer (Vision Profile edits no longer push it back), a weekly pulse, follow-through habit by habit ("you planned 3, did 2"), and re-rating the parts of each zoomed-in area in a tap card. **Progress over time** by weeks or months (follow-through, focus-area scores, pulse). The Me tab hides Theo's own sections (notes, pulse table, coaching style). The wheel shows full area names, and on a retake the change is a green or red band across the wedge, not a dashed line; the area being rated is outlined as a whole wedge. The Week view shows every habit on every day and, if allowed, the phone's own calendar events. Push: the `expo-notifications` plugin (needed for remote push on iOS) and test buttons.
- 2026-12-20 — Accountability partner (opt-in): a server loop every 5 minutes nudges at each timed habit or task, escalating closer to the time with each miss (push, then an SMS the user confirmed), with Done / Later / Skip on the notification and by text. After repeated misses it stops escalating and offers a Regroup. Optional buddy gets at most one text a week, after double opt-in. No voice calls. Replaces "back off when ignored" for users who turn it on; local habit nudges step aside so nothing doubles.
- 2026-12-06 — Coach switched to OpenAI `gpt-5-mini` on a paid key (model set in `.env`, so it can move to a newer model); voice transcription also moved to OpenAI (`gpt-4o-mini-transcribe`), Gemini kept as fallback.
- 2026-12-17 — OpenAI retired `gpt-5-mini`; the coach moved to its successor `gpt-6.1-terra` (low reasoning for chat, none for check-ins).
- 2026-12-06 — Sign-in with Apple (iPhone, native) and Google (browser sheet), plus email; sign-in comes after Theo's intro (life map, make it yours) and before the first session, with "Already have an account?" at the start for returning users.
- 2026-12-06 — Onboarding without tabs: after the welcome and sign-in, one full-screen flow (life map → make it yours → first session); once the vision is saved, Theo gives a skippable tour of the tabs (replayable from Settings). The Setup tab is gone.
- 2026-12-06 — Backend: Supabase for accounts (email + password while there's no domain/custom SMTP; 6-digit email codes after) and the cloud copy of each user's data, in proper tables with row-level security; the phone keeps a working copy (offline first). AI routes stay Expo API routes, to be hosted on EAS Hosting, and require a signed-in user. Cloudflare R2 considered later for heavy files (images, audio) because of free egress.
- 2026-12-06 — Personal life map: choose the areas you care about (plus up to 3 of your own), then mark how close each is to your potential, so the wheel shows room for growth, then pick the one area that would make the biggest difference; Theo asks why they came and says he'll use it to personalise their coaching; guided by Theo, an original philosopher character. Replaces rating all 11 areas for satisfaction (older maps still read as satisfaction).
- 2026-11-25 — "Make it yours": influences swipe cards after the life map, coaching tone, and coach rules (credit ideas, never impersonate, influences frame but don't override, faith follows the user's lead) adopted (David's idea).

## Open decisions

- None right now.

## Next steps

1. Agree on this spec (resolve open decisions).
2. Prototype the coach: write the coach's instructions; David and Ethan use it daily for two weeks before building the app.
3. Have practising coaches review each area playbook.
4. Build the MVP app: Expo (React Native) mobile app + backend for accounts, data and AI calls (API keys stay on the server).
