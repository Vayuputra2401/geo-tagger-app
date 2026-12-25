import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { createStore } from '@/state/store';
import { LocationGuard, type Fix, type GuardStatus } from '@/utils/location-guard';

// Simulators only have simulated positions. Development builds can let them through with
// EXPO_PUBLIC_ALLOW_MOCK=1. __DEV__ is false in every store build, so this can't be turned on there.
const allowMocked = __DEV__ && process.env.EXPO_PUBLIC_ALLOW_MOCK === '1';
const guard = new LocationGuard({ allowMocked, allowUnknown: process.env.EXPO_OS === 'web' });
const tick = createStore(0);

const toFix = (p: Location.LocationObject): Fix => ({
  lat: p.coords.latitude, lon: p.coords.longitude, alt: p.coords.altitude,
  acc: p.coords.accuracy ?? 9999, time: p.timestamp, mocked: p.mocked
});
const take = (p: Location.LocationObject) => { guard.add(toFix(p), Date.now()); tick.set(tick.get() + 1); };

async function askNow() {
  const late = new Promise<null>(r => setTimeout(() => r(null), 8000));
  const p = await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest }), late]).catch(() => null);
  if (p) take(p);
}

/** Ask the phone for its position again at the moment of capture, and check that one. */
export async function verifyNow(maxAccuracy: number): Promise<GuardStatus> {
  await askNow();
  return guard.status(Date.now(), maxAccuracy);
}

/** Follow the position while `active`, and say whether a photo may use it. */
export function useVerifiedLocation(active: boolean, maxAccuracy: number): GuardStatus {
  'use no memo'; // the answer depends on the time and on the guard, which React can't see
  tick.use();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    let sub: Location.LocationSubscription | null = null, stopped = false, asking = false, askedAt = Date.now();
    Location.watchPositionAsync({ accuracy: Location.Accuracy.Highest, timeInterval: 1000, distanceInterval: 0 }, take)
      .then(s => { if (stopped) s.remove(); else sub = s; }).catch(() => {});
    const timer = setInterval(() => {
      const t = Date.now(), s = guard.status(t);
      setNow(t);
      // A phone lying still can stop sending updates, so ask again before the last one gets old.
      const age = s.fix ? t - s.fix.time : Infinity;
      if (!asking && age > 5000 && t - askedAt > 3000) { asking = true; askedAt = t; askNow().finally(() => { asking = false; }); }
    }, 1000);
    return () => { stopped = true; sub?.remove(); clearInterval(timer); };
  }, [active]);
  return guard.status(Math.max(now, Date.now()), maxAccuracy);
}
