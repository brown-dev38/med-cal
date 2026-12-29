const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_ACCOUNT = 5;
/** Higher, because a whole office can share one address. Stops guessing across many accounts. */
const MAX_PER_CLIENT = 50;

const attempts = new Map<string, { count: number; until: number }>();

/**
 * Counts the attempt before the password is checked, so parallel guesses cannot slip past.
 * Returns null when blocked, otherwise a function to call once the password proves right.
 */
export function startAttempt(client: string, email: string, now = Date.now()) {
  for (const [k, v] of attempts) if (v.until <= now) attempts.delete(k);
  const accountKey = `${client}|${email}`;
  const count = (key: string) => attempts.get(key)?.count ?? 0;
  if (count(accountKey) >= MAX_PER_ACCOUNT || count(client) >= MAX_PER_CLIENT) return null;

  for (const key of [accountKey, client])
    attempts.set(key, { count: count(key) + 1, until: now + WINDOW_MS });
  return () => {
    attempts.delete(accountKey);
    const own = attempts.get(client);
    if (own) own.count--;
  };
}
