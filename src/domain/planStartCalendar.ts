const DAY = 86_400_000
const CYCLE_DAYS = 7

export function planCyclePosition(startDate: string, date: string) {
  const offset = (Date.parse(date) - Date.parse(startDate)) / DAY
  if (!Number.isInteger(offset) || offset < 0) return undefined
  return { day: offset % CYCLE_DAYS + 1, round: Math.floor(offset / CYCLE_DAYS) + 1 }
}

export function canChoosePlanStart(date: string, today: string) {
  const offset = (Date.parse(date) - Date.parse(today)) / DAY
  return Number.isInteger(offset) && offset >= 1 - CYCLE_DAYS && offset <= CYCLE_DAYS
}

export function getPlanStartCalendar(today: string, startDate: string) {
  const midnight = Date.parse(today)
  const weekday = (new Date(midnight).getUTCDay() + 6) % 7
  const first = midnight - (weekday + CYCLE_DAYS) * DAY
  return Array.from({ length: 28 }, (_, index) => {
    const date = new Date(first + index * DAY).toISOString().slice(0, 10)
    const position = planCyclePosition(startDate, date)
    return {
      date,
      position,
      selectable: canChoosePlanStart(date, today),
      beginsCycle: position?.day === 1,
      endsCycle: position?.day === CYCLE_DAYS,
      beginsWeek: index % 7 === 0,
      endsWeek: index % 7 === 6,
    }
  })
}
