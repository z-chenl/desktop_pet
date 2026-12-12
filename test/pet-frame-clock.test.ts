import assert from 'node:assert/strict';
import test from 'node:test';
import { FrameClock } from '../src/pet/frame-clock.ts';

function display() {
  let now = 0;
  let serial = 0;
  const refreshes = new Map<number, FrameRequestCallback>();
  const timers = new Map<number, number>();
  const samples: number[] = [];
  const clock = new FrameClock(
    {
      requestAnimationFrame(callback) {
        refreshes.set(serial, callback);
        return serial++;
      },
      cancelAnimationFrame(id) {
        refreshes.delete(id);
      },
      setTimeout(_callback, delay = 0) {
        timers.set(serial, delay);
        return serial++;
      },
      clearTimeout(id) {
        if (id !== undefined) timers.delete(id);
      },
    },
    () => {
      samples.push(now);
      clock.schedule(60, now);
    },
  );

  function refresh(ms: number) {
    now = Math.round(ms * 10) / 10;
    const pending = [...refreshes.values()];
    refreshes.clear();
    for (const fire of pending) fire(now);
  }
  return { clock, timers, refreshes, samples, refresh };
}

test('动作随显示刷新，60/120/144 Hz 每秒最多绘制 60 次，慢屏不补帧', () => {
  for (const hz of [30, 60, 120, 144]) {
    const { clock, refresh, samples } = display();
    clock.schedule(60, 0);
    for (let i = 1; i <= hz * 5; ++i) refresh((1000 * i) / hz);
    assert.equal(samples.length, Math.min(60, hz) * 5, String(hz));
  }
});

test('卡顿后只采样当前姿势，同一时刻的多个输入共用一次刷新', () => {
  const { clock, refresh, refreshes, samples } = display();
  for (let i = 0; i < 12; i++) clock.schedule(60, i);
  assert.equal(refreshes.size, 1);
  refresh(16.7);
  refresh(500);
  refresh(508.3);
  refresh(516.7);
  assert.deepEqual(samples, [16.7, 500, 516.7]);
});

test('静止状态只挂低频计时器，切换和停绘取消旧任务，包括编号 0', () => {
  const { clock, refreshes, timers, refresh, samples } = display();
  clock.schedule(10, 0);
  assert.deepEqual([...timers.values()], [100]);
  clock.schedule(60, 20);
  assert.equal(timers.size, 0);
  assert.equal(refreshes.size, 1);
  clock.schedule(6, 40);
  assert.equal(refreshes.size, 0);
  assert.deepEqual([...timers.values()], [1000 / 6]);
  clock.stop();
  assert.equal(timers.size, 0);
  clock.schedule(60, 50);
  clock.stop();
  refresh(80);
  assert.deepEqual(samples, []);
});
