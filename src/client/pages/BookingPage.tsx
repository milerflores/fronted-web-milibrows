import { useState } from 'react'
import { saveAppointment } from '../../shared/agenda/agendaService'
import { endTime, formatDateTimeLabel } from '../../shared/agenda/dates'
import { useAuth } from '../../shared/agenda/useAuth'
import type { Appointment } from '../../shared/agenda/types'
import { BookingForm } from '../../shared/components/BookingForm'
import { ServiceResults } from '../../shared/components/Forms'

const money = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' })

export function BookingPage({
  initialServiceId,
  onRequireAuth,
}: {
  initialServiceId?: string
  onRequireAuth: () => void
}) {
  const { session } = useAuth()
  const [confirmation, setConfirmation] = useState<{
    appointment: Appointment
    accountId: string
  } | null>(null)
  const created =
    confirmation && confirmation.accountId === session?.id ? confirmation.appointment : null
  const createdDuration = created
    ? created.services.reduce((sum, item) => sum + item.agreedDuration, 0)
    : 0
  const createdTotal = created
    ? created.services.reduce((sum, item) => sum + item.agreedPrice, 0)
    : 0

  return (
    <main id="booking-content" className="client-container py-12 sm:py-16">
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl sm:text-5xl">
              {created ? 'Tu cita está confirmada' : 'Reserva tu próxima visita'}
            </h1>
            <p className="mt-2 text-sm text-stone">
              {created
                ? 'Te esperamos en MiliBrows Studio. Puedes gestionar tu reserva cuando lo necesites.'
                : 'Elige tus servicios, fecha, hora y estilista en menos de un minuto.'}
            </p>
          </div>
          <ol
            aria-label="Pasos de la reserva"
            className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold"
          >
            <li
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 ${
                !created ? 'bg-champagne text-black' : 'text-sage-dark'
              }`}
            >
              <span>1.</span>
              <span>Servicios y horario</span>
            </li>
            <span aria-hidden="true" className="text-stone/60">
              →
            </span>
            <li
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 ${
                created ? 'bg-status-active-bg text-status-active-text' : 'text-stone'
              }`}
            >
              <span>2.</span>
              <span>Confirmación</span>
            </li>
          </ol>
        </div>
        <div className="api-panel mt-8">
          {created ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-sage/25 bg-[#EEF3E8] p-5">
                <div
                  aria-hidden="true"
                  className="grid size-12 shrink-0 place-items-center rounded-full bg-sage-dark text-ivory shadow-sm"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="size-6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold tracking-wide text-sage-dark uppercase">
                    Reserva confirmada · Cita #{created.id}
                  </p>
                  <p className="mt-1 font-display text-xl text-graphite sm:text-2xl">
                    {formatDateTimeLabel(created.date, created.startTime, { includeYear: true })}
                    {createdDuration > 0 ? `–${endTime(created.startTime, createdDuration)}` : ''}
                  </p>
                </div>
              </div>
              <dl className="grid gap-4 rounded-2xl bg-sand/70 p-5 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-semibold text-stone">Estilista</dt>
                  <dd className="mt-1 font-semibold text-graphite">{created.stylistName}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-stone">Duración y total estimado</dt>
                  <dd className="mt-1 font-semibold text-graphite">
                    {createdDuration} min · {money.format(createdTotal)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-stone">Ubicación</dt>
                  <dd className="mt-1 text-graphite">Jirón Alberto Montellanos 289, Lima</dd>
                </div>
              </dl>
              <div>
                <h2 className="font-display text-lg font-semibold">Detalle de servicios</h2>
                <ServiceResults services={created.services} />
              </div>
              <div className="flex flex-wrap gap-3 pt-2">
                <a className="api-primary" href={`#mis-citas/${created.id}`}>
                  Ver mi cita
                </a>
                <a className="api-secondary" href="#mi-inicio">
                  Ir a mi inicio
                </a>
                <button
                  type="button"
                  className="api-secondary"
                  onClick={() => setConfirmation(null)}
                >
                  Reservar otra cita
                </button>
              </div>
            </div>
          ) : (
            <BookingForm
              initialServiceId={initialServiceId}
              signedIn={session?.role === 'cliente'}
              onRequireAuth={onRequireAuth}
              onSave={async (input) => {
                setConfirmation({
                  appointment: (await saveAppointment(input)).appointment,
                  accountId: session?.id ?? '',
                })
              }}
            />
          )}
        </div>
      </div>
    </main>
  )
}
