import { useApi } from '../api/useApi'
import type { PublicStudioInfoDto } from '../api/types'

/** Valores predeterminados de la API mientras se consulta GET /estudio. */
export const DEFAULT_MAX_SERVICES = 2
export const DEFAULT_MIN_HOURS_TO_CHANGE = 4

/** Reglas de reserva publicadas por la API en GET /estudio. */
export function useStudioRules(): { maxServices: number; minHoursToChange: number } {
  const studio = useApi<PublicStudioInfoDto>('/estudio')
  const max = studio.data?.max_servicios_cita
  const hours = studio.data?.horas_minimas_cambio_cita
  return {
    maxServices: typeof max === 'number' && max > 0 ? max : DEFAULT_MAX_SERVICES,
    minHoursToChange: typeof hours === 'number' && hours >= 0 ? hours : DEFAULT_MIN_HOURS_TO_CHANGE,
  }
}

/** Máximo de servicios por cita nueva, publicado por la API en GET /estudio. */
export function useMaxServicesPerAppointment(): number {
  return useStudioRules().maxServices
}

/** Indica si el cliente aún puede cancelar o reprogramar una cita que empieza en `startsAt`. */
export function clientCanChange(startsAt: string, minHours: number, now = Date.now()): boolean {
  return new Date(startsAt).getTime() - now >= minHours * 3_600_000
}

/** "4 horas" o "1 hora". */
export function hoursLabel(hours: number): string {
  return `${hours} ${hours === 1 ? 'hora' : 'horas'}`
}
