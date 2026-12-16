<script setup lang="ts">
import { computed, ref, shallowRef, onUnmounted, nextTick } from 'vue';
import Cat from './Cat.vue';
import { Purr } from './studio/purr.ts';
import { lids, listen } from './flat/cadence.ts';
import { rubs } from './flat/gestures.ts';
import { Director } from './flat/motion.ts';
import { CatBehavior, frameRate } from './behavior.ts';
import { FrameClock } from './frame-clock.ts';
import { catHit, silhouette } from './mask.ts';
import { DragSway } from './motion.ts';
import { stageSize, toyAt } from './animation/curves.ts';
import { leftMs } from './tasks.ts';
import type { SurfaceState, Point, Cue } from './contracts.ts';

const cat = ref<InstanceType<typeof Cat>>();
const animation = new Director();
const purr = new Purr();
// The host replies to a completed click with 'pet'. Keep the original
// hit until that reply, without passing anatomy through the IPC protocol.
let localResponse = false;
function cancelPress() {
  localResponse = false;
  animation.cancelContact();
  purr.set(false);
}

const pet = window.pet;
const state = shallowRef<SurfaceState>();
const brain = new CatBehavior(performance.now());
const sway = new DragSway();
const frame = shallowRef({
  ...animation.sample({
    time: 0,
    sway: 0,
    elapsed: 0,
    liftDuration: 0,
    pose: brain.pose,
    playing: false,
  }),
  line: '',
});
const clock = new FrameClock(window, draw);
let revision = 0;
let emptyMasks = 0;
let held: number | undefined;
let mousePointer: number | undefined;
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
  if (!s || s.settings.hidden || s.locked || document.hidden) {
    cancelPress();
    purr.clear();
    animation.reset();
    return clock.stop();
  }
  const now = performance.now();
  if (held === undefined || brain.pose !== 'idle') brain.advance(now);
  frame.value = {
    ...animation.sample({
      sway: sway.sample(brain.pose, now, brain.lift ? window.screenX : 0),
      time: now,
      elapsed: now - brain.since,
      liftDuration: brain.liftDuration,
      pose: brain.pose,
      playing: brain.playing,
    }),
    line: now < expires && brain.pose !== 'land' ? message : '',
  };
  void nextTick(() => {
    // Multiple cues can arrive before Vue paints. Publish only the final mask.
    if (stamp !== revision) return;
    if (!s.nativeShape) return hitTest();
    // At fractional scale the initial viewport can still be resizing.
    // Retry once before falling back to per-point hit testing.
    const mask = silhouette();
    if (!mask.length && ++emptyMasks < 2) return;
    emptyMasks = 0;
    pet.shape(mask);
  });
  const pace = frameRate(brain.pose, brain.playing);
  const moving = animation.busy(now) || (brain.pose === 'sleep' && frame.value.elapsed < 2050);
  const detail = lids(now) || listen(now, -1) || listen(now, 1);
  const active = moving || (detail && brain.pose !== 'sleep') || brain.pose === 'groom';
  clock.schedule(active ? 60 : pace === 10 && brain.pose !== 'sleep' ? 16 : pace, now);
}
function react(cue: Cue) {
  if (blocked(state.value)) return;
  const now = performance.now();
  if (cue === 'cancelGesture' || cue === 'lift' || cue === 'land') cancelPress();
  if (cue === 'pet' && localResponse) localResponse = false;
  else brain.cue(cue, now);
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
    if (reset || s.mouseSyncActive !== state.value?.mouseSyncActive) {
      mousePointer = undefined;
      animation.clearMouse();
    }
    state.value = s;
    if (reset) {
      animation.reset();
      purr.set(false);
    }
    if (s.settings.quiet || blocked(s)) purr.clear();
    else if (!document.hidden) purr.prepare();
    brain.configure(t?.kind === 'focus' && t.phase === 'running', s.settings.roam, now);
    if (reset) {
      cancelPress();
      held = undefined;
      cursor = undefined;
      hit = false;
      brain.resetInteraction(now);
      sway.sample(brain.pose, now, 0);
    }
    draw();
  } else if (event.type === 'mouseButtons') {
    if (!state.value?.mouseSyncActive || blocked(state.value) || document.hidden) return;
    const now = performance.now();
    if (event.buttons && !brain.lift && held === undefined) {
      if (brain.pose === 'sleep') brain.cue('pet', now);
      else if (brain.pose !== 'wake') brain.activity(now);
    }
    animation.mouseButtons(event.buttons, now);
    draw();
  } else if (event.type === 'keyDemo') {
    if (blocked(state.value) || brain.lift || brain.pose === 'land') return;
    const now = performance.now();
    brain.closeToy(now);
    brain.activity(now);
    animation.demo(now);
    draw();
  } else if (event.type === 'cue') {
    if (event.cue === 'cancelGesture') held = undefined;
    react(event.cue);
  } else if (event.type === 'clearNoteStrikes') {
    animation.clearNoteStrikes(performance.now());
    draw();
  } else if (event.type === 'gaze' || event.type === 'tap' || event.type === 'noteStrike') {
    if (blocked(state.value) || brain.lift || document.hidden) return;
    const now = performance.now();
    const sleeping = brain.pose === 'sleep';
    const wake = !animation.busy(now) || sleeping;
    brain.activity(now, event.type === 'gaze' ? 'look' : 'input');
    if (event.type === 'gaze' && sleeping) return;
    if (event.type === 'gaze') animation.gaze(event.x, event.y, now);
    else if (!brain.playing)
      animation.strike(now, event.type === 'noteStrike' ? event.id : undefined);
    if (wake) draw();
  } else if (event.type === 'point') {
    // Always resynchronize after a native resize or a tray action.
    hit = undefined;
    cursor = event.point;
    hitTest();
  }
});
function down(event: PointerEvent) {
  if (
    blocked(state.value) ||
    held !== undefined ||
    mousePointer !== undefined ||
    (event.button !== 0 && event.button !== 2) ||
    !catHit(event.clientX, event.clientY)
  )
    return;
  const item = cat.value?.pick(event.clientX, event.clientY);
  const time = performance.now();
  if (item === 'mouse') {
    // With desktop sync on, the native source already sees this press.
    // Otherwise capture releases outside the small mouse, including chords.
    if (!state.value?.mouseSyncActive) {
      mousePointer = event.pointerId;
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      brain.activity(time);
      animation.mouseButtons(event.buttons & 3, time);
      draw();
    }
    return;
  }
  // The illustrated keyboard is scenery. Don't turn a click into a strike
  // or let it fall through to petting and dragging the cat.
  if (event.button !== 0 || !item || item === 'keyboard') return;
  const waking = brain.pose === 'sleep' || brain.pose === 'wake';
  localResponse = waking || !rubs(item);
  if (brain.pose === 'sleep') brain.cue('pet', time);
  if (!waking) {
    brain.activity(time);
    animation.touch(true, time, item);
    if (rubs(item) && !state.value?.settings.quiet) purr.set(true);
  }
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  held = event.pointerId;
  pet.intent('down', { x: event.screenX, y: event.screenY });
  draw();
}
function chord(event: PointerEvent) {
  // Pointer Events reports secondary presses and partial releases as moves.
  if (event.pointerId === mousePointer && event.button !== -1) {
    animation.mouseButtons(event.buttons & 3, performance.now());
    draw();
  }
}
function end(event: PointerEvent, cancel = false) {
  if (event.pointerId === mousePointer) {
    mousePointer = undefined;
    animation.mouseButtons(0, performance.now());
    draw();
    return;
  }
  if (held !== event.pointerId) return;
  held = undefined;
  if (cancel) cancelPress();
  else {
    animation.touch(false, performance.now());
    purr.set(false);
  }
  pet.intent(cancel ? 'cancel' : 'up', { x: event.screenX, y: event.screenY });
}
function mouse(event: MouseEvent) {
  cursor = { x: event.clientX, y: event.clientY };
  hitTest();
}
function menu(event: MouseEvent) {
  if (mousePointer !== undefined || cat.value?.pick(event.clientX, event.clientY) === 'mouse')
    return;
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
function visibility() {
  if (!document.hidden && !blocked(state.value) && !state.value?.settings.quiet) purr.prepare();
  draw();
}
document.addEventListener('visibilitychange', visibility);
onUnmounted(() => {
  document.removeEventListener('visibilitychange', visibility);
  revision++;
  clock.stop();
  purr.dispose();
  dispose();
});
</script>

<template>
  <div v-if="state" class="den" @mousemove="mouse" @contextmenu.prevent="menu">
    <div v-if="frame.line" class="speech">{{ frame.line }}</div>
    <div
      class="cat"
      :data-pose="frame.pose"
      :data-strikes="animation.strikes"
      :data-petting="animation.petting"
      :data-mouse-left="Math.round(frame.mouseLeft * 100)"
      :data-mouse-right="Math.round(frame.mouseRight * 100)"
      @pointerdown="down"
      @pointermove="chord"
      @pointerup="end($event)"
      @lostpointercapture="end($event, true)"
      @pointercancel="end($event, true)"
      @dragstart.prevent
    >
      <Cat ref="cat" :frame="frame" />
    </div>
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
        <svg viewBox="0 0 24 24" shape-rendering="geometricPrecision" aria-hidden="true">
          <circle cx="12" cy="12" r="11.4" fill="#44958c" stroke="#325554" stroke-width="1.1" />
          <circle cx="11" cy="10" r="9" fill="#67c4b3" />
          <g :transform="'rotate(' + toy.angle + ' 12 12)'" fill="none" stroke-linecap="round">
            <path
              d="M3 13Q10 12 14 3M4 16Q13 14 17 4M7 19Q14 18 20 7M4 8Q11 5 18 12M4 6Q15 4 20 11"
              stroke="#39867e"
              stroke-width="1.25"
            />
            <path
              d="M7 5Q11 2 15 5M5 9Q6 8 8 8M7 15Q10 15 12 12"
              stroke="#b6f5df"
              stroke-width="1.3"
            />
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
  image-rendering: auto;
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
