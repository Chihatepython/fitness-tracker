<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { EXERCISE_NAMES, type TrainingSet } from '@/database'
import type { TodayWorkout } from '@/domain/todayWorkout'
import { formatWeight } from '@/domain/trainingStats'

const props = defineProps<{
  workout: TodayWorkout
  trainingSetCount: number
  isLoading: boolean
  error: string
  planWarning?: string
}>()

const emit = defineEmits<{
  editSet: [trainingSet: TrainingSet, groupNumber: number]
  addPlannedSet: [exerciseId: TrainingSet['exerciseId']]
}>()

const expandedExerciseIds = ref(new Set<TrainingSet['exerciseId']>())
const exerciseGroups = computed(() =>
  props.workout.groups.map((group) => {
    const name = EXERCISE_NAMES[group.exerciseId]
    const suffixStart = name.search(/[-－–—（(]/u)

    return {
      ...group,
      name,
      nameMain: suffixStart > 0 ? name.slice(0, suffixStart).trimEnd() : name,
      nameSuffix: suffixStart > 0 ? name.slice(suffixStart) : '',
    }
  }),
)

function isGroupExpanded(exerciseId: TrainingSet['exerciseId']): boolean {
  return expandedExerciseIds.value.has(exerciseId)
}

function toggleGroup(exerciseId: TrainingSet['exerciseId']): void {
  const nextExpandedExerciseIds = new Set(expandedExerciseIds.value)

  if (nextExpandedExerciseIds.has(exerciseId)) {
    nextExpandedExerciseIds.delete(exerciseId)
  } else {
    nextExpandedExerciseIds.add(exerciseId)
  }

  expandedExerciseIds.value = nextExpandedExerciseIds
}

watch(exerciseGroups, (groups) => {
  const availableExerciseIds = new Set(
    groups.filter((group) => group.trainingSets.length).map((group) => group.exerciseId),
  )
  expandedExerciseIds.value = new Set(
    [...expandedExerciseIds.value].filter((exerciseId) => availableExerciseIds.has(exerciseId)),
  )
})
</script>

<template>
  <section class="dashboard-section" aria-labelledby="today-title">
    <header class="dashboard-section-heading">
      <h2 id="today-title">训练明细</h2>
      <slot name="action" />
    </header>

    <div class="dashboard-card">
      <div v-if="!isLoading" class="today-counts">
        <span class="training-count">已训练 <b>{{ trainingSetCount }}</b> 组</span>
        <span v-if="workout.hasPlan" class="training-count plan-progress">
          计划内 <b>{{ workout.completedCount }}</b> / {{ workout.plannedCount }} 组
        </span>
      </div>

      <p v-if="planWarning" class="today-plan-warning" role="status">{{ planWarning }}</p>
      <p v-if="isLoading" class="records-status">正在读取记录…</p>
      <p v-else-if="error" class="records-status records-error" role="alert">
        {{ error }}
      </p>
      <ul v-else-if="exerciseGroups.length" class="record-list">
        <li v-for="group in exerciseGroups" :key="group.exerciseId" class="exercise-group">
          <div class="exercise-summary">
            <span class="exercise-copy">
              <span v-if="group.planned" class="training-count exercise-set-count plan-progress">
                <b>{{ Math.min(group.trainingSets.length, group.planned) }}</b> /
                {{ group.planned }} 组
                <span v-if="group.trainingSets.length > group.planned" class="extra-label">
                  · 加练 {{ group.trainingSets.length - group.planned }}
                </span>
              </span>
              <span v-else class="training-count exercise-set-count">
                <b>{{ group.trainingSets.length }}</b> 组
                <span v-if="workout.hasPlan" class="extra-label">· 计划外</span>
              </span>
              <strong class="exercise-name"
                >{{ group.nameMain }}<br v-if="group.nameSuffix" />{{ group.nameSuffix }}</strong
              >
            </span>

            <button
              v-if="group.trainingSets.length"
              class="exercise-toggle"
              type="button"
              :aria-label="`${isGroupExpanded(group.exerciseId) ? '收起' : '展开'}${group.name}训练组详情`"
              :aria-expanded="isGroupExpanded(group.exerciseId)"
              :aria-controls="`exercise-details-${group.exerciseId}`"
              @click="toggleGroup(group.exerciseId)"
            ></button>

            <span
              class="set-sequence"
              @click="group.trainingSets.length && toggleGroup(group.exerciseId)"
            >
              <span
                v-for="(trainingSet, index) in group.trainingSets"
                :key="trainingSet.id"
                class="set-stack"
                :class="{ 'set-stack--extra': workout.hasPlan && index >= group.planned }"
                :aria-label="trainingSet.bodyWeightKg === undefined
                  ? `${formatWeight(trainingSet.weightKg)}公斤，${trainingSet.reps}次`
                  : `自重${formatWeight(trainingSet.bodyWeightKg)}公斤，负重${formatWeight(trainingSet.weightKg)}公斤，${trainingSet.reps}次`"
              >
                <b>{{ formatWeight(trainingSet.weightKg) }}</b>
                <small>{{ trainingSet.reps }}</small>
              </span>
              <button
                v-for="slot in Math.max(0, group.planned - group.trainingSets.length)"
                :key="`pending-${slot}`"
                class="set-stack set-stack--pending"
                type="button"
                :aria-label="`记录${group.name}计划第${group.trainingSets.length + slot}组`"
                @click.stop="emit('addPlannedSet', group.exerciseId)"
              >
                ＋
              </button>
            </span>
          </div>

          <div
            v-if="group.trainingSets.length"
            v-show="isGroupExpanded(group.exerciseId)"
            :id="`exercise-details-${group.exerciseId}`"
            class="set-details"
          >
            <button
              v-for="(trainingSet, trainingSetIndex) in group.trainingSets"
              :key="trainingSet.id"
              class="set-detail-row"
              type="button"
              aria-haspopup="dialog"
              @click="emit('editSet', trainingSet, trainingSetIndex + 1)"
            >
              <span>第 {{ trainingSetIndex + 1 }} 组</span>
              <span>
                <strong>
                  {{ trainingSet.bodyWeightKg === undefined ? '' : '负重 ' }}{{ formatWeight(trainingSet.weightKg) }}
                  kg × {{ trainingSet.reps }}
                </strong>
                <small v-if="trainingSet.bodyWeightKg !== undefined" class="set-body-weight">
                  自重 {{ formatWeight(trainingSet.bodyWeightKg) }} kg
                </small>
              </span>
              <span class="rir-value">RIR {{ trainingSet.rir }}</span>
              <span class="set-detail-chevron" aria-hidden="true">›</span>
            </button>
          </div>
        </li>
      </ul>
      <div v-else class="records-empty">
        <h3>今天还没有训练记录</h3>
        <p>点击右下角的 + 添加第一组。</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.today-counts {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 12px;
}

.plan-progress,
.plan-progress b {
  color: #37597b;
}

.extra-label {
  color: #785831;
}

.today-plan-warning {
  margin: 8px 0 0;
  color: #785831;
  font-size: var(--text-caption);
}

.records-status,
.records-empty,
.record-list {
  margin-top: 16px;
}

.records-status {
  padding: 24px;
  border: 1px solid #e4e9e1;
  border-radius: var(--radius-card);
  background: #f7f9f5;
  color: #718078;
  text-align: center;
}

.records-error {
  color: #a52d2d;
}

.record-list {
  overflow: hidden;
  margin-bottom: 0;
  padding: 0;
  border: 1px solid #e4e9e1;
  border-radius: var(--radius-card);
  background: #f7f9f5;
  list-style: none;
}

.exercise-group + .exercise-group {
  border-top: 1px solid #edf0ea;
}

.exercise-summary {
  position: relative;
  display: grid;
  width: 100%;
  min-height: 72px;
  grid-template-columns: minmax(126px, 0.9fr) minmax(0, 1.35fr);
  align-items: center;
  gap: 6px;
  padding: 9px 12px;
  border: 0;
  background: transparent;
  color: #17211a;
  text-align: left;
  font: inherit;
}

.exercise-toggle {
  position: absolute;
  inset: 0;
  width: 100%;
  padding: 0;
  border: 0;
  border-radius: inherit;
  background: transparent;
  cursor: pointer;
}

.exercise-toggle:focus-visible {
  outline: 3px solid rgb(70 99 77 / 25%);
  outline-offset: -4px;
}

.exercise-toggle ~ .set-sequence {
  cursor: pointer;
}

.exercise-copy {
  display: flex;
  min-width: 0;
  align-self: stretch;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
}

.exercise-name {
  font-size: var(--text-body);
  line-height: 1.25;
}

.exercise-set-count {
  line-height: 1.15;
}

.set-sequence {
  position: relative;
  z-index: 1;
  display: flex;
  min-width: 0;
  justify-content: flex-end;
  justify-content: safe flex-end;
  gap: 5px;
  overflow-x: auto;
  color: #46634d;
  font-variant-numeric: tabular-nums;
  scrollbar-width: none;
}

.set-sequence::-webkit-scrollbar {
  display: none;
}

.set-stack {
  display: grid;
  width: auto;
  min-width: 31px;
  flex: 0 0 auto;
  place-items: center;
  gap: 2px;
  padding: 4px 3px;
  border-radius: var(--radius-sm);
  background: #e9f0e5;
}

.set-stack--extra {
  background: #f5ebdb;
  color: #785831;
}

.set-stack--pending {
  min-height: 44px;
  border: 1px dashed #8ca7c3;
  background: #e3ecf7;
  color: #37597b;
  font-size: var(--text-control);
  font-weight: 800;
  cursor: pointer;
}

.set-stack b {
  font-size: var(--text-body);
  font-weight: 800;
  white-space: nowrap;
}

.set-stack small {
  width: 100%;
  padding-top: 2px;
  border-top: 1px solid #d9e2d4;
  color: #26352c;
  font-size: var(--text-caption);
  font-weight: 700;
  text-align: center;
}

.set-details {
  padding: 0 12px 10px 18px;
  background: #fff;
}

.set-detail-row {
  display: grid;
  width: 100%;
  min-height: 44px;
  grid-template-columns: 52px minmax(0, 1fr) 55px 10px;
  align-items: center;
  gap: 6px;
  padding: 3px 0;
  border: 0;
  border-top: 1px solid #edf0ea;
  background: transparent;
  color: #718078;
  text-align: left;
  font: inherit;
  font-size: var(--text-body);
  cursor: pointer;
}

.set-detail-row:active {
  background: #f5f8f3;
}

.set-detail-row:focus-visible {
  outline: 3px solid rgb(70 99 77 / 25%);
  outline-offset: -3px;
}

.set-detail-row strong {
  color: #26352c;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.set-body-weight {
  display: block;
  font-size: var(--text-caption);
}

.rir-value {
  min-width: 46px;
  color: #718078;
}

.set-detail-chevron {
  text-align: right;
  font-size: var(--text-control);
}

.records-empty {
  padding: 28px 22px;
  border: 1px dashed #c8d1c5;
  border-radius: var(--radius-card);
  background: #f7f9f5;
  text-align: center;
}

.records-empty h3 {
  margin-bottom: 7px;
  font-size: var(--text-body);
}

.records-empty p {
  margin-bottom: 0;
  color: #718078;
  font-size: var(--text-body);
}

@media (max-width: 390px) {
  .exercise-summary {
    grid-template-columns: 1fr 14px;
  }

  .set-sequence {
    grid-column: 1 / -1;
    grid-row: 2;
    justify-content: flex-start;
  }

  .exercise-toggle {
    grid-column: 2;
    grid-row: 1;
  }

  .set-detail-row {
    grid-template-columns: 48px minmax(0, 1fr) 50px 10px;
  }
}
</style>
