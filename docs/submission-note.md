# Submission Note

ManaVoice AI is for customers who prefer speaking and for local repair technicians who need structured service requests. I chose the use case because natural calls contain useful but unorganized details that technicians currently extract manually.

## Comsync reviewer demo

Open the [voice agent](https://manavoice-ai.vercel.app/) and use sample details. Review the preview and explicitly confirm. The saved request stays visible as a read-only summary. Follow the link to the [public dashboard](https://manavoice-ai.vercel.app/dashboard) and match the ticket ID. No login or password is needed. If the dashboard is already open, return to the tab or refresh it.

The read-only dashboard shows a ticket ID, category, general issue, urgency, visit window and status. The server builds descriptions from fixed phrases and hides unrecognized visit text. Names, localities, contacts, transcripts and private notes stay out of the public response. Private reads and real status changes require server-side authorization.

What broke and what I did about it: JSON-file persistence would not survive serverless restarts. I replaced it with Neon PostgreSQL, retained the server-validated confirmation flow, and added database-backed duplicate prevention. Reviewers can see anonymized tickets without a password.

Real participant feedback: PENDING. A real person must complete the documented test before this is filled.

Live demo: https://manavoice-ai.vercel.app/

Public repository: https://github.com/harishdtu/manavoice-ai

The automated suite passed 56/56 tests, including live Neon create/read/update/idempotency checks; lint and production build passed. The private ticket API rejects unauthenticated reads and status changes. Real microphone testing and participant feedback remain PENDING.

With one more week, I would add stronger provider-backed multilingual speech, technician accounts and roles, notifications, and more reliable interruption handling.

Tools used: Next.js, TypeScript, Tailwind CSS, Zod, browser Web Speech, browser SpeechSynthesis, Vitest, Neon PostgreSQL, and Copilot assistance. No Gemini LLM call is used.

## Conversation regression

The reported ceiling-fan conversation looped between category and locality. Replaying all seven turns against eae8cb2 preserved electrical but missed the short name, extra symptom and unfamiliar town. The extractor accepted short names only during greeting, kept only the first description and used a city list (lib/conversation.ts lines 22, 32 and 35). Automatic listening also reused callbacks holding older drafts (app/page.tsx lines 78, 166 and 227–234). The extractor replay alone did not reproduce the alternating prompts.

Speech and preview edits now share current state. The next missing field guides extraction, symptoms accumulate, and only one final result per listening session is accepted. Edits invalidate the current review. The replay now asks for urgency, then visit time before confirmation.

At e2228cf, all 32 automated tests passed, including three live Neon checks. ESLint and the production build passed. Post-fix microphone testing and other-person testing remain PENDING.

## Preferred visit time

In a reported microphone test, both “12:30 p.m.” and “12:30 p.m. today” triggered a repeat question. The e2228cf regression replay confirmed that the matcher required unpunctuated AM/PM and missed the trailing day. A separate letter check rejected numeric times like 14:30.

The conversation now normalizes the clock, combines the day and time in either order or across turns, and requests clarification for ambiguous times. A local headless Chrome text replay showed 12:30 PM in the visible preview during discovery and Today at 12:30 PM at review. Saving still requires explicit confirmation.

At 0b2b41a, all 51 tests passed, including three live Neon tests. Lint and the production build passed. Post-fix microphone and other-person validation remain PENDING.
