<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { vSegmentHighlight } from '@/directives/segmentHighlight'
import {
  ARM_REGIONS,
  EQUIPMENT_FILTERS,
  LIBRARY_PARTS,
  filterExerciseLibrary,
  type ArmRegion,
  type EquipmentFilter,
  type LibraryPart,
} from '@/domain/exerciseLibrary'

const selectedPart = ref<LibraryPart>('全部')
const selectedArmRegion = ref<ArmRegion>('全部')
const selectedEquipment = ref<EquipmentFilter>('全部')
const exercises = computed(() =>
  filterExerciseLibrary(selectedPart.value, selectedArmRegion.value, selectedEquipment.value),
)

const dialog = ref<HTMLDialogElement>()
const dialogLabel = ref('动作详情')

async function openExercise(name: string): Promise<void> {
  dialogLabel.value = `${name}详情`
  await nextTick()
  if (dialog.value && !dialog.value.open) dialog.value.showModal()
}
</script>

<template>
  <main class="library-page">
    <header class="library-header">
      <RouterLink :to="{ name: 'profile' }" class="back-link">
        <span class="chevron" aria-hidden="true"></span> 我的
      </RouterLink>
      <h1>动作库</h1>
    </header>

    <div class="library-filters">
      <section class="library-filter" aria-labelledby="library-part-label">
        <h2 id="library-part-label">部位</h2>
        <div
          v-segment-highlight
          class="segmented-control"
          role="group"
          aria-labelledby="library-part-label"
        >
          <button
            v-for="part in LIBRARY_PARTS"
            :key="part"
            type="button"
            :aria-pressed="selectedPart === part"
            @click="selectedPart = part"
          >
            {{ part }}
          </button>
        </div>
        <div
          v-if="selectedPart === '手臂'"
          v-segment-highlight
          class="segmented-control arm-filter"
          role="group"
          aria-label="手臂细分"
        >
          <button
            v-for="region in ARM_REGIONS"
            :key="region"
            type="button"
            :aria-pressed="selectedArmRegion === region"
            @click="selectedArmRegion = region"
          >
            {{ region === '全部' ? '全部手臂' : region }}
          </button>
        </div>
      </section>

      <section class="library-filter" aria-labelledby="library-equipment-label">
        <h2 id="library-equipment-label">器械</h2>
        <div
          v-segment-highlight
          class="segmented-control equipment-filter"
          role="group"
          aria-labelledby="library-equipment-label"
        >
          <button
            v-for="equipment in EQUIPMENT_FILTERS"
            :key="equipment"
            type="button"
            :aria-pressed="selectedEquipment === equipment"
            @click="selectedEquipment = equipment"
          >
            {{ equipment }}
          </button>
        </div>
      </section>
    </div>

    <section class="library-results" aria-label="动作筛选结果">
      <p class="result-count" role="status">{{ exercises.length }} 个动作</p>
      <ul v-if="exercises.length" class="exercise-list">
        <li v-for="exercise in exercises" :key="exercise.id" class="dashboard-card exercise-card">
          <button type="button" class="exercise-opening" @click="openExercise(exercise.name)">
            <span class="exercise-heading">
              <strong>{{ exercise.name }}</strong>
              <span class="exercise-meta">
                {{ exercise.bodyPart }} · {{ exercise.equipment }}
                <span class="chevron" aria-hidden="true"></span>
              </span>
            </span>
            <span class="weights">
              <span
                v-for="[muscle, weight] in exercise.majorWeights"
                :key="muscle"
                class="weight-chip"
                :class="{ primary: weight === 1 }"
              >
                {{ muscle }} <strong>{{ weight }}</strong>
              </span>
            </span>
          </button>
          <details v-if="exercise.minorWeights.length">
            <summary>
              <span>更多权重 · {{ exercise.minorWeights.length }} 项</span>
              <span class="chevron" aria-hidden="true"></span>
            </summary>
            <div class="weights secondary-weights">
              <span
                v-for="[muscle, weight] in exercise.minorWeights"
                :key="muscle"
                class="weight-chip"
              >
                {{ muscle }} <strong>{{ weight }}</strong>
              </span>
            </div>
          </details>
        </li>
      </ul>
      <p v-else class="dashboard-card no-exercises">没有符合当前筛选条件的动作</p>
    </section>

    <dialog
      ref="dialog"
      class="exercise-dialog"
      :aria-label="dialogLabel"
      @click.self="dialog?.close()"
    >
      <div class="dialog-content">
        <button type="button" aria-label="关闭弹窗" @click="dialog?.close()">×</button>
      </div>
    </dialog>
  </main>
</template>

<style scoped>
.library-page {
  width: min(100%, 680px);
  min-height: 100svh;
  margin-inline: auto;
  padding: max(28px, calc(env(safe-area-inset-top, 0px) + 12px))
    max(14px, env(safe-area-inset-right, 0px)) calc(var(--app-tab-bar-clearance) + 20px)
    max(14px, env(safe-area-inset-left, 0px));
}

.library-header {
  display: grid;
  grid-template-columns: 1fr max-content 1fr;
  align-items: center;
  margin-bottom: 10px;
}

.library-header h1 {
  margin: 0;
  font-size: var(--text-title);
  letter-spacing: -0.025em;
}
.back-link {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  justify-self: start;
  gap: 5px;
  padding-inline: 4px 10px;
  color: #46634d;
  font-size: var(--text-body);
  font-weight: 700;
  text-decoration: none;
}

.chevron {
  display: inline-block;
  width: 7px;
  height: 7px;
  flex: none;
  border: solid currentColor;
  border-width: 0 1.5px 1.5px 0;
  transform: rotate(-45deg);
}
.back-link .chevron {
  transform: rotate(135deg);
}
.library-filters {
  display: grid;
  gap: 10px;
  margin-bottom: 12px;
}
.library-filter {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.library-filter h2,
.result-count {
  margin: 0 0 0 3px;
  color: #5c6a61;
  font-size: var(--text-caption);
  font-weight: 650;
}
.arm-filter {
  margin-top: 2px;
}
.equipment-filter {
  grid-template-columns: 1fr 1.45fr repeat(4, 1fr);
}
.equipment-filter > button {
  padding-inline: 2px;
}
.result-count {
  margin-bottom: 8px;
}
.exercise-list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.exercise-card {
  padding: 0;
  overflow: hidden;
  border: 1px solid #dce3d9;
  border-radius: var(--radius-card);
}
.exercise-opening {
  display: grid;
  width: 100%;
  min-height: 54px;
  gap: 7px;
  padding: 11px 12px 9px;
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.exercise-heading {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
}
.exercise-heading strong {
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: var(--text-control);
  font-weight: 750;
}
.exercise-meta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #5c6a61;
  font-size: var(--text-caption);
  white-space: nowrap;
}
.weights {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  min-width: 0;
}
.weights:empty {
  display: none;
}
.weight-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 7px;
  border-radius: var(--radius-sm);
  background: #f3f6f0;
  color: #526259;
  font-size: var(--text-caption);
}
.weight-chip.primary {
  background: #e3ecdf;
}
.weight-chip strong {
  color: var(--training-day-selected);
  font-size: var(--text-body);
  font-weight: 750;
  font-variant-numeric: tabular-nums;
}
.exercise-card details {
  margin-inline: 12px;
  border-top: 1px solid #e3e8e0;
}
.exercise-card summary {
  display: flex;
  min-height: 44px;
  align-items: center;
  justify-content: space-between;
  padding-right: 5px;
  color: #5c6a61;
  font-size: var(--text-caption);
  list-style: none;
  cursor: pointer;
}
.exercise-card summary::-webkit-details-marker {
  display: none;
}
.exercise-card summary .chevron {
  transform: rotate(45deg);
}
.exercise-card details[open] summary .chevron {
  transform: rotate(225deg);
}
.secondary-weights {
  padding-bottom: 11px;
}
.no-exercises {
  color: #5c6a61;
  text-align: center;
}
.exercise-opening:focus-visible,
.exercise-card summary:focus-visible {
  outline: 2px solid var(--training-day-selected);
  outline-offset: -3px;
}

.exercise-dialog {
  width: min(calc(100% - 40px), 380px);
  margin: auto;
  padding: 0;
  border: 0;
  border-radius: var(--radius-modal);
  background: #f8faf5;
  box-shadow: 0 24px 80px rgb(13 31 20 / 30%);
}
.exercise-dialog::backdrop {
  background: rgb(11 22 15 / 55%);
  backdrop-filter: blur(3px);
}
.dialog-content {
  display: flex;
  min-height: 230px;
  justify-content: flex-end;
  padding: 12px;
}
.dialog-content button {
  width: 44px;
  height: 44px;
  padding: 0;
  border: 1px solid #d5ddd1;
  border-radius: var(--radius-circle);
  background: #fff;
  color: #46634d;
  font-size: var(--text-title);
  cursor: pointer;
}
</style>
