<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'

import { useSupabaseAuth } from '@/composables/useSupabaseAuth'
import { EXERCISES, type BodyPart, type MuscleWeights } from '@/database'
import { canChoosePlanStart, getPlanStartCalendar, planCyclePosition } from '@/domain/planStartCalendar'
import { CALENDAR_WEEKDAYS, getLocalDate } from '@/domain/trainingStats'
import { listWeeklyPlans, updateWeeklyPlanStartDate, type CloudWeeklyPlan } from '@/services/weeklyPlans'
import { reconcileWeeklyPlanSchedule } from '@/services/weeklyPlanSchedule'

type CalendarPart = BodyPart | '前臂'

const route = useRoute()
const router = useRouter()
const { initialize, session } = useSupabaseAuth()
const plan = ref<CloudWeeklyPlan>()
const today = ref(getLocalDate())
const start = ref('')
const ownerId = ref('')
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const definitions = new Map(EXERCISES.map((exercise) => [exercise.id, exercise]))

const partsByDay = computed(() => {
  if (!plan.value) return []
  const schedule = reconcileWeeklyPlanSchedule(plan.value.schedule, Object.fromEntries(
    plan.value.exercises.map(({ exerciseId, plannedSets }) => [exerciseId, plannedSets]),
  ))
  const cards = new Map(schedule.cards.map((card) => [card.id, card]))
  return schedule.weekdayCardIds.map((id) => {
    const totals = new Map<CalendarPart, number>()
    for (const { exerciseId, sets } of (id ? cards.get(id)?.exercises ?? [] : [])) {
      const exercise = definitions.get(exerciseId)
      if (!exercise) continue
      const weights: MuscleWeights = exercise.muscleWeights
      const part = exercise.bodyPart === '手臂' && (weights?.肱桡肌 === 1 || weights?.前臂伸肌群 === 1)
        ? '前臂' : exercise.bodyPart
      totals.set(part, (totals.get(part) ?? 0) + sets)
    }
    return [...totals.entries()].sort((left, right) => right[1] - left[1]).slice(0, 2).map(([part]) => part)
  })
})

const calendar = computed(() => getPlanStartCalendar(today.value, start.value).map((entry) => ({
  ...entry,
  parts: entry.position ? partsByDay.value[entry.position.day - 1] ?? [] : [],
})))
const todayPosition = computed(() => planCyclePosition(start.value, today.value))
const isUnchanged = computed(() => start.value === plan.value?.startDate)

function dateLabel(date: string, includeYear = false) {
  const year = date.slice(0, 4)
  return `${includeYear ? `${year}年` : ''}${Number(date.slice(5, 7))}月${Number(date.slice(8, 10))}日`
}

function dayLabel(date: string) {
  const day = Number(date.slice(8, 10))
  return day === 1 ? `${Number(date.slice(5, 7))}/1` : String(day)
}

function partLabel(part: CalendarPart) {
  return part === '手臂' ? '臂' : part === '前臂' ? '前' : part
}

function describeDay(entry: (typeof calendar.value)[number]) {
  return [
    dateLabel(entry.date),
    entry.date === today.value ? '今天' : '',
    entry.date === start.value ? '计划开始日期' : '',
    entry.position ? `第${entry.position.round}轮，第${entry.position.day}天，${entry.parts.join('、') || '休息'}` : '这份计划尚未开始',
    entry.selectable ? '' : '不可选为开始日期',
  ].filter(Boolean).join('，')
}

watch(() => route.query.plan, async (id, _, onCleanup) => {
  let outdated = false
  onCleanup(() => { outdated = true })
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
    start.value = current.startDate
    plan.value = current
  } catch (cause: unknown) {
    if (!outdated) error.value = cause instanceof Error ? cause.message : '无法读取训练计划'
  } finally {
    if (!outdated) loading.value = false
  }
}, { immediate: true })

function selectStart(date: string) {
  if (saving.value || !canChoosePlanStart(date, today.value)) return
  start.value = date
  error.value = ''
}

function returnToSchedule() {
  const id = route.query.plan
  const destination = typeof id === 'string' && id
    ? { name: 'weekly-schedule', query: { plan: id } }
    : { name: 'weekly-plan' }
  if (window.history.state?.back === router.resolve(destination).fullPath) {
    router.back()
    return
  }
  return router.replace(destination)
}

async function save() {
  const current = plan.value
  if (!current || saving.value) return
  if (isUnchanged.value) {
    await returnToSchedule()
    return
  }
  if (!canChoosePlanStart(start.value, getLocalDate())) {
    today.value = getLocalDate()
    start.value = current.startDate
    error.value = '可选日期已更新，请重新选择。'
    return
  }
  if (session.value?.user.id !== ownerId.value) {
    error.value = '登录账户已变更，请返回后重新打开。'
    return
  }
  saving.value = true
  error.value = ''
  try {
    await updateWeeklyPlanStartDate(ownerId.value, current.id, current.startDate, start.value)
  } catch (cause: unknown) {
    error.value = cause instanceof Error ? cause.message : '无法保存开始日期，请重试。'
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
      <h1>设置计划开始日期</h1>
      <p v-if="loading" class="plan-state" role="status">正在读取训练计划…</p>
      <template v-else-if="plan">
        <ol class="plan-weekdays" aria-hidden="true">
          <li v-for="weekday in CALENDAR_WEEKDAYS" :key="weekday">{{ weekday }}</li>
        </ol>
        <section class="plan-calendar" aria-label="四周训练计划日历">
          <button
            v-for="entry in calendar"
            :key="entry.date"
            type="button"
            class="calendar-date"
            :class="{
              planned: entry.position,
              'first-round': entry.position?.round === 1,
              'even-round': entry.position && entry.position.round % 2 === 0,
              'odd-round': entry.position && entry.position.round > 1 && entry.position.round % 2 === 1,
              'cycle-start': entry.beginsCycle,
              'cycle-end': entry.endsCycle,
              'week-start': entry.beginsWeek,
              'week-end': entry.endsWeek,
            }"
            :disabled="saving || !entry.selectable"
            :aria-label="describeDay(entry)"
            :aria-pressed="entry.date === start"
            :aria-current="entry.date === today ? 'date' : undefined"
            @click="selectStart(entry.date)"
          >
            <time :datetime="entry.date" :class="{ 'month-start': entry.date.endsWith('-01') }">{{ dayLabel(entry.date) }}</time>
            <div v-if="entry.position" class="day-marks" :class="{ later: entry.position.round > 1 }" aria-hidden="true">
              <span v-for="part in entry.parts" :key="part" class="training-day-part" :data-part="part">{{ partLabel(part) }}</span>
              <span v-if="entry.parts.length === 0" class="rest-mark"></span>
            </div>
          </button>
        </section>

        <div class="plan-summary" aria-live="polite" aria-atomic="true">
          <p><strong>{{ isUnchanged ? '目前的开始日期' : '新的开始日期' }}：{{ dateLabel(start, start.slice(0, 4) !== today.slice(0, 4)) }}</strong></p>
          <p v-if="todayPosition">
            今天对应计划的第 {{ todayPosition.day }} 天{{ (partsByDay[todayPosition.day - 1] ?? []).length ? '。' : '，是休息日。' }}
            <template v-if="!isUnchanged && start < today">过去的训练记录不会补填。</template>
          </p>
          <p v-else>这份计划还没开始，到 {{ dateLabel(start) }} 才开始第 1 天。</p>
        </div>
        <div class="cycle-key" aria-label="色带说明">
          <span><i class="first-round"></i>首轮</span>
          <span><i class="even-round"></i>第 2、4…轮</span>
          <span><i class="odd-round"></i>第 3、5…轮</span>
        </div>
      </template>
      <p v-if="error" class="plan-state error" role="alert">{{ error }}</p>
      <div class="plan-actions">
        <button type="button" class="cancel" :disabled="saving" @click="returnToSchedule">取消并返回</button>
        <button type="button" class="save" :disabled="loading || saving || !plan" @click="save">{{ saving ? '正在保存…' : '保存并返回' }}</button>
      </div>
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

.plan-start-content { max-width: 520px; margin-inline: auto; }
h1 { margin: 0 0 14px; font-size: var(--text-title); }
.plan-weekdays, .plan-calendar {
  --calendar-gap: 8px;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  column-gap: var(--calendar-gap);
  padding-inline: 12px;
  text-align: center;
}
.plan-weekdays { margin: 0 0 9px; list-style: none; color: #5c6a61; font-size: var(--text-caption); font-weight: 650; }
.plan-calendar { gap: 9px var(--calendar-gap); padding-block: 10px; border-radius: var(--radius-panel); background: #fff; }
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
.calendar-date:disabled { color: #5c6a61; }
.calendar-date:disabled:not(.planned) { color: #68726b; }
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
time.month-start { color: var(--month-blue); font-weight: 750; }
.calendar-date[aria-current='date'] time { background: var(--training-day-selected); color: #fff; }
.calendar-date[aria-pressed='true']:not([aria-current='date']) time { background: #fff; box-shadow: inset 0 0 0 1.5px var(--training-day-selected); }
.calendar-date[aria-pressed='true'][aria-current='date'] time { box-shadow: 0 0 0 1px #fff, 0 0 0 2px var(--training-day-selected); }
.first-round { --band: color-mix(in srgb, var(--cycle-green) 51%, white); }
.even-round { --band: color-mix(in srgb, var(--cycle-green) 9%, white); }
.odd-round { --band: color-mix(in srgb, var(--cycle-green) 32%, white); }
.calendar-date.planned::before {
  content: '';
  pointer-events: none;
  position: absolute;
  z-index: -1;
  inset: 0 calc(var(--calendar-gap) / -2) auto;
  height: 29px;
  background: var(--band);
}
.calendar-date.week-start::before { inset-inline-start: 0; }
.calendar-date.week-end::before { inset-inline-end: 0; }
.calendar-date.cycle-start::before { inset-inline-start: 1px; border-start-start-radius: 10px; border-end-start-radius: 10px; }
.calendar-date.cycle-end::before { inset-inline-end: 1px; border-start-end-radius: 10px; border-end-end-radius: 10px; }
.day-marks { display: flex; flex-direction: column; gap: 3px; }
.day-marks .training-day-part { border-radius: 5px; }
.day-marks.later .training-day-part { background: color-mix(in srgb, var(--day-part-bg, #e8ece6) 40%, white); }
.rest-mark { width: 12px; height: 2px; align-self: center; margin-block: auto; border-radius: var(--radius-pill); background: #747c77; }
.plan-summary, .plan-state { margin: 12px 2px 0; color: #5c6a61; font-size: var(--text-body); }
.plan-summary p { margin: 0 0 4px; }
.plan-summary strong { color: var(--training-day-selected); }
.plan-state.error { color: #a23736; }
.cycle-key { display: flex; gap: 13px; flex-wrap: wrap; margin: 9px 2px 0; color: #5c6a61; font-size: var(--text-caption); }
.cycle-key span { display: inline-flex; gap: 5px; align-items: center; }
.cycle-key i { width: 17px; height: 9px; border-radius: 4px; background: var(--band); }
.plan-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 18px; }
.plan-actions button { min-height: 44px; padding: 5px 8px; border-radius: var(--radius-pill); font: inherit; font-weight: 650; }
.cancel { background: #fff; border: 1px solid #dce3d9; color: var(--training-day-selected); }
.save { background: var(--training-day-selected); border: 1px solid var(--training-day-selected); color: #fff; }
.plan-actions button:disabled { opacity: 0.55; }
@media (max-width: 385px) {
  .plan-weekdays, .plan-calendar { --calendar-gap: 4px; padding-inline: 6px; }
}
</style>
