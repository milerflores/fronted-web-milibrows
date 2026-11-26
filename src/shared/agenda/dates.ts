export function addDays(date: Date, days: number): Date {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

export function startOfWeek(date: Date): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  return addDays(result, -((result.getDay() + 6) % 7))
}

export function dateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function dateFromKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function timeToMinutes(time: string): number {
  const [hour, minute] = time.split(':').map(Number)
  return hour * 60 + minute
}

export function endTime(startTime: string, duration: number): string {
  const total = timeToMinutes(startTime) + duration
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

const studioParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Lima',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export function studioDateTime(value: string | Date) {
  const parts = Object.fromEntries(
    studioParts.formatToParts(new Date(value)).map((part) => [part.type, part.value]),
  )
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  }
}

export function todayKey() {
  return studioDateTime(new Date()).date
}
export function appointmentIso(date: string, time: string) {
  return `${date}T${time}:00-05:00`
}

const shortDateFormatter = new Intl.DateTimeFormat('es-PE', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

const fullDateFormatter = new Intl.DateTimeFormat('es-PE', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

function cleanFormattedDate(value: string): string {
  const cleaned = value.replace(/\./g, '').replace(/,\s*/g, ' ').replace(/\s+/g, ' ').trim()
  return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : value
}

export function formatHumanDate(
  key: string,
  options: { relative?: boolean; includeYear?: boolean } = {},
): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return key
  const { relative = true, includeYear = false } = options
  if (relative) {
    const today = todayKey()
    if (key === today) return 'Hoy'
    const base = dateFromKey(today)
    if (key === dateKey(addDays(base, 1))) return 'Mañana'
    if (key === dateKey(addDays(base, -1))) return 'Ayer'
  }
  const parsed = dateFromKey(key)
  const formatter = includeYear ? fullDateFormatter : shortDateFormatter
  return cleanFormattedDate(formatter.format(parsed))
}

export function formatDateTimeLabel(
  date: string,
  time?: string,
  options?: { relative?: boolean; includeYear?: boolean },
): string {
  const label = formatHumanDate(date, options)
  return time ? `${label} · ${time}` : label
}

export function relativeDaysBadge(date: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const today = dateFromKey(todayKey())
  const target = dateFromKey(date)
  const diff = Math.round((target.getTime() - today.getTime()) / 86_400_000)
  if (diff === 0) return 'Hoy'
  if (diff === 1) return 'Mañana'
  if (diff > 1 && diff <= 14) return `En ${diff} días`
  return null
}
