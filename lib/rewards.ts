export function getFocusReward(minutes: number) {
  const safeMinutes = Math.max(0, Math.min(60, Math.floor(minutes)))
  if (safeMinutes <= 20) return safeMinutes
  return Math.min(50, 20 + Math.floor((safeMinutes - 20) * 0.75))
}
