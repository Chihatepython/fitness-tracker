<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'

import {
  CALENDAR_WEEKDAYS,
  getCalendarDayAriaLabel,
  type TrainingCalendarDay,
} from '@/domain/trainingStats'

const props = defineProps<{
  days: TrainingCalendarDay[]
  isLoading: boolean
  error: string
}>()

const calendarScroll = ref<HTMLDivElement>()

function formatCalendarDay(calendarDay: TrainingCalendarDay): string {
  if (calendarDay.dayOfMonth !== 1) return String(calendarDay.dayOfMonth)

  return `${Number(calendarDay.date.slice(5, 7))}/1`
}

watch(
  () => [props.isLoading, props.days] as const,
  async ([isLoading]) => {
    if (isLoading) return

    await nextTick()

    const scrollElement = calendarScroll.value
    if (scrollElement) scrollElement.scrollTop = scrollElement.scrollHeight
  },
  { flush: 'post', immediate: true },
)
</script>

<template>
  <section class="dashboard-section training-calendar" aria-labelledby="calendar-title">
    <header class="dashboard-section-heading">
      <h2 id="calendar-title">训练日历</h2>
    </header>

    <div v-if="isLoading || error" class="dashboard-card">
      <p v-if="isLoading" class="calendar-status">正在读取训练记录…</p>
      <p v-else class="calendar-status calendar-error" role="alert">
        {{ error }}
      </p>
    </div>
    <template v-else>
      <ol class="calendar-weekdays" aria-hidden="true">
        <li v-for="weekday in CALENDAR_WEEKDAYS" :key="weekday">{{ weekday }}</li>
      </ol>
      <div class="dashboard-card training-calendar-card">
        <div
          ref="calendarScroll"
          class="calendar-scroll"
          role="region"
          aria-label="可上下滑动的训练日历"
          tabindex="0"
        >
          <ol class="calendar-grid">
            <li
              v-for="calendarDay in days"
              :key="calendarDay.date"
              class="calendar-day"
              :class="{ future: calendarDay.isFuture }"
            >
              <time
                :datetime="calendarDay.date"
                :aria-current="calendarDay.isToday ? 'date' : undefined"
                :aria-label="getCalendarDayAriaLabel(calendarDay)"
              >
                {{ formatCalendarDay(calendarDay) }}
              </time>
              <div class="calendar-day-marks" aria-hidden="true">
                <template v-if="calendarDay.bodyParts.length">
                  <span
                    v-for="part in calendarDay.bodyParts"
                    :key="part"
                    class="training-day-part"
                    :data-part="part"
                  >
                    {{ part === '手臂' ? '臂' : part }}
                  </span>
                </template>
                <span v-else class="calendar-empty"></span>
              </div>
            </li>
          </ol>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.training-calendar {
  --calendar-inset: 12px;
  --calendar-row-height: 76px;
  --calendar-row-gap: 8px;
}

.training-calendar-card {
  padding: 8px var(--calendar-inset);
}

.calendar-weekdays,
.calendar-grid {
  display: grid;
  margin: 0;
  padding: 0;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  list-style: none;
}

.calendar-weekdays {
  align-items: center;
  min-height: 30px;
  margin-bottom: 5px;
  padding-inline: var(--calendar-inset);
  color: #5c6a61;
  font-size: var(--text-caption);
  font-weight: 650;
  text-align: center;
}

.calendar-grid {
  grid-auto-rows: var(--calendar-row-height);
  row-gap: var(--calendar-row-gap);
}

.calendar-scroll {
  height: calc(2 * var(--calendar-row-height) + var(--calendar-row-gap));
  overflow-y: auto;
  scroll-snap-type: y proximity;
  scrollbar-width: none;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
}

.calendar-scroll::-webkit-scrollbar {
  display: none;
}

.calendar-day {
  display: flex;
  min-width: 0;
  align-items: center;
  flex-direction: column;
  gap: 3px;
  padding-block: 3px;
}

.calendar-day:nth-child(7n + 1) {
  scroll-snap-align: start;
}

.calendar-day time {
  display: grid;
  flex-shrink: 0;
  min-width: 28px;
  height: 28px;
  padding-inline: 3px;
  place-items: center;
  border-radius: var(--radius-pill);
  font-size: var(--text-body);
  font-variant-numeric: tabular-nums;
  font-weight: 650;
}

.calendar-day-marks {
  display: flex;
  width: calc(100% - 8px);
  flex: 1;
  flex-direction: column;
  justify-content: center;
  gap: 3px;
}

.calendar-day-marks .training-day-part {
  border-radius: 5px;
}

.calendar-empty {
  display: grid;
  min-height: 18px;
  place-items: center;
  color: #747c77;
}

.calendar-empty::before {
  width: 12px;
  height: 2px;
  border-radius: var(--radius-pill);
  background: currentColor;
  content: '';
}

.calendar-day.future {
  color: #747c77;
}

.calendar-day time[aria-current='date'] {
  background: var(--training-day-selected);
  color: #fff;
}

.calendar-status {
  display: grid;
  min-height: 160px;
  margin: 0;
  place-items: center;
  color: #718078;
  font-size: var(--text-body);
}

.calendar-error {
  color: #a52d2d;
}
</style>
