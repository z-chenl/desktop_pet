<script setup lang="ts">
import { computed, shallowRef, onUnmounted, nextTick } from 'vue';
import Cat from './Cat.vue';
import { CatBehavior, frameRate } from './behavior.ts';
import { FrameClock } from './frame-clock.ts';
import { catHit, silhouette } from './mask.ts';
import { DragSway, stageSize, toyAt } from './motion.ts';
import { leftMs } from './tasks.ts';
import type { SurfaceState, Point, Cue } from './contracts.ts';

const pet = window.pet;
const state = shallowRef<SurfaceState>();
const brain = new CatBehavior(performance.now());
const sway = new DragSway();
const frame = shallowRef({
  sway: 0,
  time: 0,
  elapsed: 0,
  liftDuration: 0,
  pose: brain.pose,
  playing: false,
  line: '',
  heart: false,
});
const clock = new FrameClock(window, draw);
let revision = 0;
let held: number | undefined;
let cursor: Point | undefined;
let hit: boolean | undefined;
let message = '';
let expires = 0;
// Artwork, contact and the button all use the same 160 × 160 stage clock.
const toy = computed(() => toyAt(frame.value.pose === 'pounce' ? frame.value.elapsed : 0));
const toyStyle = computed(() => {
  const { x, y, radius } = toy.value;
  const percent = (value: number) => (100 * value) / stageSize + '%';
  return {
    left: percent(x - radius),
    top: percent(y - radius),
    width: percent(2 * radius),
  };
});
function interactive(x: number, y: number) {
  return !!document.elementFromPoint(x, y)?.closest('button') || catHit(x, y);
}
function blocked(s: SurfaceState | undefined) {
  return !s || s.settings.hidden || s.settings.through || s.locked;
}
function hitTest() {
  if (blocked(state.value) || state.value?.nativeShape || !cursor || held !== undefined) return;
  const over = interactive(cursor.x, cursor.y);
  if (over !== hit) {
    hit = over;
    pet.intent(over ? 'hit' : 'miss');
  }
}
function draw() {
  const stamp = ++revision;
  const s = state.value;
  if (!s || s.settings.hidden || s.locked || document.hidden) return clock.stop();
  const now = performance.now();
  brain.advance(now);
  frame.value = {
    sway: sway.sample(brain.pose, now, brain.lift ? window.screenX : 0),
    time: now,
    elapsed: now - brain.since,
    liftDuration: brain.liftDuration,
    pose: brain.pose,
    playing: brain.playing,
    line: now < expires && brain.pose !== 'land' ? message : '',
    heart: brain.pose === 'rub' && now - brain.since < 950,
  };
  void nextTick(() => {
    // Multiple cues can arrive before Vue paints. Publish only the final mask.
    if (stamp !== revision) return;
    if (s.nativeShape) pet.shape(silhouette());
    else hitTest();
  });
  clock.schedule(frameRate(brain.pose, brain.playing), now);
}
function react(cue: Cue) {
  if (blocked(state.value)) return;
  const now = performance.now();
  brain.cue(cue, now);
  // An aborted pointer gesture or a tap during touchdown must not erase an alarm.
  if (cue === 'cancelGesture' || (brain.pendingOffer && cue !== 'alarm')) return draw();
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
    const now = performance.now();
    const reset = blocked(s) || blocked(state.value);
    if (
      s.settings.quiet ||
      reset ||
      t?.id !== state.value?.timer?.id ||
      t?.phase !== state.value?.timer?.phase
    ) {
      message = '';
      brain.dismissPendingOffer();
    }
    state.value = s;
    brain.configure(t?.kind === 'focus' && t.phase === 'running', s.settings.roam, now);
    if (reset) {
      held = undefined;
      cursor = undefined;
      hit = false;
      brain.resetInteraction(now);
      sway.sample(brain.pose, now, 0);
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
  if (event.button !== 0 || held !== undefined || !catHit(event.clientX, event.clientY)) return;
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
function menu(event: MouseEvent) {
  if (interactive(event.clientX, event.clientY)) pet.intent('menu');
}
function toss() {
  const since = brain.since;
  brain.pounce(performance.now());
  // Taps that only extend toy availability leave the current swing scheduled.
  if (
    brain.since !== since ||
    brain.pose !== frame.value.pose ||
    brain.playing !== frame.value.playing
  )
    draw();
}
function putAway() {
  brain.closeToy(performance.now());
  draw();
}
document.addEventListener('visibilitychange', draw);
onUnmounted(() => {
  document.removeEventListener('visibilitychange', draw);
  revision++;
  clock.stop();
  dispose();
});
</script>

<template>
  <div v-if="state" class="den" @mousemove="mouse" @contextmenu.prevent="menu">
    <div v-if="frame.line" class="speech">{{ frame.line }}</div>
    <div
      class="cat"
      :data-pose="frame.pose"
      @pointerdown="down"
      @pointerup="end($event)"
      @lostpointercapture="end($event, true)"
      @pointercancel="end($event, true)"
      @dragstart.prevent
    >
      <Cat :frame="frame" />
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
        <svg viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true">
          <circle cx="12" cy="12" r="12" fill="#204744" />
          <circle cx="12" cy="12" r="10.5" fill="#56c5a8" />
          <g :transform="'rotate(' + toy.angle + ' 12 12)'">
            <path d="M2 11H6V9H9V7H13V5H16V3H18V6H16V8H12V10H8V12H5V14H2Z" fill="#2a8a81" />
            <path
              d="M3 16H6V14H10V12H13V10H17V8H21V10H18V12H14V14H11V16H7V18H4Z M13 15H15V17H17V20H15V18H13Z M17 13H19V15H21V17H19V16H17Z M8 6H6V4H9V5H11V7H8Z"
              fill="#297675"
            />
            <path
              d="M5 12H8V10H12V8H16V7H18V9H15V10H13V12H9V13H5Z M9 17H11V19H13V21H11V20H9Z"
              fill="#88e4c3"
            />
          </g>
          <path
            d="M2 14L5 17L9 19H16L20 16L22 12L21 17L17 21L12 23L7 21L3 18Z"
            fill="#154841"
            opacity=".42"
          />
          <path d="M5 7H7V5H10V7H8V8H5Z M4 9H6V11H4Z" fill="#d9ffde" />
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
  inset: 0;
  pointer-events: auto;
  cursor: grab;
  touch-action: none;
}
.cat:active {
  cursor: grabbing;
}
.cat :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
  image-rendering: pixelated;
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
  right: 5%;
  top: 31%;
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
.den:has(.stow) .speech {
  left: 2%;
  padding-inline: 4px;
  font-size: clamp(11px, 5.5vw, 16px);
  transform: none;
}
.ball {
  aspect-ratio: 1;
  clip-path: circle(50%);
  touch-action: manipulation;
}
.stow {
  right: 5%;
  font-size: 12px;
}
</style>
