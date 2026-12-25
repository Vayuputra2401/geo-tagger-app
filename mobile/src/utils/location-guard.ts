// Decides whether a position may be printed on a photo. Pure logic, no device calls.
// Phones report whether a fix is simulated. That flag catches ordinary fake-GPS apps, but a rooted or
// jailbroken phone can hide it, so this is a strong check and not proof.

import { distanceMetres } from './distance.ts';

export type Fix = {
  lat: number; lon: number; alt: number | null; acc: number;
  /** When the fix was made, in ms. */
  time: number;
  /** What the phone says: true for a simulated position. undefined when it can't tell. */
  mocked?: boolean;
};

export type GuardReason = 'waiting' | 'mocked' | 'unverified' | 'clock' | 'jump' | 'stale' | 'vague';
export type GuardStatus = { ok: true; fix: Fix } | { ok: false; reason: GuardReason; message: string; fix: Fix | null };

export const LIMITS = {
  /** A fix older than this can't be used for a photo. */
  staleMs: 10_000,
  /** Keep refusing for this long after the last simulated fix: the phone can go on serving it from cache. */
  afterMockMs: 10_000,
  /** Keep refusing for this long after an impossible jump. */
  afterJumpMs: 15_000,
  /** Faster than any airliner, in m/s. */
  maxSpeed: 400,
  /** Ignore small jumps, which are ordinary GPS noise. */
  minJump: 500,
  /** A brand-new fix should not be further than this from the phone's clock. */
  clockMs: 120_000
};

export const MESSAGES: Record<GuardReason, string> = {
  waiting: 'Finding your position…',
  mocked: 'Mock location detected. Turn off any fake GPS app, then wait a few seconds.',
  unverified: "This phone can't confirm that the position is real.",
  clock: "Your phone's clock doesn't match the GPS time. Turn on automatic date and time.",
  jump: 'Your position jumped further than anyone can travel. Checking it again…',
  stale: 'The last position is too old. Waiting for a new one…',
  vague: 'GPS is not accurate enough yet. Move into the open, or turn on precise location.'
};

export class LocationGuard {
  private last: Fix | null = null;
  private mockedAt = -Infinity;
  private jumpedAt = -Infinity;
  private clockWrong = false;
  private unverified = false;
  private readonly allowUnknown: boolean;
  private readonly allowMocked: boolean;

  constructor(opts: { allowUnknown?: boolean; allowMocked?: boolean } = {}) {
    this.allowUnknown = !!opts.allowUnknown;
    this.allowMocked = !!opts.allowMocked;
  }

  /** Take in a fix that arrived at time `now`. */
  add(fix: Fix, now: number) {
    if (fix.mocked && !this.allowMocked) {
      // A fake position must never be the starting point for judging the real one.
      this.mockedAt = now; this.last = null; this.clockWrong = false; this.unverified = false;
      return;
    }
    if (this.last && fix.time < this.last.time) return; // arrived out of order
    this.unverified = fix.mocked === undefined && !this.allowUnknown;
    this.clockWrong = Math.abs(now - fix.time) > LIMITS.clockMs;
    const prev = this.last;
    if (prev) {
      const metres = distanceMetres(prev.lat, prev.lon, fix.lat, fix.lon) - prev.acc - fix.acc;
      const seconds = Math.max(1, (fix.time - prev.time) / 1000);
      if (metres > LIMITS.minJump && metres / seconds > LIMITS.maxSpeed) this.jumpedAt = now;
    }
    this.last = fix;
  }

  /** maxAccuracy: metres, 0 for no limit. */
  status(now: number, maxAccuracy = 0): GuardStatus {
    const no = (reason: GuardReason): GuardStatus => ({ ok: false, reason, message: MESSAGES[reason], fix: this.last });
    if (now - this.mockedAt < LIMITS.afterMockMs) return no('mocked');
    const fix = this.last;
    if (!fix) return no('waiting');
    if (this.unverified) return no('unverified');
    if (this.clockWrong) return no('clock');
    if (now - this.jumpedAt < LIMITS.afterJumpMs) return no('jump');
    if (now - fix.time > LIMITS.staleMs) return no('stale');
    if (maxAccuracy > 0 && fix.acc > maxAccuracy) return no('vague');
    return { ok: true, fix };
  }
}
