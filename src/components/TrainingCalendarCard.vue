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
  <section class="dashboard-section" aria-labelledby="calendar-title">
    <header class="dashboard-section-heading">
      <h2 id="calendar-title">训练日历</h2>
    </header>

    <div class="dashboard-card">
      <div class="training-calendar-card">
        <p v-if="isLoading" class="calendar-status">正在读取训练记录…</p>
        <p v-else-if="error" class="calendar-status calendar-error" role="alert">
          {{ error }}
        </p>
        <div v-else>
          <ol class="calendar-weekdays" aria-hidden="true">
            <li v-for="weekday in CALENDAR_WEEKDAYS" :key="weekday">{{ weekday }}</li>
          </ol>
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
                :class="{ today: calendarDay.isToday, future: calendarDay.isFuture }"
              >
                <time
                  :datetime="calendarDay.date"
                  :aria-label="getCalendarDayAriaLabel(calendarDay)"
                >
                  <strong>{{ formatCalendarDay(calendarDay) }}</strong>
                </time>
                <span
                  v-if="calendarDay.bodyPart"
                  class="training-day-part"
                  :data-part="calendarDay.bodyPart"
                >
                  {{ calendarDay.bodyPart === '手臂' ? '臂' : calendarDay.bodyPart }}
                </span>
                <span v-else-if="calendarDay.isFuture" class="calendar-empty">—</span>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.training-calendar-card {
  padding: 12px;
  border: 1px solid #e4e9e1;
  border-radius: var(--radius-card);
  background: #f7f9f5;
  color: #17211a;
}

.calendar-weekdays,
.calendar-grid {
  display: grid;
  margin: 0;
  padding: 0;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
  list-style: none;
}

.calendar-weekdays {
  margin-bottom: 8px;
  color: #718078;
  font-size: var(--text-micro);
  font-weight: 700;
  text-align: center;
}

.calendar-scroll {
  height: 130px;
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
  height: 62px;
  align-items: center;
  flex-direction: column;
  gap: 3px;
  padding: 6px 3px;
  border: 1px solid var(--training-day-tile-edge);
  border-radius: var(--radius-control);
  background: #fff;
  color: #405047;
}

.calendar-day:nth-child(7n + 1) {
  scroll-snap-align: start;
}

.calendar-day time {
  display: block;
}

.calendar-day time strong {
  color: inherit;
  font-size: var(--text-body);
  font-variant-numeric: tabular-nums;
}

.calendar-empty {
  font-size: var(--text-body);
  font-weight: 800;
}

.calendar-day.future {
  border-color: #f0f2ed;
  background: #fafbf8;
  color: #a7afa9;
}

.calendar-day.today {
  box-shadow: inset 0 0 0 2px var(--training-day-selected);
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
