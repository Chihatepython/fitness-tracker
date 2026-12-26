<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'

import PlanDayPicker from '@/components/PlanDayPicker.vue'
import { useSupabaseAuth } from '@/composables/useSupabaseAuth'
import { cycleAnchor, getPlanStartCalendar, planCyclePosition } from '@/domain/planStartCalendar'
import { CALENDAR_WEEKDAYS, getLocalDate } from '@/domain/trainingStats'
import { listWeeklyPlans, setPlanExecution, type CloudWeeklyPlan } from '@/services/weeklyPlans'
import { getPlanDays, partLabel } from '@/services/weeklyPlanSchedule'

const route = useRoute()
const router = useRouter()
const { initialize, session } = useSupabaseAuth()
const plan = ref<CloudWeeklyPlan>()
const running = ref<CloudWeeklyPlan>()
const today = ref(getLocalDate())
const day = ref(1)
const ownerId = ref('')
const loading = ref(true)
const saving = ref(false)
const error = ref('')

const days = computed(() => (plan.value ? getPlanDays(plan.value) : []))
const original = computed(() =>
  plan.value?.isEnabled ? planCyclePosition(plan.value.startDate, today.value)?.day : undefined,
)
const selected = computed(() => days.value[day.value - 1])
const tomorrow = computed(() => days.value[day.value % 7])
const hasSets = computed(() => days.value.some((item) => item.sets))
const nextTraining = computed(() => {
  for (let i = 1; i <= 7; i++) {
    const next = days.value[(day.value - 1 + i) % 7]
    if (next?.sets) return { label: next.label, offset: i }
  }
  return undefined
})
const action = computed(() => {
  if (plan.value?.isEnabled) return '保存并返回'
  return running.value ? '切换并启用' : '立即启用'
})
const start = computed(() => cycleAnchor(today.value, day.value))
const calendar = computed(() =>
  getPlanStartCalendar(today.value, start.value).map((entry) => ({
    ...entry,
    parts: entry.position ? (days.value[entry.position.day - 1]?.parts.slice(0, 2) ?? []) : [],
  })),
)

function dayLabel(date: string) {
  const n = Number(date.slice(8, 10))
  return n === 1 ? Number(date.slice(5, 7)) + '/1' : String(n)
}

watch(
  () => route.query.plan,
  async (id, _, onCleanup) => {
    let outdated = false
    onCleanup(() => {
      outdated = true
    })
    loading.value = true
    plan.value = undefined
    error.value = ''
    try {
      await initialize()
      const userId = session.value?.user.id
      if (!userId) throw new Error('请先在「我的」登录云同步账户')
      if (typeof id !== 'string' || !id) throw new Error('没有指定训练计划')
      const plans = await listWeeklyPlans(userId)
      if (outdated) return
      const current = plans.find((item) => item.id === id)
      if (!current) throw new Error('找不到这个训练计划')
      ownerId.value = userId
      running.value = plans.find((item) => item.isEnabled)
      plan.value = current
      day.value = original.value ?? 1
    } catch (cause: unknown) {
      if (!outdated) error.value = cause instanceof Error ? cause.message : '无法读取训练计划'
    } finally {
      if (!outdated) loading.value = false
    }
  },
  { immediate: true },
)

function returnToSchedule() {
  const id = route.query.plan
  const destination =
    typeof id === 'string' && id
      ? { name: 'weekly-schedule', query: { plan: id } }
      : { name: 'weekly-plan' }
  if (window.history.state?.back === router.resolve(destination).fullPath) {
    router.back()
    return
  }
  return router.replace(destination)
}

async function save(stop = false) {
  const current = plan.value
  if (!current || saving.value) return
  if (
    stop &&
    (!current.isEnabled ||
      !window.confirm(
        '停止执行' + current.name + '？今天将切换为自由训练，计划和已练记录都会保留。',
      ))
  )
    return
  if (today.value !== getLocalDate()) {
    today.value = getLocalDate()
    day.value = original.value ?? 1
    error.value = '日期已变化，请重新确认今天的训练日。'
    return
  }
  if (session.value?.user.id !== ownerId.value) {
    error.value = '登录账户已变更，请返回后重新打开。'
    return
  }
  saving.value = true
  error.value = ''
  try {
    await setPlanExecution(ownerId.value, current, running.value, stop ? null : start.value)
  } catch (cause: unknown) {
    error.value = cause instanceof Error ? cause.message : '无法保存，请重试。'
    return
  } finally {
    saving.value = false
  }
  await returnToSchedule()
}

onBeforeRouteLeave(() => !saving.value)
onBeforeRouteUpdate(() => !saving.value)
</script>

<template>
  <main class="plan-start-page">
    <div class="plan-start-content">
      <header>
        <button type="button" :disabled="saving" @click="returnToSchedule">‹ 排期</button>
        <strong>{{ plan?.name }}</strong>
        <span v-if="plan">{{ plan.isEnabled ? '执行中' : '未启用' }}</span>
      </header>
      <p v-if="loading" class="plan-state" role="status">正在读取训练计划…</p>
      <p v-else-if="plan && !hasSets" class="plan-state">请先在排期页安排至少一组动作。</p>
      <template v-else-if="plan">
        <h1>今天从哪天开始练？</h1>
        <p class="subtitle">选择今天对应的训练日，之后每七天循环。</p>
        <div class="picker">
          <PlanDayPicker v-model="day" :days="days" allow-rest :disabled="saving" />
        </div>
        <div class="preview">
          <strong>排期预览</strong>
          <span>今天 · {{ Number(today.slice(5, 7)) }}月{{ Number(today.slice(8)) }}日</span>
        </div>
        <ol class="plan-weekdays" aria-hidden="true">
          <li v-for="weekday in CALENDAR_WEEKDAYS" :key="weekday">{{ weekday }}</li>
        </ol>
        <section class="plan-calendar" aria-label="四周训练计划预览">
          <div
            v-for="entry in calendar"
            :key="entry.date"
            class="calendar-date"
            :class="{
              planned: entry.position,
              'first-round': entry.position?.round === 1,
              'even-round': entry.position && entry.position.round % 2 === 0,
              'odd-round':
                entry.position && entry.position.round > 1 && entry.position.round % 2 === 1,
              'cycle-start': entry.beginsCycle,
              'cycle-end': entry.endsCycle,
              'week-start': entry.beginsWeek,
              'week-end': entry.endsWeek,
            }"
            :aria-current="entry.date === today ? 'date' : undefined"
          >
            <time :datetime="entry.date" :class="{ 'month-start': entry.date.endsWith('-01') }">{{
              dayLabel(entry.date)
            }}</time>
            <div
              v-if="entry.position"
              class="day-marks"
              :class="{ later: entry.position.round > 1 }"
            >
              <span
                v-for="[part] in entry.parts"
                :key="part"
                class="training-day-part"
                :data-part="part"
                >{{ partLabel(part) }}</span
              >
              <span v-if="entry.parts.length === 0" class="rest-mark" aria-label="休息"></span>
            </div>
          </div>
        </section>
        <div class="plan-summary" aria-live="polite">
          <div class="row">
            <strong>今天 {{ selected?.label }}</strong
            ><strong>明天 {{ tomorrow?.label }}</strong>
          </div>
          <p v-if="!selected?.sets && nextTraining">
            今天休息，{{ nextTraining.offset === 1 ? '明天' : nextTraining.offset + ' 天后' }}练
            {{ nextTraining.label }}。
          </p>
          <p>
            <template v-if="plan.isEnabled">调整会改变之后的排期。</template>
            <template v-else-if="running">启用后，{{ running.name }} 会停止执行并保留。</template>
            <template v-else>确认后立即生效。</template>
            已练记录会保留。
          </p>
        </div>
      </template>
      <p v-if="error" class="plan-state error" role="alert">{{ error }}</p>
      <div class="plan-actions">
        <button type="button" class="cancel" :disabled="saving" @click="returnToSchedule">
          取消并返回
        </button>
        <button
          type="button"
          class="save"
          :disabled="loading || saving || !hasSets || day === original"
          @click="save()"
        >
          {{ saving ? '正在保存…' : action }}
        </button>
      </div>
      <button
        v-if="plan?.isEnabled"
        type="button"
        class="stop"
        :disabled="saving"
        @click="save(true)"
      >
        停止执行
      </button>
    </div>
  </main>
</template>

<style scoped>
.plan-start-page {
  --cycle-green: #4c775b;
  --month-blue: #175aa5;
  min-height: 100svh;
  padding: max(18px, env(safe-area-inset-top)) max(14px, env(safe-area-inset-right))
    max(24px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left));
  background: var(--app-background);
  color: #18251d;
}

.plan-start-content {
  max-width: 520px;
  margin-inline: auto;
}
header,
.row,
.preview {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  font-size: var(--text-body);
}
header button,
.stop {
  background: none;
  color: var(--training-day-selected);
  border: 0;
  cursor: pointer;
  font-size: var(--text-body);
  font-weight: 650;
  min-height: 44px;
}
.stop {
  display: block;
  margin: 6px auto;
  color: #ad453d;
}
h1 {
  margin: 10px 0 4px;
  font-size: var(--text-title);
}
.subtitle,
.preview span,
header span {
  font-size: var(--text-caption);
  color: #5c6a61;
}
.picker,
.plan-summary {
  padding: 12px 10px;
  border-radius: var(--radius-panel);
  background: #fff;
}
.preview {
  margin: 16px 3px 10px;
}
.plan-summary .row {
  margin-bottom: 7px;
}
.plan-summary p {
  font-size: var(--text-caption);
}
.plan-weekdays,
.plan-calendar {
  --calendar-gap: 8px;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  column-gap: var(--calendar-gap);
  padding-inline: 12px;
  text-align: center;
}
.plan-weekdays {
  margin: 0 0 9px;
  list-style: none;
  color: #5c6a61;
  font-size: var(--text-caption);
  font-weight: 650;
}
.plan-calendar {
  gap: 9px var(--calendar-gap);
  padding-block: 10px;
  border-radius: var(--radius-panel);
  background: #fff;
}
.calendar-date {
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: 29px 39px;
  gap: 3px;
  min-width: 0;
  height: 71px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  touch-action: manipulation;
  font: inherit;
}
.calendar-date:not(.planned) {
  color: #7b8680;
}
.calendar-date time {
  display: grid;
  place-items: center;
  justify-self: center;
  min-width: 29px;
  padding-inline: 3px;
  border-radius: var(--radius-pill);
  font-size: var(--text-body);
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
time.month-start {
  color: var(--month-blue);
  font-weight: 750;
}
.calendar-date[aria-current='date'] time {
  background: var(--training-day-selected);
  color: #fff;
}
.first-round {
  --band: color-mix(in srgb, var(--cycle-green) 51%, white);
}
.even-round {
  --band: color-mix(in srgb, var(--cycle-green) 9%, white);
}
.odd-round {
  --band: color-mix(in srgb, var(--cycle-green) 32%, white);
}
.calendar-date.planned::before {
  content: '';
  pointer-events: none;
  position: absolute;
  z-index: -1;
  inset: 0 calc(var(--calendar-gap) / -2) auto;
  height: 29px;
  background: var(--band);
}
.calendar-date.week-start::before {
  inset-inline-start: 0;
}
.calendar-date.week-end::before {
  inset-inline-end: 0;
}
.calendar-date.cycle-start::before {
  inset-inline-start: 1px;
  border-start-start-radius: 10px;
  border-end-start-radius: 10px;
}
.calendar-date.cycle-end::before {
  inset-inline-end: 1px;
  border-start-end-radius: 10px;
  border-end-end-radius: 10px;
}
.day-marks {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.day-marks .training-day-part {
  border-radius: 5px;
}
.day-marks.later .training-day-part {
  background: color-mix(in srgb, var(--day-part-bg, #e8ece6) 40%, white);
}
.rest-mark {
  width: 12px;
  height: 2px;
  align-self: center;
  margin-block: auto;
  border-radius: var(--radius-pill);
  background: #747c77;
}
.plan-summary,
.plan-state {
  margin: 12px 2px 0;
  color: #5c6a61;
  font-size: var(--text-body);
}
.plan-summary p {
  margin: 0 0 4px;
}
.plan-summary strong {
  color: var(--training-day-selected);
}
.plan-state.error {
  color: #a23736;
}
.plan-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 18px;
}
.plan-actions button {
  min-height: 44px;
  padding: 5px 8px;
  border-radius: var(--radius-pill);
  font: inherit;
  font-weight: 650;
}
.cancel {
  background: #fff;
  border: 1px solid #dce3d9;
  color: var(--training-day-selected);
}
.save {
  background: var(--training-day-selected);
  border: 1px solid var(--training-day-selected);
  color: #fff;
}
.plan-actions button:disabled {
  opacity: 0.55;
}
@media (max-width: 385px) {
  .plan-weekdays,
  .plan-calendar {
    --calendar-gap: 4px;
    padding-inline: 6px;
  }
}
</style>
