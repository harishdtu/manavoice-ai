# Architecture

Browser microphone -> Web Speech recognition -> deterministic stage/extraction state -> preview -> explicit server-issued confirmation -> Next.js API -> Zod validation -> Neon PostgreSQL -> password-protected technician dashboard.

The primary voice implementation uses browser Web Speech and SpeechSynthesis. It is one working stack, not competing providers. Browser support and Telugu/Hindi voices vary. No external LLM is currently called.

Persistence uses `pg` with Neon's pooled `DATABASE_URL`. An additive `CREATE TABLE IF NOT EXISTS` initializes `manavoice_tickets`; it does not delete or rewrite existing rows. A unique `(session_id, idempotency_key)` constraint prevents duplicate creates.

Ticket list and status APIs require the server-side `DASHBOARD_PASSWORD`; unset configuration fails closed. Never prefix this variable with `NEXT_PUBLIC_`.

Dangerous situation language adds safety guidance. There is no repair instruction behavior. Ticket creation retains the existing exact-draft confirmation validation. No Gemini or other LLM is used.
