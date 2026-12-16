import { pulse, ramp } from '../animation/curves.ts';

// Different clocks keep a quiet cat from moving ears, eyes and tail on every
// breath. Use time curves instead of random changes per frame for replays.
export function breathing(time: number) {
  const phase = time * 0.00255 + 0.32 * Math.sin(time * 0.00091);
  return Math.sin(phase) + 0.14 * Math.sin(2 * phase);
}

export function lids(time: number) {
  const t = time % 19400;
  return Math.max(
    pulse(t, 2450, 2520, 2550, 2690),
    0.5 * pulse(t, 5800, 5950, 5990, 6250),
    pulse(t, 6440, 6560, 6670, 6990),
    pulse(t, 11950, 12020, 12040, 12180),
    0.75 * pulse(t, 15180, 15310, 15320, 15560),
  );
}

// Direct flicks travel from the root towards the tip. The long flat parts
// are intentional; the tip can move again without a full-body sway.
export function flick(time: number) {
  const t = time % 13700;
  return (
    pulse(t, 830, 1230, 1310, 1930) -
    0.33 * pulse(t, 1600, 1960, 2020, 2690) +
    0.58 * pulse(t, 4910, 5180, 5220, 5770) +
    0.38 * pulse(t, 5650, 5880, 5900, 6480) -
    0.67 * pulse(t, 9560, 10060, 10200, 11190)
  );
}

export function listen(time: number, side: number) {
  const t = (time + (side > 0 ? 5100 : 0)) % 16300;
  return (
    pulse(t, 1710, 1800, 1840, 2080) +
    0.42 * pulse(t, 2090, 2170, 2180, 2350) +
    0.68 * pulse(t, 9710, 9900, 10100, 10460)
  );
}

// Lateral sequence viewed from the front: hind, then fore on the same
// side, half a stride later on the other side. Only a lifted paw travels.
export function footfall(elapsed: number, side: number, front: boolean) {
  const phase = (elapsed / 710 + (side > 0 ? 0.5 : 0) + (front ? 0.76 : 0)) % 1;
  const u = Math.min(1, phase / (front ? 0.37 : 0.41));
  const height = Math.sin(u * Math.PI) ** 2;
  return {
    x: side * 3.2 * height,
    y: -(front ? 11 : 7) * height,
  };
}

// Rise, draw the damp wrist in at the muzzle, wipe up past the cheek,
// then sweep down and out. The head bows into the paw between wipes.
export function wash(ms: number) {
  const lick = pulse(ms, 460, 620, 690, 890) + pulse(ms, 1340, 1450, 1510, 1660);
  const high = pulse(ms, 750, 1000, 1060, 1440) + pulse(ms, 1580, 1760, 1820, 2240);
  const out = pulse(ms, 995, 1220, 1250, 1480) + pulse(ms, 1750, 1990, 2020, 2330);
  return { lick, high, out };
}

// Load both legs before the strike. Hold the target through the ball's
// release and lift the wrist back up along a different arc.
export function hunt(ms: number) {
  return {
    load: pulse(ms, 0, 120, 143, 262),
    strike: pulse(ms, 125, 331, 395, 808),
    fold: pulse(ms, 404, 548, 585, 825),
    settle: pulse(ms, 387, 492, 540, 880),
  };
}

export function nuzzle(ms: number) {
  return ramp(ms, 0, 380) - 1.56 * ramp(ms, 415, 910) + 0.56 * ramp(ms, 910, 1200);
}
