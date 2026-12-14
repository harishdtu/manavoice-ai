# Evaluation

Run `npm test`. Tests use Vitest and need no paid API.

Actual automated results: 17 tests passed across ticket validation, confirmations, correction, cancellation, safety, prompt injection, persistence, idempotency, and status behavior.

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
- Browser microphone test: PENDING.
- Telugu, Hindi, and code-switching: PENDING/UNVERIFIED.
- Real participant: PENDING.
