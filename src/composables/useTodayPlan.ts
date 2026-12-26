import { computed, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'

import { useSupabaseAuth } from '@/composables/useSupabaseAuth'
import { planCyclePosition } from '@/domain/planStartCalendar'
import { getPlanDays } from '@/services/weeklyPlanSchedule'
import { listWeeklyPlans, type CloudWeeklyPlan } from '@/services/weeklyPlans'

export function useTodayPlan(enabled: Readonly<Ref<boolean>>, date: Readonly<Ref<string>>) {
  const { session } = useSupabaseAuth()
  const accountId = computed(() => session.value?.user.id)
  const loadedPlans = ref<{ accountId: string; plans: CloudWeeklyPlan[] }>()
  const loadWarning = ref('')
  const choiceWarning = ref('')
  const warning = computed(() => loadWarning.value || choiceWarning.value)
  let requestId = 0

  async function refresh(): Promise<void> {
    const version = ++requestId
    const userId = accountId.value
    if (loadedPlans.value?.accountId !== userId) loadedPlans.value = undefined
    loadWarning.value = ''
    if (!enabled.value || !userId) return

    try {
      const plans = await listWeeklyPlans(userId)
      if (version !== requestId) return
      loadedPlans.value = { accountId: userId, plans }
    } catch {
      if (version !== requestId) return
      loadWarning.value = loadedPlans.value?.plans.length
        ? '暂时无法刷新云端计划，显示上次读取的安排。'
        : '暂时无法读取云端计划，仍可正常记录训练。'
    }
  }

  function refreshOnVisible(): void {
    if (document.visibilityState === 'visible' && enabled.value) void refresh()
  }

  watch([enabled, accountId], refresh, { immediate: true })
  onMounted(() => {
    window.addEventListener('online', refreshOnVisible)
    document.addEventListener('visibilitychange', refreshOnVisible)
  })
  onBeforeUnmount(() => {
    requestId++
    window.removeEventListener('online', refreshOnVisible)
    document.removeEventListener('visibilitychange', refreshOnVisible)
  })

  const context = computed(() => {
    const result = loadedPlans.value
    if (!enabled.value || !result || result.accountId !== accountId.value) return
    const planFor = (day: string) => result.plans.filter((plan) => plan.startDate <= day).at(-1)
    const plan = planFor(date.value)
    if (!plan) return
    const original = planCyclePosition(plan.startDate, date.value)?.day
    if (!original) return
    const days = getPlanDays(plan)
    const nextDate = new Date(Date.parse(date.value) + 86_400_000).toISOString().slice(0, 10)
    const nextPlan = planFor(nextDate)
    const tomorrow =
      nextPlan && nextPlan.id !== plan.id ? getPlanDays(nextPlan)[0] : days[original % 7]
    return {
      key: 'fitness-tracker:today-choice:' + result.accountId,
      scope: [date.value, plan.id, plan.startDate].join(':'),
      original,
      days,
      tomorrow: tomorrow?.label,
    }
  })

  // 0 = free training, 1–7 = a borrowed slot. Never persist the exercises themselves.
  const choice = ref<number>()
  function applyDay(day: number) {
    const current = context.value
    if (!current) return
    if (day !== current.original && day !== 0 && !current.days[day - 1]?.sets) return
    choice.value = day === current.original ? undefined : day
    choiceWarning.value = ''
    try {
      if (choice.value === undefined) localStorage.removeItem(current.key)
      else localStorage.setItem(current.key, JSON.stringify({ scope: current.scope, day }))
    } catch {
      choiceWarning.value = '本机无法保存选择，刷新后可能需要重新调整。'
    }
  }

  function restoreChoice() {
    const current = context.value
    choice.value = undefined
    choiceWarning.value = ''
    if (!current) return
    try {
      const raw = localStorage.getItem(current.key)
      if (!raw) return
      const saved = JSON.parse(raw)
      if (saved?.scope !== current.scope || !Number.isInteger(saved.day)) {
        localStorage.removeItem(current.key)
      } else if (saved.day === 0 || current.days[saved.day - 1]?.sets) {
        choice.value = saved.day
      } else {
        localStorage.removeItem(current.key)
        choiceWarning.value = '所选训练日已没有动作，已恢复原排期。'
      }
    } catch {
      choiceWarning.value = '无法读取本机选择，已显示原排期。'
    }
  }
  watch(context, restoreChoice, { immediate: true, flush: 'sync' })
  function onStorage(event: StorageEvent) {
    if (event.key === context.value?.key) restoreChoice()
  }
  onMounted(() => window.addEventListener('storage', onStorage))
  onBeforeUnmount(() => window.removeEventListener('storage', onStorage))

  const selection = computed(() => {
    const current = context.value
    if (!current?.days.some((day) => day.sets)) return
    return { ...current, active: choice.value ?? current.original }
  })
  const plannedExercises = computed(() => {
    const selected = selection.value
    return selected?.days[selected.active - 1]?.exercises ?? []
  })
  return { plannedExercises, warning, selection, applyDay }
}

export type TodaySelection = NonNullable<ReturnType<typeof useTodayPlan>['selection']['value']>
