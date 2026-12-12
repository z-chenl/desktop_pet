<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { paint, pick as target } from './flat/paint.ts';
import { drawTags } from './flat/desk.ts';
import type { FlatFrame } from './flat/motion.ts';

const props = defineProps<{ frame: FlatFrame }>();
const canvas = ref<HTMLCanvasElement>();
const labels = ref<HTMLCanvasElement>();
let hadLabels = false;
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
  // Keep floating letters out of catHit. A press on empty space under
  // a label must never start a drag or turn into a petting gesture.
  if (!hadLabels && !props.frame.tags.length) return;
  const layer = labels.value!;
  if (layer.width !== px || layer.height !== px) layer.width = layer.height = px;
  const tagCtx = layer.getContext('2d', { willReadFrequently: true })!;
  tagCtx.setTransform(px / 240, 0, 0, px / 240, 0, 0);
  tagCtx.clearRect(0, 0, 240, 240);
  hadLabels = props.frame.tags.length > 0;
  layer.hidden = !hadLabels;
  if (hadLabels) drawTags(tagCtx, props.frame.tags);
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
    return target(
      ctx,
      props.frame,
      ((x - box.left) * 240) / box.width,
      ((y - box.top) * 240) / box.height,
    );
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
