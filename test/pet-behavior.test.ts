import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CatBehavior, frameRate } from '../src/pet/behavior.ts';

test('idle cat grooms, falls asleep, wakes and stretches before returning to rest', () => {
  const cat = new CatBehavior(0);
  for (const t of [12500, 15300, 33300, 36100, 60100, 62900, 83900]) cat.advance(t);
  assert.equal(cat.pose, 'sleep');
  cat.cue('pet', 90000);
  assert.equal(cat.pose, 'wake');
  cat.advance(91200);
  assert.equal(cat.pose, 'stretch');
  cat.advance(92550);
  assert.equal(cat.pose, 'idle');
});
test('a burst of strokes leaves a single short reaction; no queue', () => {
  const cat = new CatBehavior(0);
  cat.cue('pet', 120);
  assert.equal(cat.pose, 'rub');
  for (let i = 0; i < 30; i++) cat.cue('pet', 200 + i * 10);
  assert.equal(cat.pose, 'sulk');
  cat.advance(1600);
  assert.equal(cat.pose, 'idle');
  cat.cue('pet', 3000);
  assert.equal(cat.pose, 'rub');
});
test('drag interrupts the toy, owns the gesture, no stroke at release', () => {
  const cat = new CatBehavior(0);
  cat.cue('play', 1);
  cat.pounce(50);
  assert.equal(cat.pose, 'pounce');
  cat.cue('lift', 300);
  cat.cue('pet', 400);
  assert.equal(cat.pose, 'lift');
  assert.equal(cat.playing, false);
  cat.cue('land', 700);
  cat.advance(1250);
  assert.equal(cat.pose, 'idle');
  cat.cue('lift', 1300);
  cat.cue('cancelGesture', 1400);
  assert.equal(cat.pose, 'idle');
});
test('focus interrupts play, forbids wandering and permits a short glance', () => {
  const cat = new CatBehavior(0);
  cat.cue('play', 1);
  cat.configure(true, true, 1000);
  cat.cue('play', 1300);
  assert.equal(cat.playing, false);
  cat.cue('pet', 3000);
  assert.equal(cat.pose, 'peek');
  cat.advance(4350);
  assert.equal(cat.pose, 'focus');
  cat.advance(100000);
  assert.equal(cat.pose, 'focus');
  cat.configure(false, true, 100100);
  cat.cue('alarm', 100100);
  assert.equal(cat.pose, 'offer');
  cat.advance(101700);
  assert.equal(cat.pose, 'idle');
});
test('ball times out only after inactivity and can also be put away', () => {
  const cat = new CatBehavior(0);
  cat.cue('play', 20);
  cat.pounce(9000);
  cat.advance(18999);
  assert.equal(cat.playing, true);
  cat.advance(19000);
  assert.equal(cat.playing, false);
  cat.cue('play', 20000);
  cat.closeToy(20001);
  cat.pounce(20002);
  assert.equal(cat.pose, 'idle');
});
test('optional short walk can be interrupted and fps budgets are state-specific', () => {
  const cat = new CatBehavior(0);
  cat.configure(false, true, 0);
  for (const t of [12500, 15300, 33300]) cat.advance(t);
  assert.equal(cat.pose, 'walk');
  cat.configure(false, false, 33400);
  assert.equal(cat.pose, 'idle');
  assert.deepEqual(
    [
      frameRate('sleep', false),
      frameRate('idle', false),
      frameRate('rub', false),
      frameRate('idle', true),
    ],
    [6, 10, 16, 30],
  );
});
