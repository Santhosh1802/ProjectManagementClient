export function formatDurationMinutes(totalMinutes?: number | null): string {
  const safe = Math.max(0, Math.round(totalMinutes ?? 0))
  const hours = Math.floor(safe / 60)
  const mins = safe % 60
  if (hours === 0) return `${mins}m`
  if (mins === 0) return `${hours}h`
  return `${hours}h ${mins}m`
}

export function formatElapsedSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  const secs = safe % 60
  return [hours, mins, secs].map((n) => String(n).padStart(2, "0")).join(":")
}

export function formatCurrency(
  amount?: number | null,
  currency = "USD"
): string {
  const safeAmount = amount ?? 0
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeAmount)
  } catch {
    return `${currency || "USD"} ${safeAmount.toFixed(2)}`
  }
}

export function formatHours(hours?: number | null): string {
  if (hours === null || hours === undefined || Number.isNaN(hours)) {
    return "0h"
  }
  const rounded = Math.round(hours * 100) / 100
  return `${rounded}h`
}

export function getWeekStartIso(date = new Date()): string {
  const utc = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  )
  const day = utc.getUTCDay() // 0 = Sun, 1 = Mon, ...
  const diffToMonday = day === 0 ? -6 : 1 - day
  utc.setUTCDate(utc.getUTCDate() + diffToMonday)
  return utc.toISOString().slice(0, 10)
}

export function shiftWeekIso(weekStartIso: string, deltaWeeks: number): string {
  const [y, m, d] = weekStartIso.split("-").map(Number)
  const utc = new Date(Date.UTC(y, m - 1, d + deltaWeeks * 7))
  return utc.toISOString().slice(0, 10)
}

export interface WeekDayColumn {
  isoDate: string
  shortLabel: string
  dayNumber: string
}

const SHORT_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

export function getWeekDays(weekStartIso: string): WeekDayColumn[] {
  const [y, m, d] = weekStartIso.split("-").map(Number)
  return SHORT_DAYS.map((shortLabel, idx) => {
    const dt = new Date(Date.UTC(y, m - 1, d + idx))
    return {
      isoDate: dt.toISOString().slice(0, 10),
      shortLabel,
      dayNumber: String(dt.getUTCDate()).padStart(2, "0"),
    }
  })
}

export function formatWeekRangeLabel(weekStartIso: string): string {
  const [y, m, d] = weekStartIso.split("-").map(Number)
  const start = new Date(Date.UTC(y, m - 1, d))
  const end = new Date(Date.UTC(y, m - 1, d + 6))
  const fmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  })
  return `${fmt.format(start)} – ${fmt.format(end)}, ${end.getUTCFullYear()}`
}
