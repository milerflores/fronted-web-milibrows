import {
  addDays,
  dateKey,
  format12Hour,
  formatHourMark,
  timeToMinutes,
  todayKey,
} from '../../shared/agenda/dates'
import type { Appointment, AppointmentStatus } from '../../shared/agenda/types'
import { StatusBadge } from './StatusBadge'

const START_HOUR = 9
const END_HOUR = 20
const HOURS = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i)

const weekdayLabel = new Intl.DateTimeFormat('es-PE', { weekday: 'short' })
const fullDayLabel = new Intl.DateTimeFormat('es-PE', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

const cardClasses: Record<AppointmentStatus, string> = {
  confirmada: 'appointment-card--confirmed',
  completada: 'appointment-card--completed',
  cancelada: 'appointment-card--cancelled',
  'no asistió': 'appointment-card--missed',
}

function slotHour(startTime: string): number {
  const hour = Math.floor(timeToMinutes(startTime) / 60)
  return Math.max(START_HOUR, Math.min(END_HOUR, hour))
}

interface CalendarEntry {
  key: string
  appointment: Appointment
  serviceId?: string
  date: string
  startTime: string
  title: string
  subtitle: string
  badgeText?: string
  hasPendingBalance: boolean
}

const serviceBadgeLabels: Record<string, string> = {
  en_proceso: 'En proceso',
  realizado: 'Realizado',
  cancelado: 'Cancelado',
  no_realizado: 'No realizado',
}

export function AgendaCalendar({
  weekStart,
  appointments,
  stylistId,
  onSelect,
}: {
  weekStart: Date
  appointments: Appointment[]
  stylistId?: string
  onSelect: (appointment: Appointment, serviceId?: string) => void
}) {
  const today = todayKey()
  const days = Array.from({ length: 6 }, (_, i) => addDays(weekStart, i))

  const entries: CalendarEntry[] = stylistId
    ? appointments.flatMap((appointment) => {
        const clientName = appointment.client?.name ?? `Cliente ${appointment.clientId}`
        return appointment.services
          .filter((svc) => svc.stylistId === stylistId)
          .map((svc) => ({
            key: `${appointment.id}-${svc.id}`,
            appointment,
            serviceId: svc.id,
            date: appointment.date,
            startTime: svc.startTime,
            title: svc.serviceName,
            subtitle: clientName,
            badgeText: serviceBadgeLabels[svc.result],
            hasPendingBalance: false,
          }))
      })
    : appointments.map((appointment) => {
        const clientName = appointment.client?.name ?? `Cliente ${appointment.clientId}`
        return {
          key: appointment.id,
          appointment,
          date: appointment.date,
          startTime: appointment.startTime,
          title: appointment.stylistName,
          subtitle: clientName,
          hasPendingBalance: appointment.status === 'completada' && appointment.pendingBalance > 0,
        }
      })

  return (
    <section
      aria-label="Calendario semanal de citas"
      className="overflow-hidden rounded-[20px] border border-line bg-white shadow-card"
    >
      <div className="hidden overflow-x-auto lg:block">
        <div className="min-w-[980px]">
          <div className="calendar-columns grid border-b border-line bg-[#FCFBF9]">
            <div className="border-r border-line px-3 py-4 text-xs font-semibold text-stone">
              Hora
            </div>
            {days.map((day) => {
              const key = dateKey(day)
              const isToday = key === today
              return (
                <div
                  key={key}
                  className={`border-r border-line px-3 py-3 text-center last:border-r-0 ${
                    isToday ? 'bg-champagne/30' : ''
                  }`}
                >
                  <span
                    className={`block text-[11px] font-semibold tracking-[.1em] uppercase ${
                      isToday ? 'text-black' : 'text-stone'
                    }`}
                  >
                    {weekdayLabel.format(day).replace('.', '')}
                    {isToday ? ' · Hoy' : ''}
                  </span>
                  <span
                    className={`mt-1 inline-flex size-8 items-center justify-center rounded-full text-sm font-semibold ${
                      isToday ? 'bg-champagne text-black shadow-xs' : 'text-graphite'
                    }`}
                  >
                    {day.getDate()}
                  </span>
                </div>
              )
            })}
          </div>

          <div className="divide-y divide-line">
            {HOURS.map((hour) => (
              <div key={hour} className="calendar-columns grid">
                <div className="border-r border-line bg-[#FCFBF9]/60 px-3 py-3 text-right text-xs font-medium text-stone">
                  {formatHourMark(hour)}
                </div>
                {days.map((day) => {
                  const key = dateKey(day)
                  const isToday = key === today
                  const cellItems = entries
                    .filter((item) => item.date === key && slotHour(item.startTime) === hour)
                    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime))
                  return (
                    <div
                      key={key}
                      className={`flex min-h-[54px] flex-col gap-1.5 border-r border-line p-1.5 last:border-r-0 ${
                        isToday ? 'day-lane--today' : ''
                      }`}
                    >
                      {cellItems.map((entry) => {
                        const { appointment } = entry
                        return (
                          <button
                            key={entry.key}
                            type="button"
                            className={`appointment-card block w-full px-2.5 py-1.5 text-left ${cardClasses[appointment.status]}`}
                            onClick={() => onSelect(appointment, entry.serviceId)}
                            aria-label={`${format12Hour(entry.startTime)}, ${entry.title}, ${appointment.status}${entry.hasPendingBalance ? ', saldo pendiente' : ''}`}
                            title={`${format12Hour(entry.startTime)} · ${entry.title} · ${entry.subtitle}${entry.hasPendingBalance ? ` · Saldo S/ ${appointment.pendingBalance.toFixed(2)}` : ''}`}
                          >
                            <span className="flex items-center justify-between gap-1 text-[11px] font-bold leading-tight opacity-85">
                              <span>{format12Hour(entry.startTime)}</span>
                              {entry.hasPendingBalance && (
                                <span
                                  className="rounded-full bg-[#FAF0EA] px-1.5 py-0.5 text-[10px] font-bold text-caramel-dark"
                                  title={`Saldo pendiente: S/ ${appointment.pendingBalance.toFixed(2)}`}
                                >
                                  Por cobrar
                                </span>
                              )}
                              {!entry.hasPendingBalance && entry.badgeText && (
                                <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] font-bold text-graphite">
                                  {entry.badgeText}
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 block truncate text-xs font-semibold leading-tight">
                              {entry.title}
                            </span>
                            {stylistId && (
                              <span className="mt-0.5 block truncate text-[11px] opacity-80">
                                {entry.subtitle}
                              </span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="divide-y divide-line lg:hidden">
        {days.map((day) => {
          const key = dateKey(day)
          const dayItems = entries
            .filter((item) => item.date === key)
            .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime))
          return (
            <div key={key} className="p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-base font-semibold capitalize">
                  {fullDayLabel.format(day)}
                </h3>
                {key === today && (
                  <span className="rounded-full bg-champagne px-2.5 py-0.5 text-xs font-semibold text-black">
                    Hoy
                  </span>
                )}
              </div>
              {dayItems.length ? (
                <div className="space-y-2">
                  {dayItems.map((entry) => (
                    <button
                      key={entry.key}
                      type="button"
                      className={`appointment-card block w-full px-3 py-2 text-left ${cardClasses[entry.appointment.status]}`}
                      onClick={() => onSelect(entry.appointment, entry.serviceId)}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-sm">{format12Hour(entry.startTime)}</strong>
                        <StatusBadge status={entry.appointment.status} />
                      </div>
                      <p className="mt-1 text-sm font-semibold">{entry.title}</p>
                      {stylistId && <p className="text-xs opacity-80">{entry.subtitle}</p>}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-stone">Sin citas programadas.</p>
              )}
            </div>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-4 border-t border-line bg-[#FCFBF9] px-5 py-3 text-xs text-stone">
        {[
          ['Confirmada', 'bg-champagne text-[#3D2F0A]'],
          ['Completada', 'bg-status-active-bg text-status-active-text'],
          ['Cancelada', 'bg-status-inactive-bg text-status-inactive-text'],
          ['No asistió', 'bg-[#EAE5DF] text-[#57534E]'],
        ].map(([label, cls]) => (
          <span
            key={label}
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${cls}`}
          >
            {label}
          </span>
        ))}
      </div>
    </section>
  )
}
