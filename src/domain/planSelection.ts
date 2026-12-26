import type { CloudWeeklyPlan } from '@/services/weeklyPlans'

const key = (userId: string) => 'fitness-tracker:last-plan:' + userId

export function rememberPlan(userId: string, id: string) {
  try {
    localStorage.setItem(key(userId), id)
  } catch {
    // Browsing a plan does not require device storage.
  }
}

export function preferredPlan(userId: string, plans: CloudWeeklyPlan[]) {
  const running = plans.find((plan) => plan.isEnabled)
  if (running) return running
  try {
    const last = localStorage.getItem(key(userId))
    return plans.find((plan) => plan.id === last) ?? plans.at(-1)
  } catch {
    return plans.at(-1)
  }
}
