<script setup lang="ts">
import { partLabel, type getPlanDays } from '@/services/weeklyPlanSchedule'

defineProps<{
  days: ReturnType<typeof getPlanDays>
  allowRest?: boolean
  disabled?: boolean
}>()
const dayNumber = defineModel<number>({ required: true })
</script>

<template>
  <div class="week">
    <button
      v-for="day in days"
      :key="day.day"
      type="button"
      :aria-label="day.label + (day.sets ? '，' + day.sets + ' 组' : '')"
      :aria-pressed="dayNumber === day.day"
      :class="{ rest: !day.sets }"
      :disabled="disabled || (!allowRest && !day.sets)"
      @click="dayNumber = day.day"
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
</template>

<style scoped>
.week button {
  padding: 0;
  border: 0;
  background: transparent;
  font: inherit;
  font-size: var(--text-body);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.week button:disabled {
  cursor: default;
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

.week button.rest .day {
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
@media (max-width: 390px) {
  .week {
    gap: 2px;
  }
  .day b {
    font-size: var(--text-caption);
  }
}
</style>
