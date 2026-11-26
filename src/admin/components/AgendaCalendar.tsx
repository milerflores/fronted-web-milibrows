import { addDays, dateKey, timeToMinutes, todayKey } from '../../shared/agenda/dates'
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

function appointmentHour(appointment: Appointment): number {
  const hour = Math.floor(timeToMinutes(appointment.startTime) / 60)
  return Math.max(START_HOUR, Math.min(END_HOUR, hour))
}

export function AgendaCalendar({
  weekStart,
  appointments,
  onSelect,
}: {
  weekStart: Date
  appointments: Appointment[]
  onSelect: (appointment: Appointment) => void
}) {
  const today = todayKey()
  const days = Array.from({ length: 6 }, (_, i) => addDays(weekStart, i))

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
                  {String(hour).padStart(2, '0')}:00
                </div>
                {days.map((day) => {
                  const key = dateKey(day)
                  const isToday = key === today
                  const cellItems = appointments
                    .filter((item) => item.date === key && appointmentHour(item) === hour)
                    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime))
                  return (
                    <div
                      key={key}
                      className={`flex min-h-[54px] flex-col gap-1.5 border-r border-line p-1.5 last:border-r-0 ${
                        isToday ? 'day-lane--today' : ''
                      }`}
                    >
                      {cellItems.map((appointment) => {
                        const clientName =
                          appointment.client?.name ?? `Cliente ${appointment.clientId}`
                        const hasPendingBalance =
                          appointment.status === 'completada' && appointment.pendingBalance > 0
                        return (
                          <button
                            key={appointment.id}
                            type="button"
                            className={`appointment-card block w-full px-2.5 py-1.5 text-left ${cardClasses[appointment.status]}`}
                            onClick={() => onSelect(appointment)}
                            aria-label={`${appointment.startTime}, ${appointment.stylistName}, ${appointment.status}${hasPendingBalance ? ', saldo pendiente' : ''}`}
                            title={`${appointment.startTime} · ${appointment.stylistName} · ${clientName}${hasPendingBalance ? ` · Saldo S/ ${appointment.pendingBalance.toFixed(2)}` : ''}`}
                          >
                            <span className="flex items-center justify-between gap-1 text-[11px] font-bold leading-tight opacity-85">
                              <span>{appointment.startTime}</span>
                              {hasPendingBalance && (
                                <span
                                  className="rounded-full bg-[#FAF0EA] px-1.5 py-0.5 text-[10px] font-bold text-caramel-dark"
                                  title={`Saldo pendiente: S/ ${appointment.pendingBalance.toFixed(2)}`}
                                >
                                  Por cobrar
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 block truncate text-xs font-semibold leading-tight">
                              {appointment.stylistName}
                            </span>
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
          const dayItems = appointments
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
                  {dayItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`appointment-card block w-full px-3 py-2 text-left ${cardClasses[item.status]}`}
                      onClick={() => onSelect(item)}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-sm">{item.startTime}</strong>
                        <StatusBadge status={item.status} />
                      </div>
                      <p className="mt-1 text-sm font-semibold">{item.stylistName}</p>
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
