import { isExerciseId } from '@/database'
import { getLocalDate, MUSCLE_GROUPS, type MuscleName } from '@/domain/trainingStats'
import {
  WEEKLY_PLAN_SCHEMA_VERSION,
  type WeeklyPlanDraftContent,
  type WeeklyPlanExercise,
  type WeeklyPlanMuscleTarget,
  type WeeklyPlanSchedule,
} from '@/domain/weeklyPlan'
import { supabase } from '@/lib/supabase'
import { normalizeWeeklyPlanSchedule } from '@/services/weeklyPlanSchedule'

interface WeeklyPlanRow {
  id: string
  start_date: string
  is_enabled?: boolean
  schema_version: number
  targets: unknown
  exercises: unknown
  schedule: unknown
  created_at: string
  updated_at: string
}

export interface CloudWeeklyPlan extends WeeklyPlanDraftContent {
  id: string
  name: string
  schemaVersion: number
  isEnabled?: boolean
  createdAt: string
  updatedAt: string
  schedule: WeeklyPlanSchedule
}

const TRACKED_MUSCLES = new Set<MuscleName>(MUSCLE_GROUPS.flatMap((group) => [...group.muscles]))

function normalizeTargets(value: unknown): WeeklyPlanMuscleTarget[] {
  if (!Array.isArray(value)) return []

  const seen = new Set<MuscleName>()

  return value.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return []

    const muscle = 'muscle' in entry ? entry.muscle : undefined
    const targetSets = 'targetSets' in entry ? entry.targetSets : undefined

    if (
      typeof muscle !== 'string' ||
      !TRACKED_MUSCLES.has(muscle as MuscleName) ||
      seen.has(muscle as MuscleName) ||
      typeof targetSets !== 'number' ||
      !Number.isInteger(targetSets) ||
      targetSets < 1
    ) {
      return []
    }

    seen.add(muscle as MuscleName)
    return [{ muscle: muscle as MuscleName, targetSets }]
  })
}

function normalizeExercises(value: unknown): WeeklyPlanExercise[] {
  if (!Array.isArray(value)) return []

  const seen = new Set<string>()

  return value
    .flatMap((entry) => {
      if (!entry || typeof entry !== 'object') return []

      const exerciseId = 'exerciseId' in entry ? entry.exerciseId : undefined
      const plannedSets = 'plannedSets' in entry ? entry.plannedSets : undefined
      const order = 'order' in entry ? entry.order : undefined

      if (
        typeof exerciseId !== 'string' ||
        !isExerciseId(exerciseId) ||
        seen.has(exerciseId) ||
        typeof plannedSets !== 'number' ||
        !Number.isInteger(plannedSets) ||
        plannedSets < 1 ||
        typeof order !== 'number' ||
        !Number.isInteger(order) ||
        order < 0
      ) {
        return []
      }

      seen.add(exerciseId)
      return [
        {
          exerciseId,
          plannedSets,
          order,
        },
      ]
    })
    .sort((left, right) => left.order - right.order)
}

function mapRows(rows: WeeklyPlanRow[]): CloudWeeklyPlan[] {
  return rows.map((row, index) => ({
    id: row.id,
    name: `训练计划${index + 1}`,
    schemaVersion: row.schema_version,
    startDate: row.start_date,
    isEnabled: row.is_enabled,
    targets: normalizeTargets(row.targets),
    exercises: normalizeExercises(row.exercises),
    schedule: normalizeWeeklyPlanSchedule(row.schedule, row.start_date),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }))
}

export async function listWeeklyPlans(userId: string): Promise<CloudWeeklyPlan[]> {
  if (!supabase) throw new Error('尚未配置 Supabase')

  const { data, error } = await supabase
    .from('weekly_plans')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })

  if (error) throw error

  const plans = mapRows((data ?? []) as WeeklyPlanRow[])
  // During rollout only: never infer an active plan when the new flag is false.
  if (plans.length && plans[0]?.isEnabled === undefined) {
    const today = getLocalDate()
    const previous = plans.filter((plan) => plan.startDate <= today).at(-1)
    if (previous) previous.isEnabled = true
  }
  return plans
}

export async function createWeeklyPlan(
  userId: string,
  content: WeeklyPlanDraftContent,
  schedule: WeeklyPlanSchedule,
): Promise<string> {
  if (!supabase) throw new Error('尚未配置 Supabase')

  const { data, error } = await supabase
    .from('weekly_plans')
    .insert({
      user_id: userId,
      is_enabled: false,
      start_date: content.startDate,
      schema_version: WEEKLY_PLAN_SCHEMA_VERSION,
      targets: content.targets,
      exercises: content.exercises,
      schedule,
    })
    .select('id')
    .single()

  if (error?.code === 'PGRST204') throw new Error('云端计划正在升级，请稍后再新建计划。')
  if (error) throw error

  return (data as { id: string }).id
}

export async function updateWeeklyPlan(
  userId: string,
  planId: string,
  content: WeeklyPlanDraftContent,
  schedule: WeeklyPlanSchedule,
): Promise<void> {
  if (!supabase) throw new Error('尚未配置 Supabase')

  const { error } = await supabase
    .from('weekly_plans')
    .update({
      schema_version: WEEKLY_PLAN_SCHEMA_VERSION,
      targets: content.targets,
      exercises: content.exercises,
      schedule,
    })
    .eq('user_id', userId)
    .eq('id', planId)

  if (error) throw error
}

export async function updateWeeklyPlanSchedule(
  userId: string,
  planId: string,
  schedule: WeeklyPlanSchedule,
): Promise<void> {
  if (!supabase) throw new Error('尚未配置 Supabase')

  const { error } = await supabase
    .from('weekly_plans')
    .update({ schedule })
    .eq('user_id', userId)
    .eq('id', planId)

  if (error) throw error
}

export async function setPlanExecution(
  userId: string,
  target: CloudWeeklyPlan,
  running: CloudWeeklyPlan | undefined,
  start: string | null,
): Promise<void> {
  if (!supabase) throw new Error('尚未配置 Supabase')
  const { error } = await supabase.rpc('set_weekly_plan_execution', {
    p_plan: target.id,
    p_start: start,
    p_expected_plan: running?.id ?? null,
    p_expected_version: running?.updatedAt ?? null,
    p_target_version: target.updatedAt,
  })
  if (error) {
    if (error.code === 'PGRST202') throw new Error('云端计划正在升级，请稍后再设置执行状态。')
    if (error.message.includes('PLAN_CHANGED')) {
      throw new Error('计划或执行状态已更新，请返回排期后重新确认。')
    }
    if (error.code === '23505') {
      if (error.message.includes('weekly_plans_user_id_start_date_key')) {
        throw new Error('计划开始日期与另一份计划冲突，请稍后重试。')
      }
      throw new Error('计划启用冲突，请返回排期刷新后重试。')
    }
    if (error.code === '23514') throw new Error('请先为计划安排至少一组动作。')
    throw new Error('无法确认执行状态，请检查网络后返回排期刷新。')
  }
  try {
    localStorage.removeItem('fitness-tracker:today-choice:' + userId)
  } catch {
    // A blocked local preference must not turn a committed switch into a failed one.
  }
}
