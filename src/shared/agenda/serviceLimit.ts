import { useApi } from '../api/useApi'
import type { PublicStudioInfoDto } from '../api/types'

/** Valor predeterminado de la API mientras se consulta GET /estudio. */
export const DEFAULT_MAX_SERVICES = 2

/** Máximo de servicios por cita nueva, publicado por la API en GET /estudio. */
export function useMaxServicesPerAppointment(): number {
  const studio = useApi<PublicStudioInfoDto>('/estudio')
  const value = studio.data?.max_servicios_cita
  return typeof value === 'number' && value > 0 ? value : DEFAULT_MAX_SERVICES
}

export function serviceLimitText(max: number): string {
  return max === 1
    ? 'Puedes reservar 1 servicio por cita.'
    : `Puedes reservar hasta ${max} servicios por cita.`
}
