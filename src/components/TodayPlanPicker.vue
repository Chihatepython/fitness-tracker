<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { usePageScrollLock } from '@/composables/usePageScrollLock'
import type { TodaySelection } from '@/composables/useTodayPlan'
import { EXERCISE_NAMES } from '@/database'
import { partLabel } from '@/services/weeklyPlanSchedule'

const props = defineProps<{ selection: TodaySelection; count: number }>()
const emit = defineEmits<{ apply: [day: number] }>()
const dialog = ref<HTMLDialogElement>()
const { lockPageScroll, unlockPageScroll } = usePageScrollLock()
const draft = ref(props.selection.active)
const original = computed(() => props.selection.days[props.selection.original - 1])
const preview = computed(() => props.selection.days[draft.value - 1])
const active = computed(() => props.selection.days[props.selection.active - 1])
const action = computed(() => {
  if (draft.value === props.selection.active) return '正在使用'
  if (draft.value === props.selection.original) return '恢复原排期'
  return preview.value ? '今天练 ' + preview.value.label : '今天自由训练'
})

function open() {
  draft.value = props.selection.active
  dialog.value?.showModal()
  lockPageScroll()
}

function confirmDay() {
  emit('apply', draft.value)
  dialog.value?.close()
}

watch(
  () => props.selection,
  (current, previous) => {
    if (current.active !== previous.active || (draft.value && !preview.value?.sets)) {
      draft.value = current.active
    }
  },
)
</script>

<template>
  <button
    type="button"
    class="adjust"
    aria-haspopup="dialog"
    :aria-label="'调整今日训练，当前' + (active?.label ?? '自由训练')"
    @click="open"
  >
    <span>{{ active?.label ?? '自由训练' }}</span>
    <span>{{
      selection.active && selection.active !== selection.original ? '已换练' : '调整'
    }}</span>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 7h17l-4-4M21 17H4l4 4" />
    </svg>
  </button>
  <dialog
    ref="dialog"
    aria-labelledby="adjust-title"
    @click.self="dialog?.close()"
    @close="unlockPageScroll"
  >
    <div class="sheet">
      <header>
        <h2 id="adjust-title">调整今日训练</h2>
        <button type="button" class="cancel" @click="dialog?.close()">取消</button>
      </header>
      <div class="options">
        <button
          type="button"
          :aria-pressed="draft === selection.original"
          @click="draft = selection.original"
        >
          按原排期
          <small
            >{{ original?.label
            }}<template v-if="original?.sets"> · {{ original.sets }} 组</template></small
          >
        </button>
        <button type="button" :aria-pressed="draft === 0" @click="draft = 0">
          自由训练
          <small>隐藏待练动作，练什么就记什么</small>
        </button>
      </div>
      <h3>换个训练日</h3>
      <div class="board">
        <div class="week">
          <button
            v-for="day in selection.days"
            :key="day.day"
            type="button"
            :aria-label="day.label + (day.sets ? '，' + day.sets + ' 组' : '')"
            :aria-pressed="draft === day.day"
            :disabled="!day.sets"
            @click="draft = day.day"
          >
            D{{ day.day }}
            <span class="day">
              <template v-if="day.sets">
                <b>{{ day.sets }}组</b>
                <span
                  v-for="[part, sets] in day.parts"
                  :key="part"
                  class="training-day-part"
                  :data-part="part"
                >
                  {{ partLabel(part) }}
                  <small>{{ sets }}</small>
                </span>
              </template>
              <template v-else>休</template>
            </span>
          </button>
        </div>
        <ul v-if="preview?.sets" aria-live="polite">
          <li v-for="item in preview.exercises" :key="item.exerciseId">
            {{ EXERCISE_NAMES[item.exerciseId] }}
            <span>{{ item.sets }} 组</span>
          </li>
        </ul>
      </div>
      <p class="hint" aria-live="polite">
        只调整今天。<template v-if="count">已练的 {{ count }} 组会保留。</template>
        <br />明天仍按原排期：{{ selection.tomorrow }}。
        <template v-if="preview?.sets && preview.label === selection.tomorrow"
          >会连续两天练相同内容。</template
        >
      </p>
      <button
        class="apply"
        type="button"
        :disabled="draft === selection.active"
        @click="confirmDay"
      >
        {{ action }}
      </button>
    </div>
  </dialog>
</template>

<style scoped>
button {
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.adjust {
  display: flex;
  max-width: 64%;
  min-height: 36px;
  align-items: center;
  gap: 9px;
  padding: 0 12px;
  border-radius: var(--radius-pill);
  background: #e3eddf;
  color: var(--training-day-selected);
  font-size: var(--text-body);
  font-weight: 650;
  white-space: nowrap;
}

.adjust span:first-child {
  overflow: hidden;
  text-overflow: ellipsis;
}

.adjust svg {
  width: 17px;
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 2;
}

dialog {
  width: min(420px, 100% - 20px);
  max-width: none;
  max-height: calc(100dvh - 40px);
  padding: 0;
  border: 0;
  border-radius: var(--radius-modal);
  background: var(--app-background);
  color: inherit;
  overscroll-behavior: contain;
  font-size: var(--text-body);
}

dialog::backdrop {
  background: rgb(13 28 22 / 40%);
  backdrop-filter: blur(3px);
}

.sheet {
  padding: 10px 14px 16px;
}

header,
li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

h2 {
  margin: 0;
  font-size: var(--text-title);
}

.cancel {
  min-width: 44px;
  min-height: 44px;
  color: var(--training-day-selected);
  font-weight: 650;
  text-align: right;
}

.options,
.board {
  margin-top: 8px;
  padding: 0 13px;
  border-radius: var(--radius-card);
  background: #fff;
}

.options button {
  position: relative;
  display: grid;
  width: 100%;
  gap: 3px;
  padding: 12px 24px 12px 0;
  font-size: var(--text-control);
  font-weight: 650;
  text-align: left;
}

.options [aria-pressed='true']::after {
  position: absolute;
  top: 50%;
  right: 0;
  transform: translateY(-50%);
  content: '✓';
  color: var(--training-day-selected);
  font-size: var(--text-title);
}

.options button + button,
ul {
  border-top: 1px solid #e4e9e1;
}

.options small,
.hint,
li span {
  color: #5d6c65;
  font-size: var(--text-caption);
  font-weight: 500;
}

h3 {
  margin: 16px 3px 0;
  font-size: var(--text-control);
}

.board {
  padding: 10px;
}

.week {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 4px;
}

.week button {
  display: flex;
  flex-direction: column;
  gap: 5px;
  align-items: center;
  color: #65736b;
  font-weight: 650;
}

.day {
  display: flex;
  width: 100%;
  min-height: 109px;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 5px 3px;
  border: 1px solid var(--training-day-tile-edge);
  border-radius: var(--radius-control);
  color: #405047;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.week button:disabled .day {
  justify-content: center;
  border: 1px dashed #ced8ce;
  background: #f5f7f2;
  color: #65736b;
}

.week [aria-pressed='true'] .day {
  border-color: var(--training-day-selected);
  box-shadow: inset 0 0 0 1px var(--training-day-selected);
}

.training-day-part {
  min-height: 35px;
  grid-template-columns: minmax(0, 1fr);
  row-gap: 2px;
  line-height: 1;
}

.training-day-part small {
  margin-inline: 20%;
  padding-top: 2px;
  border-top: 1px solid #b8bcb7;
  color: var(--training-day-set-ink);
  font-size: var(--text-caption);
  font-weight: 500;
}

ul {
  margin: 11px 0 0;
  padding: 8px 3px 0;
  list-style: none;
}

li {
  min-height: 29px;
  font-weight: 600;
}

li span {
  white-space: nowrap;
}

.hint {
  margin: 13px 4px;
  line-height: 1.7;
}

.apply {
  width: 100%;
  min-height: 48px;
  border-radius: var(--radius-control);
  background: #183f2b;
  color: #fff;
  font-size: var(--text-control);
  font-weight: 650;
}

.apply:disabled {
  background: #e3eddf;
  color: #5d6c65;
}

button:disabled {
  cursor: default;
}

@media (max-width: 390px) {
  .sheet {
    padding-inline: 8px;
  }
  .board {
    padding-inline: 5px;
  }
  .week {
    gap: 2px;
  }
  .day b {
    font-size: var(--text-caption);
  }
}
</style>
