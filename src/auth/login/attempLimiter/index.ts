const MAX_FAILS = 5;
const COOLDOWN_MS = 5 * 60 * 1000;

interface Attempt {
  count: number;
  lastAttempt: number;
}

const attempts = new Map<string, Attempt>();

export default class LoginAttemptLimiter {
  private static instance: LoginAttemptLimiter;
  constructor() {}
  static getInstance(): LoginAttemptLimiter {
    if (!LoginAttemptLimiter.instance) {
      LoginAttemptLimiter.instance = new LoginAttemptLimiter();
    }
    return LoginAttemptLimiter.instance;
  }

  isBlocked(nombre: string): boolean {
    const record = attempts.get(nombre);
    if (!record) return false;

    const { count, lastAttempt } = record;
    const now = Date.now();

    if (count >= MAX_FAILS && now - lastAttempt < COOLDOWN_MS) {
      return true;
    }

    if (now - lastAttempt >= COOLDOWN_MS) {
      attempts.set(nombre, { count: 0, lastAttempt: now });
    }

    return false;
  }

  recordFail(nombre: string): void {
    const now = Date.now();
    const current = attempts.get(nombre);

    if (!current) {
      attempts.set(nombre, { count: 1, lastAttempt: now });
    } else {
      attempts.set(nombre, {
        count: current.count + 1,
        lastAttempt: now,
      });
    }
  }

  debug(nombre: string): Attempt | undefined {
    return attempts.get(nombre);
  }

  reset(nombre: string): void {
    attempts.delete(nombre);
  }
}
