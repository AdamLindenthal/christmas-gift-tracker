export const FIRST_TRACKING_YEAR = 2025

export function getCurrentTrackingYear() {
  return Number(new Intl.DateTimeFormat('en', {
    timeZone: 'Europe/Prague',
    year: 'numeric',
  }).format(new Date()))
}

export function parseTrackingYear(value: string | null, currentYear = getCurrentTrackingYear()) {
  if (value === null) return currentYear
  if (!/^\d{4}$/.test(value)) return null

  const year = Number(value)
  return year >= FIRST_TRACKING_YEAR && year <= currentYear ? year : null
}
