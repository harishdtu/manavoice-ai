# Architecture

Browser microphone -> Web Speech recognition -> transcript -> stage/extraction state -> preview -> explicit confirmation -> Next.js API -> Zod validation -> JSON persistence -> technician dashboard.

The primary voice implementation uses browser Web Speech and SpeechSynthesis. It is one working stack, not competing providers. Browser support and Telugu/Hindi voices vary. No external LLM is currently called.

Development persistence is `.data/tickets.json`. It survives refreshes and local restarts but is unsuitable for serverless production. Production requires Postgres or Vercel KV.

Dangerous situation language adds safety guidance. There is no repair instruction behavior. Ticket creation requires explicit confirmation and server validation.
