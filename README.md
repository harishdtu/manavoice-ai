# ManaVoice AI

ManaVoice AI turns a spoken home-repair request into a reviewed, persisted technician service ticket.

**Problem:** Customers describe electrical, plumbing, and appliance problems in unstructured calls; technicians manually extract details.

**Why voice:** It lowers typing friction and supports users who communicate naturally by speech.

**Current voice status:** Uses browser Web Speech recognition and browser SpeechSynthesis. English (India) is the target baseline. Telugu, Hindi, and code-switching depend on browser/provider support and remain unverified.

## Comsync reviewer demo

Open the [voice agent](https://manavoice-ai.vercel.app/) and use sample details. Review the preview and explicitly confirm. The saved request stays visible as a read-only summary. Follow the link to the [public dashboard](https://manavoice-ai.vercel.app/dashboard) and match the ticket ID. No login or password is needed. If the dashboard is already open, return to the tab or refresh it.

The read-only dashboard shows a ticket ID, category, general issue, urgency, visit window and status. The server builds descriptions from fixed phrases and hides unrecognized visit text. Names, localities, contacts, transcripts and private notes stay out of the public response. Private reads and real status changes require server-side authorization.

## Verified implementation

- No paid or external LLM is currently used.
- Conversation logic is deterministic and stateful.
- Chrome/Edge Web Speech recognition applies the selected language code to recognition and SpeechSynthesis.
- The app uses explicit review and server-issued confirmation tokens bound to the exact reviewed draft.
- Confirmation expires after 10 minutes and is consumed after one successful ticket creation.
- Neon PostgreSQL persistence with a non-destructive `CREATE TABLE IF NOT EXISTS` schema.
- Private ticket reads and status updates require `DASHBOARD_PASSWORD`; unset configuration fails closed.
- Deterministic conversation and existing confirmation validation are retained.
- Tests: 56/56 passed, including live Neon create/read/update/idempotency checks.
- ESLint and production build passed.
- The demo reads anonymized records from `/api/public-tickets` without credentials.
- Real microphone and real-user tests remain PENDING.

## Live links

- Demo: https://manavoice-ai.vercel.app/
- Repository: https://github.com/harishdtu/manavoice-ai

## Run locally

```powershell
$env:PATH="C:\Program Files\nodejs;" + $env:PATH
npm install
npm run dev
```

Open `http://localhost:3000`. Use Chrome or Edge over localhost/HTTPS and allow microphone access. Text fallback is available.

## Test

```powershell
npm test
npm run lint
npm run build
```

## Architecture

Microphone -> browser speech recognition -> deterministic conversation state -> preview -> server-issued confirmation -> Zod/API validation -> Neon PostgreSQL -> password-free anonymized dashboard. No Gemini/LLM is used.

## Environment

Set `DATABASE_URL` and a long random `DASHBOARD_PASSWORD` in the ignored `.env.local`. Both are server-only. Never add real values to `.env.example` or client code.

## Persistence and deployment

Tickets persist in the linked Neon PostgreSQL project. The table is created additively on first access; existing rows are not dropped. Application writes use the pooled `DATABASE_URL`.

The application is deployed at the demo URL above and the source is available in the public repository.

## Privacy

No raw audio is stored. Cancellation creates no ticket. No WhatsApp message is sent automatically.
The private ticket list and status API require a dashboard password.

**Real-user status:** PENDING until a real participant completes [the testing protocol](docs/user-testing.md).

## Conversation regression

The reported ceiling-fan conversation looped between category and locality. Replaying all seven turns against eae8cb2 preserved electrical but missed the short name, extra symptom and unfamiliar town. The extractor accepted short names only during greeting, kept only the first description and used a city list (lib/conversation.ts lines 22, 32 and 35). Automatic listening also reused callbacks holding older drafts (app/page.tsx lines 78, 166 and 227–234). The extractor replay alone did not reproduce the alternating prompts.

Speech and preview edits now share current state. The next missing field guides extraction, symptoms accumulate, and only one final result per listening session is accepted. Edits invalidate the current review. The replay now asks for urgency, then visit time before confirmation.

At e2228cf, all 32 automated tests passed, including three live Neon checks. ESLint and the production build passed. Post-fix microphone testing and other-person testing remain PENDING.

## Preferred visit time

In a reported microphone test, both “12:30 p.m.” and “12:30 p.m. today” triggered a repeat question. The e2228cf regression replay confirmed that the matcher required unpunctuated AM/PM and missed the trailing day. A separate letter check rejected numeric times like 14:30.

The conversation now normalizes the clock, combines the day and time in either order or across turns, and requests clarification for ambiguous times. A local headless Chrome text replay showed 12:30 PM in the visible preview during discovery and Today at 12:30 PM at review. Saving still requires explicit confirmation.

At 0b2b41a, all 51 tests passed, including three live Neon tests. Lint and the production build passed. Post-fix microphone and other-person validation remain PENDING.
