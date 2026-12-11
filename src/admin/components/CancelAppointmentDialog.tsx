import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { dateFromKey, endTime, format12HourRange } from '../../shared/agenda/dates'
import { AgendaOperationError, cancelAppointment } from '../../shared/agenda/agendaService'
import type { AgendaData, Appointment, CreatedAppointment, Actor } from '../../shared/agenda/types'
import { Drawer } from '../../shared/components/Forms'

const fullDate = new Intl.DateTimeFormat('es-PE', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

interface CancelAppointmentFormProps {
  appointment: Appointment
  data: AgendaData | null
  onClose: () => void
  onCancelled: (result: CreatedAppointment) => void
  onBusyChange?: (busy: boolean) => void
}

export function CancelAppointmentForm({
  appointment,
  data,
  onClose,
  onCancelled,
  onBusyChange,
}: CancelAppointmentFormProps) {
  const savingRef = useRef(false)
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState('')
  const [generalError, setGeneralError] = useState('')
  const [saving, setSaving] = useState(false)

  const client =
    appointment.client ?? data?.clients.find((item) => item.id === appointment.clientId)
  const stylist = data?.stylists.find((item) => item.id === appointment.stylistId)
  const duration = appointment.services.reduce((sum, service) => sum + service.agreedDuration, 0)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (savingRef.current) return
    setReasonError('')
    setGeneralError('')
    if (!reason.trim()) {
      setReasonError('Escribe el motivo de cancelación.')
      return
    }

    savingRef.current = true
    setSaving(true)
    onBusyChange?.(true)
    try {
      const result = await cancelAppointment(appointment.id, reason)
      onCancelled(result)
    } catch (cause) {
      if (cause instanceof AgendaOperationError && cause.field === 'reason')
        setReasonError(cause.message)
      else
        setGeneralError(
          cause instanceof Error ? cause.message : 'No se pudo cancelar la cita. Intenta de nuevo.',
        )
      savingRef.current = false
      setSaving(false)
      onBusyChange?.(false)
    }
  }

  return (
    <form noValidate onSubmit={submit} aria-busy={saving} className="space-y-5">
      <p className="text-sm text-stone">
        Confirma que deseas cancelar esta cita. La reserva quedará visible con su motivo.
      </p>
      <div className="rounded-card border border-line bg-ivory p-4 text-sm">
        <p className="font-semibold">{client?.name ?? `Cliente ${appointment.clientId}`}</p>
        <p className="mt-1 text-stone">{fullDate.format(dateFromKey(appointment.date))}</p>
        <p className="mt-1 text-stone">
          {format12HourRange(appointment.startTime, endTime(appointment.startTime, duration))} ·{' '}
          {stylist?.name ?? appointment.stylistName}
        </p>
        <ul className="mt-3 list-inside list-disc border-t border-line pt-3 text-stone">
          {appointment.services.map((service) => (
            <li key={service.id}>
              {service.serviceName} · {service.agreedDuration} min
            </li>
          ))}
        </ul>
      </div>
      <div>
        <label className="block text-sm font-semibold" htmlFor="cancellation-reason">
          Motivo de cancelación *
        </label>
        <textarea
          id="cancellation-reason"
          className="api-input mt-2 min-h-28 resize-y"
          value={reason}
          maxLength={500}
          disabled={saving}
          aria-invalid={!!reasonError}
          aria-describedby={reasonError ? 'cancellation-reason-error' : undefined}
          onChange={(event) => {
            setReason(event.target.value)
            setReasonError('')
          }}
          placeholder="Explica brevemente el motivo"
        />
        {reasonError && (
          <p id="cancellation-reason-error" role="alert" className="field-error">
            {reasonError}
          </p>
        )}
      </div>
      {generalError && (
        <p role="alert" className="rounded-lg bg-[#FAF0EA] px-3 py-2 text-sm text-caramel-dark">
          {generalError}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3 pt-2">
        <button
          type="submit"
          className="rounded-full bg-caramel-dark px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-caramel disabled:cursor-wait disabled:opacity-60"
          disabled={saving}
        >
          {saving ? 'Cancelando…' : 'Confirmar cancelación'}
        </button>
        <button type="button" className="api-secondary" disabled={saving} onClick={onClose}>
          Volver
        </button>
      </div>
    </form>
  )
}

interface CancelAppointmentDialogProps {
  appointment: Appointment
  data: AgendaData
  actor: Actor
  onClose: () => void
  onCancelled: (result: CreatedAppointment) => void
}

export function CancelAppointmentDialog({
  appointment,
  data,
  onClose,
  onCancelled,
}: CancelAppointmentDialogProps) {
  const [busy, setBusy] = useState(false)
  return (
    <Drawer
      eyebrow={`Cita ${appointment.id.toUpperCase()}`}
      title="Cancelar cita"
      busy={busy}
      onClose={onClose}
    >
      <CancelAppointmentForm
        appointment={appointment}
        data={data}
        onClose={onClose}
        onCancelled={onCancelled}
        onBusyChange={setBusy}
      />
    </Drawer>
  )
}
