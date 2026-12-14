import { randomUUID } from "crypto";

const confirmations = new Map<string, { fingerprint: string; sessionId: string; expiresAt: number }>();

export function createConfirmation(sessionId: string, fingerprint: string) {
  const nonce = randomUUID();
  confirmations.set(nonce, { fingerprint, sessionId, expiresAt: Date.now() + 10 * 60 * 1000 });
  return nonce;
}

export function verifyConfirmation(nonce: string, sessionId: string, fingerprint: string) {
  const confirmation = confirmations.get(nonce);
  if (!confirmation) return false;
  if (confirmation.expiresAt < Date.now()) {
    confirmations.delete(nonce);
    return false;
  }
  const valid = confirmation.sessionId === sessionId && confirmation.fingerprint === fingerprint;
  if (valid) confirmations.delete(nonce);
  return valid;
}
