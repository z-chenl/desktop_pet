<script setup lang="ts">
import { computed, shallowRef, onUnmounted, nextTick } from 'vue';
import Cat from './Cat.vue';
import { CatBehavior, frameRate } from './behavior.ts';
import { silhouette } from './mask.ts';
import { leftMs } from './tasks.ts';
import type { SurfaceState, Point, Cue } from './contracts.ts';

const pet = window.pet;
const state = shallowRef<SurfaceState>();
const brain = new CatBehavior(performance.now());
const frame = shallowRef({
  time: 0,
  elapsed: 0,
  pose: brain.pose,
  playing: false,
  line: '',
  heart: false,
});
let next: number | undefined;
let held: number | undefined;
let cursor: Point | undefined;
let hit: boolean | undefined;
let message = '';
let expires = 0;
const catStyle = computed(() => {
  const f = frame.value;
  // The short out-and-back stroll stays inside the current work area.
  const walk = f.pose === 'walk' ? Math.sin((f.elapsed / 3900) * Math.PI * 2) * 5 : 0;
  return { transform: 'translateX(' + walk + '%)' };
});
const toyStyle = computed(() => {
  const f = frame.value;
  const t = f.time / 650;
  const bounce =
    f.pose === 'pounce' ? Math.sin(Math.min(1, Math.max(0, f.elapsed - 310) / 620) * Math.PI) : 0;
  return {
    transform:
      'translate(' +
      (6 * Math.sin(t) - 4 * bounce) +
      'px,' +
      (-2 * Math.abs(Math.cos(t)) - 25 * bounce) +
      'px) rotate(' +
      (20 * Math.sin(t) - 130 * bounce) +
      'deg)',
  };
});
function hitTest() {
  if (state.value?.nativeShape || !cursor || held !== undefined) return;
  const el = document.elementFromPoint(cursor.x, cursor.y);
  const over = !!el?.closest('.cat,button');
  if (over !== hit) {
    hit = over;
    pet.intent(over ? 'hit' : 'miss');
  }
}
function draw() {
  window.clearTimeout(next);
  const s = state.value;
  if (!s || s.settings.hidden || s.locked) return;
  const now = performance.now();
  brain.advance(now);
  frame.value = {
    time: now,
    elapsed: now - brain.since,
    pose: brain.pose,
    playing: brain.playing,
    line: now < expires ? message : '',
    heart: brain.pose === 'rub' && now - brain.since < 950,
  };
  void nextTick(() => {
    if (s.nativeShape) pet.shape(silhouette());
    else hitTest();
  });
  next = window.setTimeout(draw, 1000 / frameRate(brain.pose, brain.playing));
}
function react(cue: Cue) {
  const now = performance.now();
  brain.cue(cue, now);
  const t = state.value?.timer;
  message = '';
  if (cue === 'alarm' && t?.phase === 'due') {
    message =
      t.kind === 'focus'
        ? '专注完成，伸个懒腰吧'
        : t.kind === 'break'
          ? '休息好啦'
          : '到点啦，看看纸条？';
    if (t.kind === 'remind' && !t.linked) message = '到点啦，喵！';
    expires = now + 6500;
  } else if (cue === 'pet' && t) {
    const left = Math.ceil(leftMs(t, Date.now()) / 1000);
    const name =
      t.phase === 'paused'
        ? '已暂停'
        : t.kind === 'focus'
          ? '专注'
          : t.kind === 'break'
            ? '休息'
            : '提醒';
    message =
      t.phase === 'due'
        ? '时间到了，点纸条查看'
        : name + ' ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
    expires = now + 2300;
  }
  draw();
}
const dispose = pet.subscribe((event) => {
  if (event.type === 'surface') {
    const s = event.state;
    const t = s.timer;
    if (
      s.settings.quiet ||
      s.settings.hidden ||
      s.locked ||
      s.settings.through ||
      t?.id !== state.value?.timer?.id ||
      t?.phase !== state.value?.timer?.phase
    )
      message = '';
    state.value = s;
    brain.configure(
      t?.kind === 'focus' && t.phase === 'running',
      s.settings.roam,
      performance.now(),
    );
    if (s.settings.hidden || s.settings.through || s.locked) {
      held = undefined;
      cursor = undefined;
      hit = false;
      brain.closeToy(performance.now());
      brain.cue('cancelGesture', performance.now());
    }
    draw();
  } else if (event.type === 'cue') {
    if (event.cue === 'cancelGesture') held = undefined;
    react(event.cue);
  } else if (event.type === 'point') {
    // Always resynchronize after a native resize or a tray action.
    hit = undefined;
    cursor = event.point;
    hitTest();
  }
});
function down(event: PointerEvent) {
  if (event.button !== 0 || held !== undefined) return;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  held = event.pointerId;
  pet.intent('down', { x: event.screenX, y: event.screenY });
}
function end(event: PointerEvent, cancel = false) {
  if (held !== event.pointerId) return;
  held = undefined;
  pet.intent(cancel ? 'cancel' : 'up', { x: event.screenX, y: event.screenY });
}
function mouse(event: MouseEvent) {
  cursor = { x: event.clientX, y: event.clientY };
  hitTest();
}
function toss() {
  brain.pounce(performance.now());
  draw();
}
function putAway() {
  brain.closeToy(performance.now());
  draw();
}
onUnmounted(() => {
  window.clearTimeout(next);
  dispose();
});
</script>

<template>
  <div v-if="state" class="den" @mousemove="mouse" @contextmenu.prevent="pet.intent('menu')">
    <div v-if="frame.line" class="speech">{{ frame.line }}</div>
    <div
      class="cat"
      :data-pose="frame.pose"
      :style="catStyle"
      @pointerdown="down"
      @pointerup="end($event)"
      @lostpointercapture="end($event, true)"
      @pointercancel="end($event, true)"
      @dragstart.prevent
    >
      <Cat :pose="frame.pose" :time="frame.time" :elapsed="frame.elapsed" />
    </div>
    <svg
      v-if="frame.heart"
      class="heart"
      :style="{
        bottom: 66 + frame.elapsed / 60 + '%',
        opacity: Math.min(1, (950 - frame.elapsed) / 350),
      }"
      viewBox="0 0 24 24"
    >
      <path
        d="M12 21Q-3 10 4 5Q8 2 12 7Q16 2 20 5Q27 10 12 21"
        fill="#f78068"
        stroke="#8e4936"
        stroke-width="1.5"
      />
    </svg>
    <button
      v-if="state.hasNote || state.timer"
      type="button"
      class="paper"
      :class="{ due: state.timer?.phase === 'due' }"
      :aria-label="state.timer ? '查看计时' : '查看便签'"
      @click="pet.intent(state.timer ? 'timer' : 'note')"
    >
      <svg viewBox="0 0 50 36">
        <path
          d="M3 3H47V25L38 34H3Z"
          fill="#ffeca4"
          stroke="#784628"
          stroke-width="2.6"
          stroke-linejoin="round"
        />
        <path
          d="M38 33V25H46M12 14H35M12 21H28"
          stroke="#b58143"
          fill="none"
          stroke-width="2.4"
          stroke-linecap="round"
        />
      </svg>
      <b v-if="state.timer?.phase === 'due'">!</b>
    </button>
    <template v-if="frame.playing">
      <button aria-label="扑毛线球" type="button" class="ball" :style="toyStyle" @click="toss">
        <svg viewBox="0 0 50 50">
          <circle cx="25" cy="25" r="22" fill="#72bcae" stroke="#274c47" stroke-width="3" />
          <g fill="none" stroke-linecap="round" stroke-width="2.7">
            <path
              d="M8 13Q23 24 27 46M14 7Q32 20 33 44M21 4Q38 15 40 38M3 25L13 19M6 33L19 25M11 40L23 31M30 9L35 6M36 15L41 11M41 22L46 17"
              stroke="#346b66"
            />
            <path d="M12 10Q24 20 26 30M8 27L14 24" stroke="#d6f1cc" />
          </g>
        </svg>
      </button>
      <button type="button" aria-label="收起玩具" class="stow" @click="putAway">收起</button>
    </template>
  </div>
</template>
<style scoped>
.den {
  position: fixed;
  inset: 0;
  user-select: none;
  font-family: system-ui, 'Microsoft YaHei', sans-serif;
  overflow: hidden;
  pointer-events: none;
}
.cat {
  position: absolute;
  width: 91%;
  height: 76%;
  left: 4.5%;
  bottom: 2%;
  cursor: grab;
  touch-action: none;
}
.cat:active {
  cursor: grabbing;
}
.cat :deep(svg *) {
  pointer-events: visiblePainted;
}
button {
  position: absolute;
  border: none;
  padding: 0;
  background: none;
  cursor: pointer;
  color: #5b3923;
  pointer-events: auto;
}
button svg {
  display: block;
  width: 100%;
}
.paper {
  width: 19%;
  left: 36%;
  bottom: 3%;
  transform: rotate(-8deg);
}
.paper:hover,
.paper.due {
  transform: rotate(-3deg) translateY(-8%);
}
.paper b {
  position: absolute;
  right: -5px;
  top: -6px;
  background: #c64724;
  color: white;
  font: 700 13px/18px system-ui;
  border-radius: 100%;
  width: 18px;
  box-shadow: 0 0 0 1px white;
}
.heart {
  position: absolute;
  left: 7%;
  width: 10%;
}
.speech,
.stow {
  position: absolute;
  top: 2%;
  font-size: clamp(12px, 6vw, 16px);
  line-height: 1.5;
  padding: 4px 9px;
  border-radius: 13px;
  box-shadow: 0 2px 4px #55331330;
  border: 1px solid #d9bc96;
  background: #fff9e9;
  color: #55341c;
  font-weight: 600;
  white-space: nowrap;
}
.speech {
  left: 50%;
  transform: translateX(-50%);
}
.ball {
  width: 20%;
  left: 6%;
  bottom: 4%;
}
.stow {
  right: 5%;
  font-size: 12px;
}
</style>
