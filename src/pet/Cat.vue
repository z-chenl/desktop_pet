<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { paint, drawFeedback, pick as target } from './flat/paint.ts';
import { locate } from './flat/gestures.ts';
import type { FlatFrame } from './flat/motion.ts';

const props = defineProps<{ frame: FlatFrame }>();
const canvas = ref<HTMLCanvasElement>();
const labels = ref<HTMLCanvasElement>();
let hadFeedback = false;
let ctx: CanvasRenderingContext2D | null = null;

function draw() {
  if (!ctx) return;
  const out = ctx.canvas;
  // Oversample the fine ink and whiskers even on a standard-density desktop.
  const scale = Math.max(2, window.devicePixelRatio);
  const px = Math.min(900, Math.max(1, Math.round(out.clientWidth * scale)));
  if (out.width !== px || out.height !== px) out.width = out.height = px;
  ctx.setTransform(px / 240, 0, 0, px / 240, 0, 0);
  ctx.clearRect(0, 0, 240, 240);
  paint(ctx, props.frame, false);
  // Mouse glints and key labels should not participate in catHit.
  const feedback = props.frame.tags.length > 0 || (props.frame.click > 0 && props.frame.desk > 0);
  if (!hadFeedback && !feedback) return;
  const layer = labels.value!;
  if (layer.width !== px || layer.height !== px) layer.width = layer.height = px;
  const tagCtx = layer.getContext('2d', { willReadFrequently: true })!;
  tagCtx.setTransform(px / 240, 0, 0, px / 240, 0, 0);
  tagCtx.clearRect(0, 0, 240, 240);
  hadFeedback = feedback;
  layer.hidden = !feedback;
  if (feedback) drawFeedback(tagCtx, props.frame);
}

onMounted(() => {
  ctx = canvas.value!.getContext('2d', { willReadFrequently: true });
  draw();
});
watch(() => props.frame, draw, { flush: 'sync' });
defineExpose({
  pick(x: number, y: number) {
    if (!ctx) return;
    const box = ctx.canvas.getBoundingClientRect();
    const u = ((x - box.left) * 240) / box.width,
      v = ((y - box.top) * 240) / box.height;
    const hit = target(ctx, props.frame, u, v);
    return hit === 'mouse' || hit === 'keyboard' ? hit : locate(props.frame, u, v, hit === 'head');
  },
});
</script>
<template>
  <canvas
    ref="canvas"
    data-renderer="canvas2d"
    width="480"
    height="480"
    role="img"
    aria-label="键盘前的橘白虎斑猫"
  />
  <canvas ref="labels" class="letters" hidden aria-hidden="true" />
</template>
<style scoped>
.letters {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.letters[hidden] {
  display: none;
}
</style>
