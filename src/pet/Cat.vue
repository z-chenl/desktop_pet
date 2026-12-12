<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { renderCat, rgba } from './animation/paint.ts';
import { MotionPlayer } from './animation/transition.ts';
import { stageSize, type Frame } from './motion.ts';

const props = defineProps<{ frame: Frame }>();
const player = new MotionPlayer();
const canvas = ref<HTMLCanvasElement>();
let context: CanvasRenderingContext2D | null;
let image: ImageData;

function draw() {
  if (!context) return;
  rgba(renderCat(props.frame, player.next(props.frame)), image.data);
  context.putImageData(image, 0, 0);
}
onMounted(() => {
  context = canvas.value!.getContext('2d', { willReadFrequently: true });
  if (!context) return;
  image = context.createImageData(stageSize, stageSize);
  draw();
});
watch(() => props.frame, draw, { flush: 'sync' });
</script>
<template>
  <canvas ref="canvas" :width="stageSize" :height="stageSize" role="img" aria-label="橘白虎斑猫" />
</template>
