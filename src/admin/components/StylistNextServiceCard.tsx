import { useState } from 'react'
import { resource } from '../../shared/api/http'
import type { AppointmentDto } from '../../shared/api/types'
import { mapAppointment } from '../../shared/agenda/agendaService'
import {
  endTime,
  format12HourRange,
  formatHumanDate,
  timeToMinutes,
  todayKey,
} from '../../shared/agenda/dates'
import type {
  Appointment,
  AppointmentService,
  CreatedAppointment,
} from '../../shared/agenda/types'
import { Drawer, Feedback } from '../../shared/components/Forms'

type ServiceAction = 'iniciar' | 'terminar' | 'reiniciar'

interface NextServiceEntry {
  appointment: Appointment
  service: AppointmentService
}

const actionMeta: Record<
  ServiceAction,
  {
    targetState: 'en_proceso' | 'realizado' | 'pendiente'
    title: string
    question: (svc: AppointmentService, clientName: string) => string
    confirmLabel: string
    busyLabel: string
    successMessage: (svc: AppointmentService, completedAppointment: boolean) => string
  }
> = {
  iniciar: {
    targetState: 'en_proceso',
    title: 'Iniciar atención',
    question: (svc, clientName) =>
      `¿Confirmas que deseas iniciar "${svc.serviceName}" para ${clientName}?`,
    confirmLabel: 'Sí, iniciar atención',
    busyLabel: 'Iniciando…',
    successMessage: (svc) => `Servicio "${svc.serviceName}" iniciado.`,
  },
  terminar: {
    targetState: 'realizado',
    title: 'Terminar atención',
    question: (svc, clientName) =>
      `¿Confirmas que terminaste "${svc.serviceName}" para ${clientName}?`,
    confirmLabel: 'Sí, terminar atención',
    busyLabel: 'Finalizando…',
    successMessage: (svc, completed) =>
      completed
        ? `Servicio "${svc.serviceName}" terminado. La cita pasó automáticamente a completada.`
        : `Servicio "${svc.serviceName}" marcado como realizado.`,
  },
  reiniciar: {
    targetState: 'pendiente',
    title: 'Reiniciar atención',
    question: (svc, clientName) =>
      `¿Confirmas que deseas reiniciar "${svc.serviceName}" para ${clientName}?`,
    confirmLabel: 'Sí, reiniciar',
    busyLabel: 'Reiniciando…',
    successMessage: (svc) => `Servicio "${svc.serviceName}" reiniciado a pendiente.`,
  },
}

export function ServiceStateConfirmModal({
  appointmentId,
  service,
  clientName,
  action,
  onClose,
  onDone,
}: {
  appointmentId: string
  service: AppointmentService
  clientName: string
  action: ServiceAction
  onClose: () => void
  onDone: (updated: Appointment, message: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const meta = actionMeta[action]

  async function confirm() {
    setBusy(true)
    setError('')
    try {
      const dto = await resource<AppointmentDto>(
        `/citas/${appointmentId}/servicios/${service.id}`,
        'PATCH',
        { estado_servicio: meta.targetState },
      )
      const mapped = mapAppointment(dto)
      onDone(mapped, meta.successMessage(service, mapped.status === 'completada'))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo actualizar el servicio.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Drawer title={meta.title} busy={busy} onClose={onClose}>
      <p className="text-sm leading-relaxed text-stone">{meta.question(service, clientName)}</p>
      <div className="mt-4">
        <Feedback error={error} />
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className="api-primary" disabled={busy} onClick={() => void confirm()}>
          {busy ? meta.busyLabel : meta.confirmLabel}
        </button>
        <button type="button" className="api-secondary" disabled={busy} onClick={onClose}>
          Cancelar
        </button>
      </div>
    </Drawer>
  )
}

function findNextStylistService(
  appointments: Appointment[],
  stylistId: string,
): NextServiceEntry | null {
  const today = todayKey()
  const candidates: NextServiceEntry[] = []

  for (const appointment of appointments) {
    if (appointment.status !== 'confirmada') continue
    for (const service of appointment.services) {
      if (service.stylistId !== stylistId) continue
      if (service.result !== 'en_proceso' && service.result !== 'pendiente') continue
      candidates.push({ appointment, service })
    }
  }

  const inProgress = candidates
    .filter((entry) => entry.service.result === 'en_proceso')
    .sort(
      (a, b) =>
        a.appointment.date.localeCompare(b.appointment.date) ||
        timeToMinutes(a.service.startTime) - timeToMinutes(b.service.startTime),
    )
  if (inProgress.length > 0) return inProgress[0]

  const upcomingPending = candidates
    .filter((entry) => entry.service.result === 'pendiente' && entry.appointment.date >= today)
    .sort(
      (a, b) =>
        a.appointment.date.localeCompare(b.appointment.date) ||
        timeToMinutes(a.service.startTime) - timeToMinutes(b.service.startTime),
    )
  if (upcomingPending.length > 0) return upcomingPending[0]

  const anyPending = candidates
    .filter((entry) => entry.service.result === 'pendiente')
    .sort(
      (a, b) =>
        a.appointment.date.localeCompare(b.appointment.date) ||
        timeToMinutes(a.service.startTime) - timeToMinutes(b.service.startTime),
    )
  return anyPending[0] ?? null
}

export function StylistNextServiceCard({
  appointments,
  stylistId,
  onSelectAppointment,
  onUpdated,
}: {
  appointments: Appointment[]
  stylistId: string
  onSelectAppointment: (appointment: Appointment, serviceId?: string) => void
  onUpdated: (result: CreatedAppointment, msg: string) => void
}) {
  const [confirmAction, setConfirmAction] = useState<ServiceAction | null>(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const entry = findNextStylistService(appointments, stylistId)

  if (!entry) return null

  const { appointment, service } = entry
  const clientName = appointment.client?.name ?? `Cliente ${appointment.clientId}`
  const isInProgress = service.result === 'en_proceso'
  const activeMeta = confirmAction ? actionMeta[confirmAction] : null

  async function confirmInlineAction() {
    if (!confirmAction || !activeMeta || busy) return
    setBusy(true)
    setActionError('')
    try {
      const dto = await resource<AppointmentDto>(
        `/citas/${appointment.id}/servicios/${service.id}`,
        'PATCH',
        { estado_servicio: activeMeta.targetState },
      )
      const mapped = mapAppointment(dto)
      setConfirmAction(null)
      onUpdated(
        { appointment: mapped },
        activeMeta.successMessage(service, mapped.status === 'completada'),
      )
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'No se pudo actualizar el servicio.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      aria-label={isInProgress ? 'Atención en proceso' : 'Próxima atención'}
      className="relative overflow-hidden rounded-[22px] border border-[#B8C4A6] bg-[#E8EFE0] p-6 text-graphite shadow-card sm:p-7"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-bold tracking-[.08em] uppercase ${
                isInProgress ? 'bg-[#4E5A3C] text-ivory' : 'bg-[#666B54] text-ivory'
              }`}
            >
              {isInProgress && (
                <span aria-hidden="true" className="size-2 rounded-full bg-champagne" />
              )}
              {isInProgress ? 'Atención en proceso' : 'Próxima atención'}
            </span>
            <span className="text-xs font-semibold text-[#484D3D]">
              {service.agreedDuration} min
            </span>
          </div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-black sm:text-3xl">
            {service.serviceName}
          </h2>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-[#484D3D]">
            <span className="font-semibold text-[#2E3524]">
              {formatHumanDate(appointment.date)} ·{' '}
              {format12HourRange(
                service.startTime,
                endTime(service.startTime, service.agreedDuration),
              )}
            </span>
            <span aria-hidden="true" className="hidden text-[#94A181] sm:inline">
              •
            </span>
            <span>
              Clienta: <strong className="font-semibold text-black">{clientName}</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
          {!isInProgress ? (
            <button
              type="button"
              disabled={busy}
              className="inline-flex cursor-pointer items-center justify-center rounded-full bg-[#4E5A3C] px-5 py-2.5 text-sm font-semibold text-ivory transition hover:bg-[#3F4930] disabled:opacity-50"
              onClick={() => {
                setActionError('')
                setConfirmAction('iniciar')
              }}
            >
              Iniciar atención
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={busy}
                className="inline-flex cursor-pointer items-center justify-center rounded-full bg-[#4E5A3C] px-5 py-2.5 text-sm font-semibold text-ivory transition hover:bg-[#3F4930] disabled:opacity-50"
                onClick={() => {
                  setActionError('')
                  setConfirmAction('terminar')
                }}
              >
                Terminar atención
              </button>
              <button
                type="button"
                disabled={busy}
                className="inline-flex cursor-pointer items-center justify-center rounded-full border border-[#96A583] bg-white/75 px-4 py-2.5 text-sm font-semibold text-[#2E3524] transition hover:bg-white disabled:opacity-50"
                onClick={() => {
                  setActionError('')
                  setConfirmAction('reiniciar')
                }}
              >
                Reiniciar
              </button>
            </>
          )}
          <button
            type="button"
            disabled={busy}
            className="inline-flex cursor-pointer items-center justify-center rounded-full border border-[#96A583] bg-transparent px-4 py-2.5 text-sm font-semibold text-[#2E3524] transition hover:bg-white/60 disabled:opacity-50"
            onClick={() => onSelectAppointment(appointment, service.id)}
          >
            Ver detalle
          </button>
        </div>
      </div>

      {activeMeta && (
        <div
          role="region"
          aria-label={activeMeta.title}
          className="mt-5 flex flex-col gap-3 rounded-2xl border border-[#B8C4A6] bg-white/85 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#2E3524]">
              {activeMeta.question(service, clientName)}
            </p>
            {actionError && <Feedback error={actionError} />}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              className="api-primary"
              onClick={() => void confirmInlineAction()}
            >
              {busy ? activeMeta.busyLabel : activeMeta.confirmLabel}
            </button>
            <button
              type="button"
              disabled={busy}
              className="api-secondary"
              onClick={() => {
                setConfirmAction(null)
                setActionError('')
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
