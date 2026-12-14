# ManaVoice AI

ManaVoice AI turns a spoken home-repair request into a reviewed, persisted technician service ticket.

**Problem:** Customers describe electrical, plumbing, and appliance problems in unstructured calls; technicians manually extract details.

**Why voice:** It lowers typing friction and supports users who communicate naturally by speech.

**Current voice status:** Uses browser Web Speech recognition and browser SpeechSynthesis. English (India) is the target baseline. Telugu, Hindi, and code-switching depend on browser/provider support and remain unverified.

## Verified implementation

- No paid or external LLM is currently used.
- Conversation logic is deterministic and stateful.
- Chrome/Edge Web Speech recognition applies the selected language code to recognition and SpeechSynthesis.
- The app uses explicit review and server-issued confirmation tokens bound to the exact reviewed draft.
- Confirmation expires after 10 minutes and is consumed after one successful ticket creation.
- Local JSON persistence survives application restarts locally.
- Automated logic/persistence tests: 17 passed.
- Real microphone and real-user tests remain PENDING.

## Deployment status

Deployment is BLOCKED pending usable `DATABASE_URL` and Vercel credentials in this environment. The available Gemini key is not used by the current application and was removed from environment files. Local JSON persistence is verified only for local development.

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

Microphone -> browser speech recognition -> conversation state -> preview -> explicit confirmation -> Zod/API validation -> local JSON persistence -> technician dashboard. See [architecture](docs/architecture.md).

## Environment

Copy `.env.example` to `.env.local` only if adding provider configuration. No permanent API key belongs in frontend code.

## Persistence and deployment

Tickets persist locally in `.data/tickets.json` and survive local restarts. This is unsuitable for serverless production; replace `lib/store.ts` with Postgres or Vercel KV before deployment. A live deployment URL remains PENDING.

## Privacy

No raw audio is stored. Cancellation creates no ticket. No WhatsApp message is sent automatically.

**Real-user status:** PENDING until a real participant completes [the testing protocol](docs/user-testing.md).
