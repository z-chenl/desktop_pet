<script setup lang="ts">
import { onMounted, ref, onUnmounted, watch } from 'vue';
import { createStudio } from './studio/view.ts';
import type { StudioInput } from './studio/choreography.ts';

const props = defineProps<{ frame: StudioInput }>();
const canvas = ref<HTMLCanvasElement>();
const mode = ref('loading');
let stage: ReturnType<typeof createStudio> | undefined;
let context: CanvasRenderingContext2D | null = null;
let buffer: HTMLCanvasElement | undefined;

function draw() {
  if (!context || !buffer || !stage) return;
  const scale = stage.mode === 'software' ? 1.5 : Math.max(1.5, window.devicePixelRatio);
  const px = Math.max(1, Math.min(600, Math.round(window.innerWidth * scale)));
  const out = context.canvas;
  if (out.width !== px) out.width = out.height = px;
  stage.resize(px);
  stage.draw(props.frame);
  // A common alpha surface keeps hit testing independent of GPU readback APIs.
  context.clearRect(0, 0, px, px);
  context.drawImage(buffer, 0, 0, px, px);
}
function attach(software: boolean) {
  buffer = document.createElement('canvas');
  buffer.width = buffer.height = canvas.value!.width;
  stage = createStudio(buffer, software);
  mode.value = stage.mode;
  if (stage.mode === 'webgl') buffer.addEventListener('webglcontextlost', lost);
  draw();
}
function release() {
  buffer?.removeEventListener('webglcontextlost', lost);
  stage?.dispose();
  stage = buffer = undefined;
}
function lost() {
  release();
  attach(true);
}
onMounted(() => {
  context = canvas.value!.getContext('2d', { willReadFrequently: true });
  try {
    attach(false);
  } catch (error) {
    console.warn('WebGL 初始化失败，改用本地软件渲染。', error);
    lost();
  }
});
watch(() => props.frame, draw, { flush: 'sync' });
onUnmounted(() => {
  release();
  context = null;
});
defineExpose({
  mode,
  pick(x: number, y: number) {
    return stage?.pick(x / window.innerWidth, y / window.innerHeight);
  },
});
</script>
<template>
  <canvas
    ref="canvas"
    :data-renderer="mode"
    width="360"
    height="360"
    role="img"
    aria-label="键盘前的橘白虎斑猫"
  />
</template>
