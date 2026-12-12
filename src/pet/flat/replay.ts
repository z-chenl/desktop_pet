import { Director } from './motion.ts';
import { ramp } from '../animation/curves.ts';

// Rehearse the same gestures as the desktop. Coordinates are local, scripted,
// never a recording of a user's pointer or keystrokes.
const moves = [
  [0, 215, 25],
  [580, 223, 56],
  [900, 190, 56],
  [1170, 54, 90],
  [1540, 76, 40],
  [1950, 224, 62],
  [2500, 209, 36],
  [3000, 218, 117],
  [3220, 105, 137],
  [6560, 105, 137],
  [6810, 225, 210],
  [7100, 217, 44],
  [7450, 183, 22],
  [7980, 139, 65],
  [8410, 220, 123],
  [8860, 56, 73],
  [9300, 22, 77],
  [9630, 41, 120],
  [9850, 58, 113],
] as const;
export function replay() {
  const d = new Director();
  let start = false,
    click = false;
  return Array.from({ length: 591 }, (_, i) => {
    const time = (i * 1000) / 60;
    let x: number = moves[0][1],
      y: number = moves[0][2],
      prev = 0;
    for (const [t, u, v] of moves.slice(1)) {
      const w = ramp(time, prev, t);
      x += (u - x) * w;
      y += (v - y) * w;
      if (time < t) break;
      prev = t;
    }
    d.gaze(Math.tanh((x - 104) / 83), Math.tanh((y - 70) / 55), time);
    if (!start && time >= 3230) {
      d.demo(3230);
      start = true;
    }
    if (!click && time >= 7160) {
      d.click(time);
      click = true;
    }
    return {
      cursor: { x, y, alpha: ramp(time, 270, 480) * (1 - ramp(time, 9400, 9800)) },
      frame: d.sample({
        time,
        elapsed: time,
        pose: 'idle',
        playing: false,
        liftDuration: 0,
        sway: 0,
      }),
    };
  });
}
