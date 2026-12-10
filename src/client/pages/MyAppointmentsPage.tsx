import { useRef, useState } from 'react'
import { useApi } from '../../shared/api/useApi'
import type { AppointmentDto } from '../../shared/api/types'
import { cancelAppointment, mapAppointment } from '../../shared/agenda/agendaService'
import { formatDateTimeLabel, relativeDaysBadge } from '../../shared/agenda/dates'
import { clientCanChange, hoursLabel, useStudioRules } from '../../shared/agenda/serviceLimit'
import { Drawer, EmptyState, Feedback, ServiceResults } from '../../shared/components/Forms'
import { RescheduleForm } from '../../shared/components/RescheduleDialog'
import type { Appointment, AppointmentStatus } from '../../shared/agenda/types'

const money = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' })

const statusStyles: Record<AppointmentStatus, string> = {
  confirmada: 'bg-champagne text-[#5C4309]',
  completada: 'bg-status-active-bg text-status-active-text',
  cancelada: 'bg-status-inactive-bg text-status-inactive-text',
  'no asistió': 'bg-sand text-stone',
}

export function MyAppointmentsPage({ initialAppointmentId }: { initialAppointmentId?: string }) {
  const query = useApi<AppointmentDto[]>('/citas', true)
  const { minHoursToChange } = useStudioRules()
  const [selectedId, setSelectedId] = useState<string | null>(initialAppointmentId ?? null)
  const [updatedSelection, setUpdatedSelection] = useState<Appointment | null>(null)
  const [mode, setMode] = useState<'detail' | 'reschedule' | 'cancel'>('detail')
  const [showAll, setShowAll] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const saving = useRef(false)
  const appointments = (query.data ?? []).map(mapAppointment)
  const selected =
    updatedSelection?.id === selectedId
      ? updatedSelection
      : (appointments.find((item) => item.id === selectedId) ?? null)
  function setSelected(item: Appointment | null) {
    setSelectedId(item?.id ?? null)
    setUpdatedSelection(item)
  }
  const visible = appointments.filter(
    (item) => showAll || (item.status === 'confirmada' && new Date(item.startsAt) > new Date()),
  )

  async function save() {
    if (!selected || saving.current) return
    setError('')
    saving.current = true
    setBusy(true)
    try {
      const result = await cancelAppointment(selected.id, reason)
      setSelected(result.appointment)
      setMode('detail')
      setNotice('Tu cita se canceló correctamente.')
      query.reload()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo actualizar la cita.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  return (
    <main id="contenido" className="client-container py-12 sm:py-16">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-5">
        <h1 className="font-display text-4xl sm:text-5xl">Mis citas</h1>
        <a href="#reservar" className="api-primary">
          Nueva reserva
        </a>
      </div>
      <div className="mb-6 flex flex-wrap gap-3">
        <button
          className={showAll ? 'api-secondary' : 'api-primary'}
          onClick={() => setShowAll(false)}
        >
          Próximas
        </button>
        <button
          className={showAll ? 'api-primary' : 'api-secondary'}
          onClick={() => setShowAll(true)}
        >
          Todas mis citas
        </button>
      </div>
      <Feedback
        loading={query.loading}
        error={query.error}
        onRetry={query.reload}
        notice={notice}
      />
      <div className="grid auto-rows-fr gap-5 md:grid-cols-2">
        {visible.map((item) => {
          const total = item.services.reduce((sum, service) => sum + service.agreedPrice, 0)
          const countdown =
            item.status === 'confirmada' && new Date(item.startsAt) > new Date()
              ? relativeDaysBadge(item.date)
              : null
          return (
            <article className="api-panel flex h-full flex-col" key={item.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${statusStyles[item.status]}`}
                  >
                    {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                  </span>
                  {countdown && (
                    <span className="inline-flex items-center rounded-full border border-gold/45 bg-ivory px-2.5 py-0.5 text-xs font-semibold text-graphite">
                      {countdown}
                    </span>
                  )}
                </div>
              </div>
              <h2 className="mt-3 font-display text-2xl">
                {formatDateTimeLabel(item.date, item.startTime)}
              </h2>
              <p className="mt-2 text-sm text-stone">Estilista: {item.stylistName}</p>
              <p className="mt-4 text-sm leading-relaxed">
                {item.services.map((service) => service.serviceName).join(' · ')}
              </p>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line/70 pt-4">
                <div className="text-sm">
                  <span className="font-semibold text-graphite">{money.format(total)}</span>
                </div>
                <button
                  className="api-secondary"
                  onClick={() => {
                    setSelected(item)
                    setMode('detail')
                    setError('')
                  }}
                >
                  Ver detalle
                </button>
              </div>
            </article>
          )
        })}
      </div>
      {!query.loading && !query.error && !visible.length && (
        <EmptyState
          title={showAll ? 'Aún no tienes citas registradas' : 'No tienes citas próximas'}
          description={
            showAll
              ? 'Cuando realices tu primera reserva, aquí verás tu historial completo.'
              : 'Agenda tu próxima visita en el horario que mejor se adapte a ti.'
          }
          action={
            <a href="#reservar" className="api-primary">
              Reservar cita
            </a>
          }
        />
      )}
      {selected && (
        <Drawer
          eyebrow={
            mode === 'detail'
              ? undefined
              : (selected.services[0]?.serviceName ??
                formatDateTimeLabel(selected.date, selected.startTime))
          }
          title={
            mode === 'reschedule'
              ? 'Reprogramar cita'
              : mode === 'cancel'
                ? 'Cancelar cita'
                : (selected.services[0]?.serviceName ??
                  formatDateTimeLabel(selected.date, selected.startTime))
          }
          onBack={
            mode === 'detail'
              ? undefined
              : () => {
                  setMode('detail')
                  setError('')
                }
          }
          backLabel="Volver al detalle"
          busy={busy}
          onClose={() => {
            if (!saving.current) setSelected(null)
          }}
        >
          {mode === 'reschedule' ? (
            <RescheduleForm
              appointment={selected}
              onClose={() => setMode('detail')}
              onBusyChange={setBusy}
              onRescheduled={(result) => {
                setSelected(result.appointment)
                setMode('detail')
                setNotice('Tu cita se reprogramó correctamente.')
                query.reload()
              }}
            />
          ) : (
            <>
              <div className="mb-3 flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[selected.status]}`}
                >
                  {selected.status.charAt(0).toUpperCase() + selected.status.slice(1)}
                </span>
              </div>
              <p className="text-sm text-stone">
                {formatDateTimeLabel(selected.date, selected.startTime, { includeYear: true })}
              </p>
              <ServiceResults services={selected.services} />
              {selected.payments.length > 0 && (
                <div className="my-4 rounded-card bg-sand p-4 text-sm">
                  <p className="font-semibold">Pagado: S/ {selected.totalPaid.toFixed(2)}</p>
                </div>
              )}
              {selected.cancellationReason && (
                <p className="my-4 rounded-card bg-sand p-4 text-sm">
                  {selected.cancellationReason}
                </p>
              )}
              {mode === 'cancel' && (
                <label className="my-6 block text-sm font-semibold">
                  Motivo (opcional)
                  <textarea
                    className="api-input mt-2"
                    maxLength={2000}
                    value={reason}
                    disabled={busy}
                    onChange={(event) => setReason(event.target.value)}
                  />
                </label>
              )}
              <Feedback error={error} />
              {selected.status === 'confirmada' &&
                new Date(selected.startsAt) > new Date() &&
                !clientCanChange(selected.startsAt, minHoursToChange) && (
                  <p className="mt-6 rounded-card bg-sand p-4 text-sm">
                    Solo puedes cancelar o reprogramar hasta {hoursLabel(minHoursToChange)} antes de
                    tu cita. Para cualquier cambio, comunícate con el estudio.
                  </p>
                )}
              {selected.status === 'confirmada' &&
                clientCanChange(selected.startsAt, minHoursToChange) && (
                  <div className="mt-6 flex flex-wrap gap-3 border-t border-line pt-5">
                    {mode === 'detail' ? (
                      <>
                        <button
                          className="api-primary"
                          onClick={() => {
                            setMode('reschedule')
                            setError('')
                          }}
                        >
                          Reprogramar
                        </button>
                        <button
                          className="api-secondary"
                          onClick={() => {
                            setMode('cancel')
                            setReason('')
                            setError('')
                          }}
                        >
                          Cancelar cita
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          className="api-primary"
                          disabled={busy}
                          onClick={() => {
                            void save()
                          }}
                        >
                          {busy ? 'Guardando…' : 'Confirmar cancelación'}
                        </button>
                        <button
                          className="api-secondary"
                          disabled={busy}
                          onClick={() => {
                            setMode('detail')
                            setError('')
                          }}
                        >
                          Volver
                        </button>
                      </>
                    )}
                  </div>
                )}
            </>
          )}
        </Drawer>
      )}
    </main>
  )
}
