import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CatBehavior, frameRate } from '../src/pet/behavior.ts';

test('idle cat grooms, falls asleep, wakes and stretches before returning to rest', () => {
  const cat = new CatBehavior(0);
  for (const t of [12500, 17400, 35400, 40300, 64300, 69200, 90200]) cat.advance(t);
  assert.equal(cat.pose, 'sleep');
  cat.cue('pet', 91000);
  assert.equal(cat.pose, 'wake');
  cat.advance(92200);
  assert.equal(cat.pose, 'stretch');
  cat.advance(93550);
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
  for (const t of [12500, 17400, 35400]) cat.advance(t);
  assert.equal(cat.pose, 'walk');
  cat.configure(false, false, 33400);
  assert.equal(cat.pose, 'idle');
  assert.deepEqual(
    [
      frameRate('sleep', false),
      frameRate('idle', false),
      frameRate('rub', false),
      frameRate('idle', true),
      frameRate('walk', false),
      frameRate('pounce', true),
      frameRate('lift', false),
      frameRate('land', false),
    ],
    [10, 10, 60, 30, 30, 60, 60, 60],
  );
});

test('连点毛球延长可玩时间，但不会倒退挥爪时钟或者排队', () => {
  const cat = new CatBehavior(0);
  cat.cue('play', 10);
  cat.pounce(100);
  for (const now of [110, 270, 390, 620, 1049]) {
    cat.pounce(now);
    assert.equal(cat.since, 100);
  }
  cat.advance(1050);
  assert.equal(cat.pose, 'idle');
  cat.advance(11048);
  assert.equal(cat.playing, true);
  cat.pounce(11049);
  assert.equal(cat.pose, 'idle');
  assert.equal(cat.playing, false);
});

test('挥爪和落地中的摸摸合并成一次，在当前动作结束后回应', () => {
  const cat = new CatBehavior(0);
  cat.cue('play', 10);
  cat.pounce(100);
  for (const now of [180, 450, 630, 820]) cat.cue('pet', now);
  cat.cue('cancelGesture', 860);
  cat.advance(1049);
  assert.equal(cat.pose, 'pounce');
  assert.equal(cat.since, 100);
  cat.advance(1050);
  assert.equal(cat.pose, 'rub');
  assert.equal(cat.playing, true);
  cat.advance(2300);
  assert.equal(cat.pose, 'idle');

  cat.cue('lift', 2400);
  cat.cue('land', 2600);
  cat.cue('pet', 2800);
  cat.advance(3149);
  assert.equal(cat.pose, 'land');
  assert.equal(cat.liftDuration, 200);
  cat.advance(3150);
  assert.equal(cat.pose, 'rub');
});

test('主动收起、重新拖起、提醒和隐藏都会撤销尚未回应的摸摸', () => {
  for (const action of ['stow', 'lift', 'alarm', 'reset'] as const) {
    const cat = new CatBehavior(0);
    cat.cue('play', 10);
    cat.pounce(100);
    cat.cue('pet', 400);
    if (action === 'stow') cat.closeToy(550);
    else if (action === 'reset') cat.resetInteraction(550);
    else cat.cue(action, 550);
    assert.equal(cat.playing, false);
    cat.advance(1100);
    assert.equal(cat.pose, action === 'alarm' ? 'offer' : action === 'lift' ? 'lift' : 'idle');
  }
  const cat = new CatBehavior(0);
  cat.cue('pet', 10);
  cat.cue('pet', 100);
  cat.resetInteraction(200);
  cat.cue('pet', 310);
  assert.equal(cat.pose, 'rub');
  cat.cue('lift', 400);
  cat.resetInteraction(510);
  cat.cue('land', 520);
  assert.equal(cat.pose, 'idle');
});

test('快速提放保留真实悬空时长，打断挥爪和连摸计数', () => {
  const cat = new CatBehavior(0);
  cat.cue('pet', 50);
  cat.cue('pet', 100);
  cat.cue('play', 150);
  cat.pounce(200);
  cat.cue('lift', 360);
  cat.cue('lift', 370);
  cat.cue('land', 383);
  cat.cue('land', 400);
  assert.equal(cat.pose, 'land');
  assert.equal(cat.since, 383);
  assert.equal(cat.liftDuration, 23);
  assert.equal(cat.playing, false);
  cat.advance(933);
  assert.equal(cat.liftDuration, 0);
  cat.cue('pet', 1000);
  assert.equal(cat.pose, 'rub');
  cat.cue('lift', 1100);
  cat.cue('land', 1100);
  assert.equal(cat.liftDuration, 0);
});

test('放下时的提醒先让四爪落地，之后仅展示一次', () => {
  const cat = new CatBehavior(0);
  cat.cue('lift', 100);
  cat.cue('land', 710);
  cat.cue('alarm', 710);
  cat.cue('alarm', 721);
  cat.cue('pet', 733);
  cat.cue('play', 742);
  cat.cue('cancelGesture', 775);
  assert.equal(cat.pendingOffer, true);
  cat.configure(true, false, 900);
  cat.advance(1259);
  assert.equal(cat.pose, 'land');
  assert.equal(cat.liftDuration, 610);
  cat.advance(1260);
  assert.equal(cat.pose, 'offer');
  cat.advance(2860);
  assert.equal(cat.pose, 'focus');
  cat.cue('lift', 3200);
  cat.cue('land', 4000);
  cat.cue('alarm', 4000);
  cat.dismissPendingOffer();
  cat.advance(4550);
  assert.equal(cat.pose, 'focus');
});
