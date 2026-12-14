# Submission Note

ManaVoice AI is for customers who prefer speaking and for local repair technicians who need structured service requests. I chose the use case because natural calls contain useful but unorganized details that technicians currently extract manually.

What broke and what I did about it: JSON-file persistence would not survive serverless restarts. I replaced it with Neon PostgreSQL, retained the server-validated confirmation flow, and added database-backed duplicate prevention. The technician dashboard now requires a server-side password.

Real participant feedback: PENDING. A real person must complete the documented test before this is filled.

Live demo: https://manavoice-ai.vercel.app/

Public repository: https://github.com/harishdtu/manavoice-ai

The automated suite passed 17/17 tests, including live Neon create/read/update/idempotency checks; lint and production build passed. The dashboard API rejects unauthenticated access. Real microphone testing and participant feedback remain PENDING.

With one more week, I would add stronger provider-backed multilingual speech, technician accounts and roles, notifications, and more reliable interruption handling.

Tools used: Next.js, TypeScript, Tailwind CSS, Zod, browser Web Speech, browser SpeechSynthesis, Vitest, Neon PostgreSQL, and Copilot assistance. No Gemini LLM call is used.
