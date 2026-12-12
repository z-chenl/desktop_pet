import type { Pose } from '../contracts.ts';

export interface Stroke {
  id: string;
  at: number;
  anonymous?: boolean;
}
export interface StudioInput {
  time: number;
  gazeX: number;
  gazeY: number;
  mouse: number;
  pet: number;
  sleep: number;
  strokes: readonly Stroke[];
  click: number;
  pose?: Pose;
  elapsed?: number;
  liftDuration?: number;
  sway?: number;
  playing?: boolean;
}
export type Key = { id: string; x: number; y: number; z: number };
export const clamp = (x: number) => Math.max(0, Math.min(1, x));
export const fade = (x: number, start: number, end: number) => {
  const t = clamp((x - start) / (end - start));
  return t * t * (3 - 2 * t);
};
export const windowed = (x: number, a: number, b: number, c: number, d: number) =>
  fade(x, a, b) * (1 - fade(x, c, d));
export const keyTravel = 0.065;

export function keyboard(keys: readonly Key[], strokes: readonly Stroke[], now: number) {
  const pressures = new Map<string, number>();
  const tags: { key: Key; age: number }[] = [];
  const impacts: { key: Key; age: number; force: number }[] = [];
  for (const { id, at, anonymous } of strokes) {
    const age = now - at;
    if (age < 0 || age >= 640) continue;
    const key = keys.find((k) => k.id === id);
    if (!key) continue;
    // First the paw lands, then the switch bottoms out, then the name floats up.
    const force = windowed(age, 90, 111, 144, 178);
    if (force > 0) pressures.set(id, Math.max(pressures.get(id) ?? 0, force));
    if (age >= 100 && !anonymous) tags.push({ key, age: age - 100 });
    if (age < 318) impacts.push({ key, age, force });
  }
  function target(side: number) {
    const hits = impacts.filter(({ key }) => (key.x < 0.18 ? -1 : 1) === side);
    const current = hits.at(-1);
    if (!current) return;
    const { age, key, force } = current;
    const prev = hits.at(-2);
    const f = fade(age, 0, 90);
    const contact = (k: Key, p: number) => k.y + 0.177 - keyTravel * p;
    const prevY = prev ? contact(prev.key, prev.force) : 0;
    return {
      amount: windowed(age, 0, 90, 147, 318),
      x: prev ? prev.key.x + (key.x - prev.key.x) * f : key.x,
      z: prev ? prev.key.z + (key.z - prev.key.z) * f : key.z,
      y: prev ? prevY + (contact(key, force) - prevY) * f : contact(key, force),
      back: prev ? windowed(prev.age, 0, 90, 147, 318) * (1 - f) : 0,
      bounce: 0.22 * windowed(age, 0, 42, 43, 90) + 0.12 * windowed(age, 151, 200, 201, 320),
    };
  }
  return { pressures, tags, left: target(-1), right: target(1) };
}

export function dynamics(input: StudioInput) {
  const { time, pose = 'idle', elapsed = 0, sleep, pet } = input;
  const clock = time * 0.001;
  const grab = pose === 'lift' ? elapsed : pose === 'land' ? (input.liftDuration ?? 0) : 0;
  const drop = pose === 'land' ? elapsed : 0;
  const up = fade(grab, 0, 295) * (1 - fade(drop, 0, 202));
  const loose = fade(grab, 55, 397) * (1 - fade(drop, 30, 249));
  const squash = fade(grab, 0, 200) * windowed(drop, 112, 216, 234, 470);
  const tap = pose === 'pounce' ? elapsed : -1;
  const reach = windowed(tap, 48, 340, 380, 708);
  const curl = pose === 'groom' ? windowed(elapsed, 100, 510, 2230, 2750) : 0;
  const wave = pose === 'offer' ? windowed(elapsed, 0, 415, 1080, 1580) : 0;
  const stretch = pose === 'stretch' ? windowed(elapsed, 0, 400, 827, 1330) : 0;
  const step = pose === 'walk' ? windowed(elapsed, 0, 240, 3330, 3900) : 0;
  const retreat = pose === 'sulk' ? windowed(elapsed, 0, 175, 715, 1060) : 0;
  const neutral =
    (1 - up) * (1 - sleep) * (1 - pet) * (1 - stretch) * (1 - curl) * (1 - wave) * (1 - step);
  const mouse = input.mouse * neutral * (input.playing ? 0 : 1);
  const mouseX = input.gazeX * 0.156,
    mouseZ = input.gazeY * 0.135;
  const breath = Math.sin(clock * 3.1) * 0.026;
  const sway = loose * ((input.sway ?? 0) * 0.056 + 0.072 * Math.sin(clock * 5.2));
  const torsoX = -0.515 * mouse - 0.23 * reach + 0.17 * step * Math.sin(elapsed * 0.006) + sway;
  const lift = 0.46 * up + 0.31 * loose;
  const chin =
    3.325 +
    breath +
    0.216 * up -
    0.3 * squash -
    1.68 * sleep -
    0.15 * pet -
    0.36 * stretch -
    0.085 * curl;
  const skullX = 1.8 * torsoX + 0.09 * input.gazeX + 0.075 * Math.sin(clock * 2.7) * pet;
  const gazeX = input.gazeX * (1 - sleep) * (1 - pet);
  const gazeY = input.gazeY * (1 - sleep) * (1 - pet);
  const blink = windowed(time % 3983, 1975, 2047, 2086, 2188);
  const shut = Math.max(blink, fade(pet, 0, 0.75), fade(sleep, 0.05, 0.66), 0.52 * retreat);
  return {
    up,
    loose,
    squash,
    reach,
    curl,
    wave,
    step,
    retreat,
    stretch,
    mouse,
    mouseX,
    mouseZ,
    breath,
    sway,
    torsoX,
    lift,
    chin,
    skullX,
    gazeX,
    gazeY,
    shut,
    clock,
  };
}
