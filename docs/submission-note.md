# Submission Note

ManaVoice AI is for customers who prefer speaking and for local repair technicians who need structured service requests. I chose the use case because natural calls contain useful but unorganized details that technicians currently extract manually.

What broke and what I did about it: The initial API trusted a caller-supplied confirmation flag and did not bind confirmation to the reviewed draft. I added a server-issued confirmation nonce with an exact draft fingerprint, required renewal after edits, and consumed confirmations after successful use.

Real participant feedback: PENDING. A real person must complete the documented test before this is filled.

With one more week, I would add a production database, stronger provider-backed multilingual speech, server-side transcript extraction, authentication, technician notifications, and more reliable interruption handling.

Tools used: Next.js, TypeScript, Tailwind CSS, Zod, browser Web Speech, browser SpeechSynthesis, Vitest, and local JSON persistence.
