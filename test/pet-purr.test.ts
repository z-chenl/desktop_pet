import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { Purr } from '../src/pet/studio/purr.ts';

test('预备音频时保持挂起，主动摸头才创建音源，淡出停声，清理或卸载后关闭', async (t) => {
  const voices: Audio[] = [];
  let blocked = false;
  let sources = 0;
  class Audio {
    state = 'running';
    currentTime = 0;
    ramps: number[] = [];
    constructor() {
      voices.push(this);
    }
    createBuffer(_channels: number, length: number) {
      return { getChannelData: () => new Float32Array(length) };
    }
    createBufferSource() {
      sources++;
      return this;
    }
    createGain() {
      return this;
    }
    gain = {
      value: 0,
      cancelScheduledValues() {},
      setValueAtTime() {},
      linearRampToValueAtTime: (v: number) => this.ramps.push(v),
    };
    connect() {
      return this;
    }
    disconnect() {}
    start() {}
    stop() {}
    async suspend() {
      this.state = 'suspended';
    }
    async resume() {
      this.state = 'running';
      if (blocked) throw new Error('No playback');
    }
    async close() {
      this.state = 'closed';
    }
  }
  const original = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'AudioContext', original);
    else Reflect.deleteProperty(globalThis, 'AudioContext');
  });
  Object.defineProperty(globalThis, 'AudioContext', { configurable: true, value: Audio });
  const p = new Purr();
  p.set(false);
  assert.equal(voices.length, 0);
  p.set(true);
  p.set(true);
  p.set(false);
  p.set(true);
  await wait(210);
  assert.equal(voices.length, 1);
  assert.equal(voices[0]!.state, 'running');
  assert.deepEqual(voices[0]!.ramps, [1, 0, 1]);
  p.set(false);
  await wait(210);
  assert.equal(voices[0]!.state, 'closed');
  blocked = true;
  p.set(true);
  await wait(0);
  assert.equal(voices[1]!.state, 'closed');
  p.set(false);
  blocked = false;
  p.set(true);
  p.dispose();
  p.set(true);
  assert.equal(voices.length, 3);
  assert.equal(voices[2]!.state, 'closed');

  const warm = new Purr();
  warm.prepare();
  warm.prepare();
  assert.equal(voices.length, 4);
  const graph = voices[3]!;
  assert.equal(graph.state, 'suspended');
  assert.equal(sources, 3);
  warm.set(true);
  assert.equal(graph.state, 'running');
  assert.equal(sources, 4);
  warm.set(false);
  await wait(210);
  assert.equal(graph.state, 'suspended');
  warm.set(true);
  assert.equal(voices.length, 4);
  assert.equal(sources, 5);
  warm.clear();
  assert.equal(graph.state, 'closed');
  warm.prepare();
  warm.dispose();
  warm.prepare();
  assert.equal(voices.length, 5);
  assert.equal(voices[4]!.state, 'closed');
});
