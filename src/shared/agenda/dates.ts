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
  return time ? `${label} · ${format12Hour(time)}` : label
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

const weekDayNames: Record<number, string> = {
  1: 'lunes',
  2: 'martes',
  3: 'miércoles',
  4: 'jueves',
  5: 'viernes',
  6: 'sábado',
  7: 'domingo',
}

export function formatStudioDays(days: { dia_semana: number }[] | null | undefined): string {
  if (!days?.length) return ''
  const unique = [...new Set(days.map((d) => d.dia_semana))]
    .filter((d) => d >= 1 && d <= 7)
    .sort((a, b) => a - b)
  if (!unique.length) return ''
  const isContiguous =
    unique.length >= 3 && unique.every((day, idx) => idx === 0 || day === unique[idx - 1] + 1)
  if (isContiguous) {
    return `${weekDayNames[unique[0]]} a ${weekDayNames[unique[unique.length - 1]]}`
  }
  const names = unique.map((d) => weekDayNames[d])
  if (names.length === 1) return names[0]
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`
}

/** "14:00" -> "2:00 p. m."; "09:30" -> "9:30 a. m." */
export function format12Hour(hhmm: string): string {
  const [hStr, mStr] = hhmm.slice(0, 5).split(':')
  const h = Number(hStr)
  const m = Number(mStr)
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm
  const period = h >= 12 ? 'p. m.' : 'a. m.'
  const hour12 = h % 12 || 12
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`
}

/** Rango legible: "2:00 p. m. – 3:30 p. m.". */
export function format12HourRange(start: string, end: string): string {
  return `${format12Hour(start)} – ${format12Hour(end)}`
}

/** Etiqueta compacta de hora en punto para ejes de calendario: 14 -> "2 p. m.". */
export function formatHourMark(hour: number): string {
  return `${hour % 12 || 12} ${hour >= 12 && hour < 24 ? 'p. m.' : 'a. m.'}`
}

export function formatStudioScheduleSummary(
  rows: { dia_semana: number; hora_inicio: string; hora_fin: string }[] | null | undefined,
): string {
  if (!rows?.length) return ''
  const daysText = formatStudioDays(rows)
  if (!daysText) return ''
  const capitalizedDays = daysText.charAt(0).toUpperCase() + daysText.slice(1)
  const starts = rows.map((r) => r.hora_inicio.slice(0, 5)).sort()
  const ends = rows.map((r) => r.hora_fin.slice(0, 5)).sort()
  const earliest = starts[0]
  const latest = ends[ends.length - 1]
  return `${capitalizedDays} · ${format12Hour(earliest)} – ${format12Hour(latest)}`
}

/** Duración legible: "45 min", "1 h" o "1 h 30 min". */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `${hours} h ${rest} min` : `${hours} h`
}
