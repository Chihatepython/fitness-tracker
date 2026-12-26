const DAY = 86_400_000
const CYCLE_DAYS = 7

export function planCyclePosition(startDate: string, date: string) {
  const offset = (Date.parse(date) - Date.parse(startDate)) / DAY
  if (!Number.isInteger(offset) || offset < 0) return undefined
  return { day: (offset % CYCLE_DAYS) + 1, round: Math.floor(offset / CYCLE_DAYS) + 1 }
}

export function cycleAnchor(today: string, day: number) {
  return new Date(Date.parse(today) - (day - 1) * DAY).toISOString().slice(0, 10)
}

export function getPlanStartCalendar(today: string, startDate: string) {
  const midnight = Date.parse(today)
  const weekday = (new Date(midnight).getUTCDay() + 6) % 7
  const first = midnight - (weekday + CYCLE_DAYS) * DAY
  return Array.from({ length: 28 }, (_, index) => {
    const date = new Date(first + index * DAY).toISOString().slice(0, 10)
    const position = date < today ? undefined : planCyclePosition(startDate, date)
    return {
      date,
      position,
      beginsCycle: date === today || position?.day === 1,
      endsCycle: position?.day === CYCLE_DAYS,
      beginsWeek: index % 7 === 0,
      endsWeek: index % 7 === 6,
    }
  })
}
