import { useEffect, useState } from 'react'
import { resource } from '../../shared/api/http'
import { useApi } from '../../shared/api/useApi'
import type { AppointmentDto, PaymentMethodDto } from '../../shared/api/types'
import {
  canCancelAppointment,
  canCompleteAppointment,
  canMarkNoShow,
  canRescheduleAppointment,
  mapAppointment,
} from '../../shared/agenda/agendaService'
import type {
  Actor,
  AgendaData,
  Appointment,
  CreatedAppointment,
} from '../../shared/agenda/types'
import { endTime, format12HourRange, formatHumanDate } from '../../shared/agenda/dates'
import { Drawer, Feedback, ServiceResults } from '../../shared/components/Forms'
import { RescheduleForm } from '../../shared/components/RescheduleDialog'
import { AttendanceActionForm } from './AttendanceActionDialog'
import { CancelAppointmentForm } from './CancelAppointmentDialog'
import { RegisterPaymentModal } from './PaymentsPage'
import { StatusBadge } from './StatusBadge'

type DrawerView = 'detail' | 'reschedule' | 'complete' | 'noShow' | 'cancel' | 'pay'

interface Props {
  appointment: Appointment
  focusServiceId?: string
  data: AgendaData | null
  actor: Actor
  notice: string | null
  onClose: () => void
  onOpenClient: (appointment: Appointment) => void
  onUpdated: (result: CreatedAppointment, msg?: string) => void
}

const subViewTitles: Record<Exclude<DrawerView, 'detail'>, string> = {
  reschedule: 'Reprogramar cita',
  complete: 'Completar atención',
  noShow: 'Registrar inasistencia',
  cancel: 'Cancelar cita',
  pay: 'Registrar cobro',
}

export function AppointmentDialog({
  appointment,
  focusServiceId,
  data,
  actor,
  notice,
  onClose,
  onOpenClient,
  onUpdated,
}: Props) {
  const [, setTick] = useState(0)
  const [subView, setSubView] = useState<DrawerView>('detail')
  const [busy, setBusy] = useState(false)

  const isStylist = actor.role === 'estilista'
  const canManagePayments = actor.role === 'administrador' || actor.role === 'recepcionista'
  const methods = useApi<PaymentMethodDto[]>(
    canManagePayments && appointment.status === 'completada' && appointment.pendingBalance > 0
      ? '/caja/metodos-pago'
      : null,
  )

  useEffect(() => {
    const timer = window.setInterval(() => setTick((value) => value + 1), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  async function reloadAfterPayment(msg: string) {
    setSubView('detail')
    setBusy(false)
    try {
      const dto = await resource<AppointmentDto>(`/citas/${appointment.id}`)
      onUpdated({ appointment: mapAppointment(dto) }, msg)
    } catch {
      onUpdated({ appointment }, msg)
    }
  }

  function handleActionDone(result: CreatedAppointment, msg: string) {
    setSubView('detail')
    setBusy(false)
    onUpdated(result, msg)
  }

  const client =
    appointment.client ?? data?.clients.find((item) => item.id === appointment.clientId)
  const focusedService =
    isStylist && focusServiceId
      ? appointment.services.find((svc) => svc.id === focusServiceId)
      : undefined
  const displayedServices = focusedService
    ? [focusedService]
    : isStylist && actor.stylistId
      ? appointment.services.filter((svc) => svc.stylistId === actor.stylistId)
      : appointment.services
  const displayStartTime = focusedService ? focusedService.startTime : appointment.startTime
  const duration = displayedServices.reduce((sum, item) => sum + item.agreedDuration, 0)
  const total = displayedServices.reduce((sum, item) => sum + item.agreedPrice, 0)

  const clientTitle = client?.name ?? `Cita ${appointment.id}`
  const isDetail = subView === 'detail'

  return (
    <Drawer
      title={isDetail ? clientTitle : subViewTitles[subView]}
      eyebrow={isDetail ? `Cita ${appointment.id}` : `${clientTitle} · Cita ${appointment.id}`}
      onBack={isDetail ? undefined : () => setSubView('detail')}
      backLabel="Volver al detalle"
      busy={busy}
      onClose={onClose}
    >
      {subView === 'reschedule' && (
        <RescheduleForm
          appointment={appointment}
          onClose={() => setSubView('detail')}
          onBusyChange={setBusy}
          onRescheduled={(result) =>
            handleActionDone(result, 'Cita reprogramada correctamente.')
          }
        />
      )}

      {(subView === 'complete' || subView === 'noShow') && (
        <AttendanceActionForm
          appointment={appointment}
          action={subView}
          onClose={() => setSubView('detail')}
          onBusyChange={setBusy}
          onUpdated={(result, action) =>
            handleActionDone(
              result,
              action === 'complete'
                ? 'Atención completada correctamente.'
                : 'Inasistencia registrada correctamente.',
            )
          }
        />
      )}

      {subView === 'cancel' && (
        <CancelAppointmentForm
          appointment={appointment}
          data={data}
          onClose={() => setSubView('detail')}
          onBusyChange={setBusy}
          onCancelled={(result) => handleActionDone(result, 'Cita cancelada correctamente.')}
        />
      )}

      {subView === 'pay' && methods.data && (
        <RegisterPaymentModal
          embedded
          fixedAppointment={{
            id: appointment.id,
            pendingBalance: appointment.pendingBalance,
            totalPaid: appointment.totalPaid,
            label: client?.name ?? `Cliente ${appointment.clientId}`,
            services: appointment.services
              .filter((s) => s.result === 'realizado')
              .map((s) => ({
                id: s.id,
                name: s.serviceName,
                maxDiscount: Math.max(0, Number((s.listPrice - s.automaticDiscount).toFixed(2))),
                currentDiscount: s.manualDiscount?.amount ?? 0,
              })),
          }}
          methods={methods.data}
          onBusyChange={setBusy}
          onClose={() => setSubView('detail')}
          onSaved={(msg) => void reloadAfterPayment(msg)}
        />
      )}

      {isDetail && (
        <>
          <div className="flex flex-wrap items-center gap-4">
            <StatusBadge status={appointment.status} />
          </div>
          <Feedback notice={notice ?? ''} />
          <dl className="my-5 grid gap-4 rounded-card bg-sand p-5 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-stone">Fecha y horario</dt>
              <dd className="mt-1.5 font-semibold">
                {formatHumanDate(appointment.date, { includeYear: true })} ·{' '}
                {format12HourRange(displayStartTime, endTime(displayStartTime, duration))}
              </dd>
            </div>
            <div>
              <dt className="text-stone">Estilista</dt>
              <dd className="mt-1.5 font-semibold">
                {focusedService?.stylistName ?? appointment.stylistName}
              </dd>
            </div>
            <div>
              <dt className="text-stone">{client?.documentTypeCode || 'Documento'}</dt>
              <dd className="mt-1.5">{client?.documentNumber || 'Sin registrar'}</dd>
            </div>
            <div>
              <dt className="text-stone">Contacto</dt>
              <dd className="mt-1.5 break-all">
                {client?.phone || client?.email || 'Sin registrar'}
              </dd>
            </div>
          </dl>
          <button
            type="button"
            className="text-sm font-semibold text-caramel-dark underline"
            onClick={() => onOpenClient(appointment)}
          >
            Ver ficha e historial permitido
          </button>
          <h3 className="mt-6 font-display text-xl">
            {focusedService ? 'Servicio' : 'Servicios acordados'}
          </h3>
          <ServiceResults services={displayedServices} />
          <p className="mt-3 text-right font-semibold">
            {focusedService ? 'Importe' : 'Total acordado'} S/ {total.toFixed(2)}
          </p>
          {!isStylist &&
            (appointment.payments.length > 0 || appointment.status === 'completada') && (
              <div className="mt-5 rounded-card bg-sand p-4 text-sm">
                <p className="font-semibold">
                  Realizado: S/ {appointment.totalRealized.toFixed(2)} · Pagado: S/{' '}
                  {appointment.totalPaid.toFixed(2)} · Saldo pendiente: S/{' '}
                  {appointment.pendingBalance.toFixed(2)}
                </p>
              </div>
            )}
          {appointment.cancellationReason && (
            <div className="mt-5 rounded-card bg-sand p-4 text-sm">
              <h3 className="font-semibold">Motivo de cancelación</h3>
              <p className="mt-2 whitespace-pre-wrap">{appointment.cancellationReason}</p>
            </div>
          )}
          {appointment.completionNotes && (
            <div className="mt-5 rounded-card bg-sand p-4 text-sm">
              <h3 className="font-semibold">Notas internas de atención</h3>
              <p className="mt-2 whitespace-pre-wrap">{appointment.completionNotes}</p>
            </div>
          )}
          {!isStylist && !!appointment.events?.length && (
            <details className="mt-6 text-sm">
              <summary className="cursor-pointer font-semibold">Actividad de la cita</summary>
              <ul className="mt-3 divide-y divide-line">
                {appointment.events.map((event, index) => (
                  <li key={index} className="py-3">
                    <p className="capitalize">{event.type.replaceAll('-', ' ')}</p>
                    <p className="mt-1 text-stone">
                      {new Intl.DateTimeFormat('es-PE', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                        timeZone: 'America/Lima',
                      }).format(new Date(event.date))}
                    </p>
                    {event.reason && <p className="mt-1">{event.reason}</p>}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <div className="mt-7 flex flex-wrap gap-3 border-t border-line pt-5">
            {canManagePayments &&
              appointment.status === 'completada' &&
              appointment.pendingBalance > 0 && (
                <button
                  className="api-primary"
                  disabled={!methods.data?.length}
                  onClick={() => setSubView('pay')}
                >
                  Registrar cobro
                </button>
              )}
            {canRescheduleAppointment(appointment, actor) && (
              <button className="api-primary" onClick={() => setSubView('reschedule')}>
                Reprogramar
              </button>
            )}
            {canCompleteAppointment(appointment, actor) && (
              <button className="api-primary" onClick={() => setSubView('complete')}>
                Completar atención
              </button>
            )}
            {canMarkNoShow(appointment, actor) && (
              <button className="api-secondary" onClick={() => setSubView('noShow')}>
                Registrar inasistencia
              </button>
            )}
            {canCancelAppointment(appointment, actor) && (
              <button
                className="api-secondary text-caramel-dark"
                onClick={() => setSubView('cancel')}
              >
                Cancelar cita
              </button>
            )}
          </div>
        </>
      )}
    </Drawer>
  )
}
