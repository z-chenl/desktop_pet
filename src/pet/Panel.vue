<script setup lang="ts">
import { computed, ref, shallowRef, watch, nextTick, onUnmounted } from 'vue';
import type { Command, PetState } from './contracts.ts';
import { leftMs } from './tasks.ts';
import { noteCap } from './flat/desk.ts';

const pages = { note: '便签', timer: '计时', settings: '设置' };
const labels = { focus: '专注', remind: '提醒', break: '休息' };
const sizes = { small: '小号', medium: '标准', large: '大号' };
const switches = {
  onTop: '保持置顶',
  roam: '在窝边散步',
  quiet: '勿扰模式',
  mouseSync: '同步桌面鼠标左右键',
  typingSync: '同步桌面打字节奏',
  through: '鼠标穿透',
  hidden: '隐藏橘猫',
};
type Page = keyof typeof pages;
type Kind = 'focus' | 'remind';
const props = defineProps<{
  state: PetState;
  page: Page;
  visit: number;
  send: (command: Command) => Promise<void>;
}>();
const page = ref(props.page);
const busy = ref(false);
const error = ref('');
const info = ref('');
const timer = computed(() => props.state.tasks.timer);
const note = computed(() => props.state.tasks.note);
const draft = ref(note.value);
const replace = ref(false);
const paper = ref<HTMLTextAreaElement>();
const showNoteKeys = ref(false);
function panelKey(event: KeyboardEvent) {
  if (!event.isTrusted || document.hidden || !document.hasFocus()) return;
  const editor = paper.value;
  if (
    showNoteKeys.value &&
    editor &&
    event.target === editor &&
    editor === document.activeElement
  ) {
    window.pet.panelTap(noteCap(event.code));
  } else {
    window.pet.panelTap();
  }
}
function clearNoteKeys() {
  if (showNoteKeys.value) window.pet.clearNoteStrikes();
}
function toggleNoteKeys() {
  clearNoteKeys();
  showNoteKeys.value = !showNoteKeys.value;
  if (showNoteKeys.value) paper.value?.focus();
}
document.addEventListener('keydown', panelKey, true);
onUnmounted(() => document.removeEventListener('keydown', panelKey, true));
const count = computed(() => Array.from(draft.value).length);
const dirty = computed(() => draft.value !== note.value);
const validNote = computed(() => count.value <= 80 && !!draft.value.trim());
const kind = ref<Kind>('focus');
const minutes = ref<number | ''>(25);
const linked = ref(false);
const editing = ref(false);
const validTime = computed(
  () => Number.isInteger(minutes.value) && +minutes.value >= 1 && +minutes.value <= 120,
);
const visible = ref(!document.hidden);
function visibility() {
  visible.value = !document.hidden;
}
document.addEventListener('visibilitychange', visibility);
onUnmounted(() => document.removeEventListener('visibilitychange', visibility));
const now = ref(Date.now());
const countdown = computed(() => {
  const seconds = timer.value ? Math.ceil(leftMs(timer.value, now.value) / 1000) : 0;
  return [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':');
});

// Only repaint the readout. Main owns all deadlines and expiration events.
watch(
  () =>
    visible.value && page.value === 'timer' && !editing.value && timer.value?.phase === 'running',
  (running, _, cleanup) => {
    if (!running) return;
    now.value = Date.now();
    const clock = window.setInterval(() => {
      now.value = Date.now();
    }, 500);
    cleanup(() => window.clearInterval(clock));
  },
  { immediate: true },
);

const dialog = ref<HTMLDialogElement>();
const pending = shallowRef<{
  title: string;
  detail: string;
  accept: string;
  command: Command;
  revision: number;
}>();
function ask(title: string, detail: string, accept: string, command: Command) {
  if (busy.value || dialog.value?.open) return;
  error.value = info.value = '';
  pending.value = { title, detail, accept, command, revision: props.state.revision };
  dialog.value?.showModal();
}
function approve() {
  const action = pending.value;
  dialog.value?.close();
  if (!action) return;
  if (action.revision !== props.state.revision) {
    error.value = '状态已改变，请核对后重试。';
    return;
  }
  void issue(action.command);
}
async function issue(command: Command) {
  if (busy.value) return;
  busy.value = true;
  error.value = info.value = '';
  try {
    await props.send(command);
    if (command.type === 'note') {
      draft.value = command.text.trim();
      replace.value = false;
      info.value = draft.value ? '便签已保存' : '便签已收起';
    } else if (command.type === 'start' || command.type === 'reset' || command.type === 'cancel') {
      editing.value = linked.value = false;
      if (command.type === 'reset') {
        draft.value = '';
        replace.value = false;
        info.value = '已清除桌宠数据';
      }
    } else if (command.type === 'home') info.value = '橘猫已回到主屏';
  } catch (e) {
    error.value = e instanceof Error ? e.message : '操作失败，请重试。';
  } finally {
    busy.value = false;
  }
}
function visit(next: Page) {
  clearNoteKeys();
  showNoteKeys.value = false;
  page.value = next;
  editing.value = false;
  info.value = error.value = '';
}
watch(
  () => props.visit,
  () => {
    dialog.value?.close();
    visit(props.page);
  },
);
watch(note, (value) => {
  draft.value = value;
  replace.value = linked.value = false;
});
watch(
  () => timer.value?.id,
  () => {
    editing.value = false;
    info.value = '';
  },
);
function closePanel() {
  window.pet.closePanel();
}
function changeNote() {
  replace.value = !replace.value;
  if (!replace.value) draft.value = note.value;
  else if (!dirty.value) draft.value = '';
  info.value = error.value = '';
  nextTick(() => paper.value?.focus());
}
function saveNote() {
  if (!validNote.value) return;
  const command = {
    type: 'note',
    text: draft.value.trim(),
    replace: replace.value,
    confirm: replace.value,
  } as const;
  if (!replace.value) return void issue(command);
  ask(
    '换一张便签？',
    timer.value?.linked ? '旧便签及其提醒将一起移除。' : '原来的便签不会保留。',
    '替换',
    command,
  );
}
function removeNote(action: '完成' | '清空') {
  ask(
    action + '便签？',
    timer.value?.linked ? '这会移除便签，并取消关联的提醒。' : '这会移除当前便签，不保留历史。',
    action,
    { type: 'note', text: '', replace: false, confirm: true },
  );
}
function choose(value: Kind) {
  kind.value = value;
  minutes.value = value === 'focus' ? 25 : 10;
  linked.value = false;
}
function linkNote() {
  visit('timer');
  choose('remind');
  linked.value = editing.value = true;
}
function start() {
  if (!validTime.value) return;
  const current = timer.value;
  const command = {
    type: 'start',
    kind: kind.value,
    minutes: Number(minutes.value),
    linked: kind.value === 'remind' && linked.value && !!note.value,
    confirm: !!current,
  } as const;
  if (!current) return void issue(command);
  ask(
    '替换当前计时？',
    '将结束原来的' +
      labels[current.kind] +
      '，改为 ' +
      minutes.value +
      ' 分钟' +
      labels[kind.value] +
      '。便签内容不变。',
    '替换并开始',
    command,
  );
}
function patch(changes: Partial<PetState['settings']>) {
  void issue({ type: 'settings', patch: changes });
}
</script>
<template>
  <main class="pocket" :aria-busy="busy">
    <header class="brand">
      <img src="./icon.png" width="46" height="46" alt="" />
      <h1>橘猫小屋</h1>
      <button class="subtle" @click="closePanel">收起</button>
    </header>
    <nav aria-label="小屋功能">
      <button
        v-for="(name, key) in pages"
        :key="key"
        :aria-current="page === key ? 'page' : undefined"
        @click="visit(key)"
      >
        {{ name }}
      </button>
    </nav>
    <p v-if="state.storageWarning" role="alert" class="warning">{{ state.storageWarning }}</p>
    <p v-if="error" role="alert" class="warning">{{ error }}</p>
    <fieldset :disabled="busy" class="body">
      <template v-if="page === 'note'">
        <div class="row">
          <h2>
            <label for="memo">{{ replace ? '新便签' : '猫爪便签' }}</label>
          </h2>
          <button v-if="note" class="subtle" @click="changeNote">
            {{ replace ? '保留原便签' : dirty ? '作为新便签' : '换一张' }}
          </button>
        </div>
        <div class="paper">
          <textarea
            id="memo"
            ref="paper"
            v-model="draft"
            spellcheck="false"
            placeholder="今天想让小橘记住什么？"
            aria-describedby="length"
            :aria-invalid="count > 80"
            @blur="clearNoteKeys"
            @input="info = ''"
          ></textarea>
          <div class="row">
            <span>{{
              replace
                ? '保存前仍保留原便签'
                : dirty
                  ? '尚未保存'
                  : note
                    ? '已保存在本机'
                    : '只记一件事'
            }}</span>
            <span id="length" :class="{ danger: count > 80 }">{{ count }} / 80 字</span>
          </div>
        </div>
        <p class="caption">
          {{
            count > 80
              ? '请将便签缩短至 80 字以内。'
              : timer?.linked && !replace
                ? '已关联提醒，更正文字会保留提醒时间。'
                : '便签只保存在这台电脑上。'
          }}
        </p>
        <div class="actions">
          <button v-if="!dirty && note && !replace" class="primary" @click="linkNote">
            {{ timer?.linked ? '重新设提醒' : '给便签设提醒' }}
          </button>
          <button v-else class="primary" :disabled="!validNote" @click="saveNote">
            {{ replace ? '替换便签' : note ? '保存修改' : '保存便签' }}
          </button>
          <button v-if="note && !replace" @click="removeNote('完成')">完成</button>
          <button v-if="note && !replace" class="subtle" @click="removeNote('清空')">清空</button>
        </div>
        <button
          class="switch"
          role="switch"
          :aria-checked="showNoteKeys"
          aria-describedby="note-key-info"
          @click="toggleNoteKeys"
        >
          显示便签键名<span />
        </button>
        <p id="note-key-info" class="caption">
          仅在此输入框内按键时，橘猫会敲对应的键并显示键名。旁人也能看到，离开便签页后自动关闭。
        </p>
      </template>
      <template v-else-if="page === 'timer'">
        <template v-if="timer && !editing">
          <div class="row">
            <h2>
              {{ labels[timer.kind]
              }}{{ timer.phase === 'due' ? '到时了' : timer.phase === 'paused' ? '已暂停' : '中' }}
            </h2>
            <button class="subtle" @click="editing = true">新计时</button>
          </div>
          <div class="clock">
            <span role="timer">{{ countdown }}</span>
            <p>{{ timer.minutes }} 分钟{{ timer.linked ? ' · 已关联便签' : '' }}</p>
          </div>
          <div v-if="timer.phase === 'due'" class="actions">
            <button v-if="timer.kind === 'remind'" @click="issue({ type: 'later', id: timer.id })">
              延后 5 分钟
            </button>
            <button v-if="timer.kind === 'focus'" @click="issue({ type: 'rest', id: timer.id })">
              休息 5 分钟
            </button>
            <button class="primary" @click="issue({ type: 'ack', id: timer.id })">知道了</button>
          </div>
          <div v-else class="actions">
            <button
              class="primary"
              @click="issue({ type: timer.phase === 'running' ? 'pause' : 'resume', id: timer.id })"
            >
              {{ timer.phase === 'running' ? '暂停' : '继续' }}
            </button>
            <button
              @click="
                ask(
                  '取消计时？',
                  '将停止本次' + labels[timer.kind] + '，便签内容不变。',
                  '取消计时',
                  { type: 'cancel', id: timer.id },
                )
              "
            >
              取消计时
            </button>
          </div>
          <p class="caption">
            {{
              timer.phase === 'due'
                ? '确认到时不会完成便签。'
                : timer.phase === 'paused'
                  ? '剩余时间已保留，继续后恢复计时。'
                  : '收起面板后，计时仍会继续。'
            }}
          </p>
        </template>
        <form v-else @submit.prevent="start">
          <div class="row">
            <div class="segment" role="group" aria-label="计时类型">
              <button
                v-for="mode in ['focus', 'remind'] as const"
                :key="mode"
                type="button"
                :aria-pressed="kind === mode"
                @click="choose(mode)"
              >
                {{ labels[mode] }}
              </button>
            </div>
            <button v-if="timer" type="button" class="subtle" @click="editing = false">
              返回计时
            </button>
          </div>
          <div class="duration">
            <input
              id="minutes"
              v-model.number="minutes"
              required
              type="number"
              min="1"
              max="120"
              step="1"
              inputmode="numeric"
              aria-label="分钟数"
              aria-describedby="timeRange"
            />
            <label for="minutes">分钟</label>
          </div>
          <div class="presets">
            <button
              v-for="n in [5, 10, 25, 30]"
              :key="n"
              type="button"
              :aria-pressed="minutes === n"
              @click="minutes = n"
            >
              {{ n }} 分
            </button>
          </div>
          <p id="timeRange" class="caption" :class="{ danger: !validTime }">
            可自定义 1–120 分钟，限整数。
          </p>
          <label v-if="kind === 'remind' && note" class="link-note"
            ><input v-model="linked" type="checkbox" />关联已保存的便签</label
          >
          <button class="full primary" :disabled="!validTime">
            {{ kind === 'focus' ? '开始专注' : '设置提醒' }}
          </button>
          <p class="caption">电脑休眠或退出后，到期事项会在下次打开时显示。</p>
        </form>
      </template>
      <template v-else>
        <div class="row">
          <h2>橘猫大小</h2>
          <div class="segment" role="group" aria-label="橘猫大小">
            <button
              v-for="(label, size) in sizes"
              :key="size"
              :aria-pressed="size === state.settings.size"
              @click="patch({ size })"
            >
              {{ label }}
            </button>
          </div>
        </div>
        <template v-for="(name, key) in switches" :key="key">
          <button
            class="switch"
            role="switch"
            :aria-checked="state.settings[key]"
            :aria-describedby="key === 'typingSync' ? 'typing-info' : undefined"
            @click="patch({ [key]: !state.settings[key] })"
          >
            {{ name }}<span />
          </button>
          <template v-if="key === 'mouseSync'">
            <p v-if="state.mouseSyncFailed" class="caption" role="status">
              当前系统无法同步桌面鼠标。仍可直接左击或右击猫爪下的小鼠标。
            </p>
            <p v-else class="caption">在其他应用按左右键，小鼠标也会亮起。不保存点击记录。</p>
          </template>
          <template v-if="key === 'typingSync'">
            <p id="typing-info" class="caption">
              橘猫会跟着打字，密码框中的敲击也可能触发。只在本机感知节奏，不识别键名，不保存或上传输入。
            </p>
            <p v-if="state.typingSyncFailed" class="caption" role="status">
              桌面打字同步不可用。仍可在猫爪便签里打字，或右键猫身选择「演示双爪敲键」。
            </p>
          </template>
        </template>
        <p class="caption">穿透或隐藏后，可从托盘恢复互动。勿扰时仅记录到期事项。</p>
        <div class="actions">
          <button @click="issue({ type: 'home' })">回主屏并恢复互动</button>
          <button
            class="subtle danger"
            @click="
              ask(
                '清除桌宠数据？',
                '便签、计时、位置和偏好设置将被清除。此操作无法撤销，不影响人格工作台。',
                '清除数据',
                { type: 'reset' },
              )
            "
          >
            清除数据
          </button>
        </div>
      </template>
    </fieldset>
    <p v-if="info" role="status" class="caption">{{ info }}</p>
    <dialog
      ref="dialog"
      aria-labelledby="dialog-title"
      aria-describedby="dialog-body"
      @close="pending = undefined"
    >
      <h2 id="dialog-title">{{ pending?.title }}</h2>
      <p id="dialog-body">{{ pending?.detail }}</p>
      <div class="actions">
        <button autofocus @click="dialog?.close()">返回</button>
        <button class="confirm" @click="approve">{{ pending?.accept }}</button>
      </div>
    </dialog>
  </main>
</template>
<style scoped src="./panel.css"></style>
