import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { request, resource } from '../../shared/api/http'
import { useApi } from '../../shared/api/useApi'
import type {
  AppointmentDto,
  ClientPaymentDto,
  DiscountReasonDto,
  IncomeSummaryDto,
  PaymentMethodDto,
} from '../../shared/api/types'
import { addDays, dateFromKey, dateKey, todayKey } from '../../shared/agenda/dates'
import { exportToExcel } from '../../shared/exportExcel'
import { Drawer, EmptyState, Feedback, Field } from '../../shared/components/Forms'

const money = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' })

export interface DiscountableServiceOption {
  id: string
  name: string
  maxDiscount: number
  currentDiscount: number
}

export function RegisterPaymentModal({
  fixedAppointment,
  methods,
  onClose,
  onSaved,
  embedded = false,
  onBusyChange,
}: {
  fixedAppointment?: {
    id: string
    pendingBalance: number
    totalPaid?: number
    label: string
    services?: DiscountableServiceOption[]
  }
  methods: PaymentMethodDto[]
  onClose: () => void
  onSaved: (message: string) => void
  embedded?: boolean
  onBusyChange?: (busy: boolean) => void
}) {
  const completed = useApi<AppointmentDto[]>(
    fixedAppointment ? null : '/citas?estado=completada',
    true,
  )
  const reasons = useApi<DiscountReasonDto[]>('/fidelizacion/motivos-descuento?solo_activos=1')
  const pendingAppointments = (completed.data ?? []).filter(
    (item) => Number(item.saldo_pendiente ?? 0) > 0,
  )
  const [appointmentId, setAppointmentId] = useState(fixedAppointment?.id ?? '')
  const [methodId, setMethodId] = useState(String(methods[0]?.id ?? ''))
  const [amount, setAmount] = useState(
    fixedAppointment ? fixedAppointment.pendingBalance.toFixed(2) : '',
  )
  const [reference, setReference] = useState('')
  const [applyDiscount, setApplyDiscount] = useState(false)
  const [discountServiceId, setDiscountServiceId] = useState(
    fixedAppointment?.services?.[0]?.id ?? '',
  )
  const [discountAmount, setDiscountAmount] = useState('')
  const [discountReasonId, setDiscountReasonId] = useState('')
  const [discountNote, setDiscountNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const saving = useRef(false)

  const selectedApt = pendingAppointments.find((item) => String(item.id) === appointmentId)
  const totalPaid = fixedAppointment
    ? (fixedAppointment.totalPaid ?? 0)
    : Number(selectedApt?.total_pagado ?? 0)
  const baseBalance = fixedAppointment
    ? fixedAppointment.pendingBalance
    : Number(selectedApt?.saldo_pendiente ?? 0)

  const discountableServices: DiscountableServiceOption[] = fixedAppointment
    ? (fixedAppointment.services ?? [])
    : (selectedApt?.servicios ?? [])
        .filter((s) => s.estado_servicio === 'realizado')
        .map((s) => ({
          id: String(s.id),
          name: s.nombre_servicio ?? 'Servicio',
          maxDiscount: Math.max(
            0,
            Number(s.precio_lista) - Number(s.monto_descuento_automatico),
          ),
          currentDiscount: Number(s.descuento_manual?.monto ?? 0),
        }))

  const canApplyDiscount = Boolean(appointmentId) && totalPaid === 0 && discountableServices.length > 0
  const selectedDiscountService =
    discountableServices.find((s) => s.id === discountServiceId) ?? discountableServices[0] ?? null
  const parsedDiscount = applyDiscount && canApplyDiscount ? Number(discountAmount || 0) : 0
  const effectiveDiscountDelta =
    applyDiscount && canApplyDiscount && selectedDiscountService && Number.isFinite(parsedDiscount) && parsedDiscount > 0
      ? parsedDiscount - selectedDiscountService.currentDiscount
      : 0
  const maxBalance = Math.max(0, Number((baseBalance - effectiveDiscountDelta).toFixed(2)))

  function updateDiscountAmount(
    nextValue: string,
    targetService: DiscountableServiceOption | null = selectedDiscountService,
  ) {
    setDiscountAmount(nextValue)
    const parsed = Number(nextValue || 0)
    if (targetService && Number.isFinite(parsed) && parsed >= 0) {
      const nextBalance = Math.max(
        0,
        baseBalance - (parsed - targetService.currentDiscount),
      )
      setAmount(nextBalance.toFixed(2))
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving.current) return
    if (!appointmentId || !methodId) {
      setError('Selecciona la cita y el método de pago.')
      return
    }
    const parsedAmount = Number(amount)
    if (maxBalance <= 0) {
      setError('El saldo pendiente con este descuento es S/ 0.00; no se puede registrar un cobro.')
      return
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > maxBalance) {
      setError(`El importe debe ser mayor a S/ 0.00 y no superar ${money.format(maxBalance)}.`)
      return
    }
    if (applyDiscount && canApplyDiscount) {
      if (!selectedDiscountService) {
        setError('Selecciona el servicio al que deseas aplicar el descuento.')
        return
      }
      const parsed = Number(discountAmount)
      if (!Number.isFinite(parsed) || parsed <= 0 || parsed > selectedDiscountService.maxDiscount) {
        setError(
          `El descuento debe ser mayor a 0 y no superar ${money.format(selectedDiscountService.maxDiscount)}.`,
        )
        return
      }
      if (!discountReasonId && !discountNote.trim()) {
        setError('Selecciona un motivo de descuento o escribe una observación.')
        return
      }
    }
    saving.current = true
    setBusy(true)
    onBusyChange?.(true)
    setError('')
    try {
      if (applyDiscount && canApplyDiscount && selectedDiscountService) {
        await request(
          `/citas/${appointmentId}/servicios/${selectedDiscountService.id}/descuento-manual`,
          'PUT',
          {
            monto: Number(discountAmount).toFixed(2),
            id_motivo_descuento: discountReasonId ? Number(discountReasonId) : null,
            nota: discountNote.trim() || null,
          },
        )
      }
      const res = await request<{ datos: ClientPaymentDto; puntos_otorgados: number }>(
        '/caja/cobros',
        'POST',
        {
          id_cita: Number(appointmentId),
          id_metodo_pago: Number(methodId),
          importe: amount,
          referencia_pago: reference.trim() || null,
        },
      )
      onSaved(
        `Cobro registrado correctamente. Puntos otorgados: ${res.puntos_otorgados}.`,
      )
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo registrar el cobro.')
    } finally {
      saving.current = false
      setBusy(false)
      onBusyChange?.(false)
    }
  }

  const formContent = (
    <form onSubmit={submit} className="space-y-5" aria-busy={busy}>
        {fixedAppointment ? (
          <p className="rounded-card bg-sand p-4 text-sm">
            {fixedAppointment.label} · Total a cobrar:{' '}
            <strong>{money.format(maxBalance)}</strong>
          </p>
        ) : (
          <>
            <Feedback
              loading={completed.loading}
              error={completed.error}
              onRetry={completed.reload}
            />
            <label className="block text-sm font-semibold">
              Cita completada con saldo pendiente
              <select
                className="api-input mt-2"
                required
                disabled={busy || completed.loading}
                value={appointmentId}
                onChange={(event) => {
                  const id = event.target.value
                  setAppointmentId(id)
                  setApplyDiscount(false)
                  setDiscountAmount('')
                  setDiscountReasonId('')
                  setDiscountNote('')
                  const found = pendingAppointments.find((item) => String(item.id) === id)
                  if (found) {
                    setAmount(String(found.saldo_pendiente ?? ''))
                    const firstSvc = found.servicios.find((s) => s.estado_servicio === 'realizado')
                    setDiscountServiceId(firstSvc ? String(firstSvc.id) : '')
                  }
                }}
              >
                <option value="">Seleccionar cita</option>
                {pendingAppointments.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.fecha} ·{' '}
                    {item.cliente?.nombre_completo ?? `Cliente ${item.id_cliente}`} · Saldo S/{' '}
                    {item.saldo_pendiente}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {canApplyDiscount && (
          <div className="space-y-4 rounded-card border border-line bg-ivory p-4">
            <label className="flex items-center gap-2.5 text-sm font-semibold">
              <input
                type="checkbox"
                className="size-4 accent-graphite"
                disabled={busy}
                checked={applyDiscount}
                onChange={(event) => {
                  const checked = event.target.checked
                  setApplyDiscount(checked)
                  if (!checked) {
                    setDiscountAmount('')
                    setDiscountReasonId('')
                    setDiscountNote('')
                    setAmount(baseBalance.toFixed(2))
                  } else if (selectedDiscountService && !discountServiceId) {
                    setDiscountServiceId(selectedDiscountService.id)
                  }
                }}
              />
              Aplicar descuento manual
            </label>
            {applyDiscount && selectedDiscountService && (
              <div className="space-y-4">
                {discountableServices.length > 1 && (
                  <label className="block text-sm font-semibold">
                    Servicio
                    <select
                      className="api-input mt-2"
                      disabled={busy}
                      value={selectedDiscountService.id}
                      onChange={(event) => {
                        const nextId = event.target.value
                        setDiscountServiceId(nextId)
                        const nextSvc = discountableServices.find((s) => s.id === nextId) ?? null
                        updateDiscountAmount(discountAmount, nextSvc)
                      }}
                    >
                      {discountableServices.map((svc) => (
                        <option key={svc.id} value={svc.id}>
                          {svc.name} (máx. {money.format(svc.maxDiscount)})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label={`Descuento en soles (máx. ${money.format(selectedDiscountService.maxDiscount)})`}
                    type="number"
                    min="0.01"
                    max={selectedDiscountService.maxDiscount.toFixed(2)}
                    step="0.01"
                    required
                    disabled={busy}
                    value={discountAmount}
                    onChange={(event) => updateDiscountAmount(event.target.value)}
                  />
                  <label className="block text-sm font-semibold">
                    Motivo del descuento
                    <select
                      className="api-input mt-2"
                      disabled={busy || reasons.loading}
                      value={discountReasonId}
                      onChange={(event) => setDiscountReasonId(event.target.value)}
                    >
                      <option value="">Seleccionar motivo</option>
                      {(reasons.data ?? []).map((reason) => (
                        <option key={reason.id} value={reason.id}>
                          {reason.nombre}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <Field
                  label="Observación (opcional si eliges motivo)"
                  maxLength={500}
                  disabled={busy}
                  value={discountNote}
                  onChange={(event) => setDiscountNote(event.target.value)}
                />
              </div>
            )}
          </div>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            Método de pago
            <select
              className="api-input mt-2"
              required
              disabled={busy}
              value={methodId}
              onChange={(event) => setMethodId(event.target.value)}
            >
              <option value="">Seleccionar método</option>
              {methods.map((method) => (
                <option key={method.id} value={method.id}>
                  {method.nombre}
                </option>
              ))}
            </select>
          </label>
          <Field
            label="Importe en soles (total o parcial)"
            type="number"
            min="0.01"
            max={maxBalance > 0 ? String(maxBalance) : '0'}
            step="0.01"
            required
            disabled={busy || maxBalance <= 0}
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </div>
        <Field
          label="Referencia de pago (opcional)"
          maxLength={255}
          placeholder="N.º de operación Yape/Plin, voucher, etc."
          disabled={busy}
          value={reference}
          onChange={(event) => setReference(event.target.value)}
        />
        <Feedback error={error} />
        <div className="flex flex-wrap gap-3">
          <button className="api-primary" disabled={busy || !methods.length}>
            {busy ? 'Registrando…' : 'Confirmar cobro'}
          </button>
          {embedded && (
            <button type="button" className="api-secondary" disabled={busy} onClick={onClose}>
              Volver
            </button>
          )}
        </div>
      </form>
  )

  if (embedded) return formContent
  return (
    <Drawer title="Registrar cobro" busy={busy} onClose={onClose}>
      {formContent}
    </Drawer>
  )
}

function VoidPaymentModal({
  payment,
  onClose,
  onSaved,
}: {
  payment: ClientPaymentDto
  onClose: () => void
  onSaved: () => void
}) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const saving = useRef(false)
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving.current) return
    if (!reason.trim()) {
      setError('Indica el motivo de la anulación.')
      return
    }
    saving.current = true
    setBusy(true)
    setError('')
    try {
      await resource(`/caja/cobros/${payment.id}/anular`, 'POST', { motivo: reason.trim() })
      onSaved()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo anular el cobro.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  return (
    <Drawer title={`Anular cobro #${payment.id}`} busy={busy} onClose={onClose}>
      <form onSubmit={submit} className="space-y-5">
        <p className="rounded-card bg-sand p-4 text-sm">
          {payment.metodo?.nombre} · S/ {payment.importe}. Se revertirán
          los puntos asociados a este pago.
        </p>
        <label className="block text-sm font-semibold">
          Motivo de anulación
          <textarea
            className="api-input mt-2 min-h-24"
            maxLength={2000}
            required
            disabled={busy}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
        <Feedback error={error} />
        <div className="flex flex-wrap gap-3">
          <button className="api-primary" disabled={busy}>
            {busy ? 'Anulando…' : 'Confirmar anulación'}
          </button>
          <button type="button" className="api-secondary" disabled={busy} onClick={onClose}>
            Cancelar
          </button>
        </div>
      </form>
    </Drawer>
  )
}

export function PaymentsPage({ isAdmin }: { isAdmin: boolean }) {
  const [from, setFrom] = useState(() => dateKey(addDays(dateFromKey(todayKey()), -30)))
  const [until, setUntil] = useState(todayKey)
  const [methodFilter, setMethodFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [creating, setCreating] = useState(false)
  const [voiding, setVoiding] = useState<ClientPaymentDto | null>(null)
  const [notice, setNotice] = useState('')

  const validDates = !!from && !!until && until >= from
  const params = new URLSearchParams({ fecha_desde: from, fecha_hasta: until })
  if (methodFilter) params.set('id_metodo_pago', methodFilter)
  if (statusFilter) params.set('estado', statusFilter)

  const methods = useApi<PaymentMethodDto[]>('/caja/metodos-pago')
  const payments = useApi<ClientPaymentDto[]>(validDates ? `/caja/cobros?${params}` : null, true)
  const income = useApi<IncomeSummaryDto>(
    isAdmin && validDates ? `/caja/ingresos?${params}` : null,
  )

  const methodMap = new Map((methods.data ?? []).map((item) => [item.id, item.nombre]))
  const today = todayKey()
  const todayDate = dateFromKey(today)
  const monthStart = dateKey(new Date(todayDate.getFullYear(), todayDate.getMonth(), 1))
  const datePresets = [
    { label: 'Hoy', from: today, until: today },
    { label: 'Últimos 7 días', from: dateKey(addDays(todayDate, -6)), until: today },
    { label: 'Últimos 30 días', from: dateKey(addDays(todayDate, -30)), until: today },
    { label: 'Este mes', from: monthStart, until: today },
  ]

  function reloadAll() {
    payments.reload()
    if (isAdmin) income.reload()
  }

  function exportPaymentsExcel() {
    const rows = (payments.data ?? []).map((item) => [
      item.id,
      item.id_cita,
      item.fecha_cobro.slice(0, 16).replace('T', ' '),
      item.metodo?.nombre ?? `Método ${item.id_metodo_pago}`,
      Number(item.importe),
      item.referencia_pago ?? '',
      item.anulado ? 'Anulado' : 'Vigente',
      item.anulacion?.motivo ?? '',
    ])
    const sheets = [
      {
        name: 'Cobros',
        columns: [
          'ID Cobro',
          'ID Cita',
          'Fecha y hora',
          'Método de pago',
          'Importe (S/)',
          'Referencia',
          'Estado',
          'Motivo anulación',
        ],
        rows,
      },
    ]
    if (income.data) {
      sheets.push({
        name: 'Resumen por método',
        columns: ['Método de pago', 'Cantidad', 'Total (S/)'],
        rows: income.data.por_metodo.map((m) => [
          m.nombre ??
            methods.data?.find((item) => item.id === m.id_metodo_pago)?.nombre ??
            `Método ${m.id_metodo_pago}`,
          m.cantidad,
          Number(m.total),
        ]),
      })
      sheets.push({
        name: 'Ingresos por fecha',
        columns: ['Fecha', 'Total (S/)'],
        rows: income.data.por_fecha.map((d) => [d.fecha, Number(d.total)]),
      })
    }
    exportToExcel(`milibrows-cobros-${from}_${until}`, sheets)
  }

  return (
    <main className="mx-auto max-w-6xl space-y-7 px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl">Cobros e ingresos</h1>
          <p className="mt-2 text-sm text-stone">
            Registro de pagos totales o parciales por cita, anulaciones y resumen de ingresos.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {isAdmin && (
            <button
              type="button"
              className="api-secondary"
              disabled={!payments.data?.length}
              onClick={exportPaymentsExcel}
            >
              Exportar Excel
            </button>
          )}
          <button
            className="api-primary"
            disabled={!methods.data?.length}
            onClick={() => setCreating(true)}
          >
            Registrar cobro
          </button>
        </div>
      </div>
      <section className="api-panel space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold text-stone">Período rápido:</span>
          {datePresets.map((preset) => {
            const active = from === preset.from && until === preset.until
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setFrom(preset.from)
                  setUntil(preset.until)
                }}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-champagne text-black'
                    : 'border border-line bg-white text-stone hover:bg-sand hover:text-graphite'
                }`}
              >
                {preset.label}
              </button>
            )
          })}
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Field
            label="Desde"
            type="date"
            required
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
          <Field
            label="Hasta"
            type="date"
            required
            min={from}
            value={until}
            onChange={(event) => setUntil(event.target.value)}
          />
          <label className="block text-sm font-semibold">
            Método de pago
            <select
              className="api-input mt-2"
              value={methodFilter}
              onChange={(event) => setMethodFilter(event.target.value)}
            >
              <option value="">Todos</option>
              {(methods.data ?? []).map((method) => (
                <option key={method.id} value={method.id}>
                  {method.nombre}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold">
            Estado
            <select
              className="api-input mt-2"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">Todos</option>
              <option value="registrado">Registrado</option>
              <option value="anulado">Anulado</option>
            </select>
          </label>
        </div>
      </section>
      <Feedback
        loading={payments.loading || methods.loading}
        error={!validDates ? 'Elige un rango de fechas válido.' : payments.error || methods.error}
        notice={notice}
        onRetry={reloadAll}
      />
      {isAdmin && income.data && (
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="api-panel">
            <p className="text-sm text-stone">Ingresos registrados</p>
            <p className="mt-3 text-3xl font-semibold">
              {money.format(Number(income.data.total))}
            </p>
          </div>
          <div className="api-panel">
            <p className="text-sm text-stone">Cobros válidos</p>
            <p className="mt-3 text-3xl font-semibold">{income.data.cantidad}</p>
          </div>
          <div className="api-panel">
            <p className="text-sm text-stone">Por método de pago</p>
            <ul className="mt-2 space-y-1 text-sm">
              {income.data.por_metodo.length === 0 && (
                <li className="text-stone">Sin cobros en el período.</li>
              )}
              {income.data.por_metodo.map((row) => (
                <li key={row.id_metodo_pago} className="flex justify-between gap-3">
                  <span>{methodMap.get(row.id_metodo_pago) ?? `Método ${row.id_metodo_pago}`}</span>
                  <strong>{money.format(Number(row.total))}</strong>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      <section className="api-panel">
        <h2 className="font-display text-2xl">Listado de cobros</h2>
        <div className="mt-5 divide-y divide-line">
          {(payments.data ?? []).map((payment) => (
            <article
              key={payment.id}
              className="flex flex-wrap items-center justify-between gap-4 py-4 text-sm"
            >
              <div>
                <p className="font-semibold">
                  Cobro #{payment.id} ·{' '}
                  {payment.metodo?.nombre ?? `Método ${payment.id_metodo_pago}`}
                </p>
                <p className="mt-1 text-stone">
                  {new Intl.DateTimeFormat('es-PE', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                    timeZone: 'America/Lima',
                  }).format(new Date(payment.fecha_cobro))}{' '}
                  · {payment.anulado ? 'anulado' : 'registrado'}
                  {payment.referencia_pago ? ` · Ref. ${payment.referencia_pago}` : ''}
                  {payment.anulacion?.motivo ? ` · Motivo: ${payment.anulacion.motivo}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                    !payment.anulado
                      ? 'bg-status-active-bg text-status-active-text'
                      : 'bg-status-inactive-bg text-status-inactive-text'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`size-1.5 rounded-full ${
                      !payment.anulado
                        ? 'bg-status-active-dot'
                        : 'bg-status-inactive-dot'
                    }`}
                  />
                  {payment.anulado ? 'anulado' : 'registrado'}
                </span>
                <strong className="whitespace-nowrap">{money.format(Number(payment.importe))}</strong>
                {!payment.anulado && (
                  <button className="api-secondary" onClick={() => setVoiding(payment)}>
                    Anular
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
        {!payments.loading && (payments.data?.length ?? 0) === 0 && (
          <EmptyState
            className="mt-4 border-0 shadow-none"
            title="Sin cobros en este período"
            description="Ajusta los filtros de fecha o registra un nuevo cobro para una cita completada."
          />
        )}
      </section>
      {creating && methods.data && (
        <RegisterPaymentModal
          methods={methods.data}
          onClose={() => setCreating(false)}
          onSaved={(msg) => {
            setCreating(false)
            setNotice(msg)
            reloadAll()
          }}
        />
      )}
      {voiding && (
        <VoidPaymentModal
          payment={voiding}
          onClose={() => setVoiding(null)}
          onSaved={() => {
            setVoiding(null)
            setNotice('Cobro anulado y puntos actualizados correctamente.')
            reloadAll()
          }}
        />
      )}
    </main>
  )
}
