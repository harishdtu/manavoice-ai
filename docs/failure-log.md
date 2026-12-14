# Failure Log

## Actual failures and fixes

- TypeScript initially rejected a malformed `toUpper` call; it was corrected to `toUpperCase()`.
- React lint initially rejected an effect that set state synchronously; session creation was moved to a deferred timer.
- A persistence patch temporarily left malformed TypeScript braces; the store was repaired and rebuilt.
- The first store test could not import the `server-only` marker under Vitest; the marker was removed because server API boundaries keep persistence server-side.
- Prompt-injection text was initially interpreted as urgency; extraction now rejects prompt-injection instructions before field parsing.
- Gas smell was not initially covered by the safety-detail regex; it was added.

No real participant, deployment, or microphone failure has been observed yet.
