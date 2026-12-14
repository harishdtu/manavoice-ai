# Evaluation

Run `npm test`. Tests use Vitest and need no paid API.

Actual automated results: 17/17 passed. Three persistence tests connected to Neon and verified create, retrieval, status update, and idempotent duplicate handling; test rows were cleaned up afterward.

Manual voice checklist:
- English
- Telugu
- Telugu-English code-switching
- Hindi if browser-supported
- Background noise
- Unclear speech
- Interruption
- Microphone permission denial
- Cancellation
- Correction before confirmation
- End-to-end persisted ticket

Mocked tests do not establish real multilingual voice performance.

## Actual status

- Automated logic/persistence tests: 17 passed.
- Production build: passed.
- ESLint: passed.
- Neon ticket list API: unauthenticated request returned HTTP 401; authenticated retrieval succeeded.
- Customer and dashboard pages: HTTP 200.
- Browser microphone test: PENDING.
- Telugu, Hindi, and code-switching: PENDING/UNVERIFIED.
- Real participant: PENDING.
