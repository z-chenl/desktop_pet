import { createApp, h, shallowRef, ref } from 'vue';
import type { Command, Page, PetState } from './contracts.ts';
import Surface from './Surface.vue';
import Panel from './Panel.vue';

if (location.hash === '#panel') {
  const state = shallowRef<PetState>();
  const page = ref<Page>('note');
  const visit = ref(0);
  window.pet.subscribe((event) => {
    if (event.type !== 'panel') return;
    state.value = event.state;
    if (event.page) {
      page.value = event.page;
      visit.value++;
    }
  });
  async function send(command: Command) {
    if (!state.value) throw new Error('窗口尚未就绪。');
    const result = await window.pet.command(command, state.value.revision);
    if (result.error) throw new Error(result.error);
  }
  createApp({
    render: () =>
      state.value
        ? h(Panel, { state: state.value, page: page.value, visit: visit.value, send })
        : null,
  }).mount('#app');
} else {
  createApp(Surface).mount('#app');
}
window.pet.ready();
