import { useState } from 'react'
import { useApi } from '../../shared/api/useApi'
import type { DashboardSummaryDto } from '../../shared/api/types'
import { addDays, dateFromKey, dateKey, todayKey } from '../../shared/agenda/dates'
import { exportToExcel } from '../../shared/exportExcel'
import { EmptyState, Feedback, Field } from '../../shared/components/Forms'

const money = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' })

const statusLabels: Record<string, string> = {
  confirmada: 'Confirmadas',
  completada: 'Completadas',
  cancelada: 'Canceladas',
  no_asistio: 'No asistió',
}

function monthStartKey(): string {
  const today = dateFromKey(todayKey())
  return dateKey(new Date(today.getFullYear(), today.getMonth(), 1))
}

export function DashboardPage() {
  const [from, setFrom] = useState(monthStartKey)
  const [until, setUntil] = useState(todayKey)
  const validRange = !!from && !!until && until >= from

  const query = useApi<DashboardSummaryDto>(
    validRange ? `/administracion/resumen?fecha_desde=${from}&fecha_hasta=${until}` : null,
  )

  const data = query.data
  const totalRevenue = Number(data?.ingresos ?? 0)
  const pendingBalance = Number(data?.saldo_pendiente ?? 0)
  const visits = data?.visitas ?? 0
  const avgTicket = visits > 0 ? totalRevenue / visits : 0
  const statusMap = new Map((data?.estados ?? []).map((item) => [item.estado, item.cantidad]))
  const cancelledCount = (statusMap.get('cancelada') ?? 0) + (statusMap.get('no_asistio') ?? 0)
  const cancellationRate = data && data.citas > 0 ? (cancelledCount / data.citas) * 100 : 0

  const dailyIncome = data?.ingresos_por_fecha ?? []
  const maxDailyIncome = Math.max(1, ...dailyIncome.map((d) => Number(d.total)))
  const byMethod = data?.ingresos_por_metodo ?? []
  const maxMethodIncome = Math.max(1, ...byMethod.map((m) => Number(m.total)))
  const topServices = data?.top_servicios ?? []
  const maxServiceCount = Math.max(1, ...topServices.map((s) => s.cantidad))
  const byStylist = data?.por_estilista ?? []
  const maxStylistTotal = Math.max(1, ...byStylist.map((s) => Number(s.total)))
  const stockAlerts = data?.alertas_reposicion ?? []

  function applyPreset(preset: 'today' | '7d' | 'month' | '30d') {
    const today = todayKey()
    setUntil(today)
    if (preset === 'today') setFrom(today)
    else if (preset === '7d') setFrom(dateKey(addDays(dateFromKey(today), -6)))
    else if (preset === '30d') setFrom(dateKey(addDays(dateFromKey(today), -29)))
    else setFrom(monthStartKey())
  }

  function exportDashboardReport() {
    if (!data) return
    const sheets = [
      {
        name: 'Resumen',
        columns: ['Indicador', 'Valor'],
        rows: [
          ['Período desde', from],
          ['Período hasta', until],
          ['Ingresos cobrados (S/)', Number(totalRevenue.toFixed(2))],
          ['Saldo pendiente por cobrar (S/)', Number(pendingBalance.toFixed(2))],
          ['Citas en el período', data.citas],
          ['Citas confirmadas', statusMap.get('confirmada') ?? 0],
          ['Citas completadas', statusMap.get('completada') ?? 0],
          ['Citas canceladas', statusMap.get('cancelada') ?? 0],
          ['Inasistencias', statusMap.get('no_asistio') ?? 0],
          ['Tasa cancelación / inasistencia (%)', Number(cancellationRate.toFixed(1))],
          ['Visitas completadas', visits],
          ['Servicios realizados', data.servicios_realizados],
          ['Ticket promedio (S/)', Number(avgTicket.toFixed(2))],
          ['Clientes registrados totales', data.total_clientes ?? 0],
          ['Insumos con alerta de stock', stockAlerts.length],
        ],
      },
      {
        name: 'Ingresos diarios',
        columns: ['Fecha', 'Total cobrado (S/)'],
        rows: dailyIncome.map((item) => [item.fecha, Number(item.total)]),
      },
      {
        name: 'Por método de pago',
        columns: ['Método de pago', 'Cantidad de cobros', 'Total (S/)'],
        rows: byMethod.map((item) => [item.nombre, item.cantidad, Number(item.total)]),
      },
      {
        name: 'Top servicios',
        columns: ['Servicio', 'Realizados', 'Importe generado (S/)'],
        rows: topServices.map((item) => [item.nombre, item.cantidad, Number(item.total)]),
      },
      {
        name: 'Por estilista',
        columns: ['Estilista', 'Servicios realizados', 'Importe generado (S/)'],
        rows: byStylist.map((item) => [
          item.nombre,
          item.servicios_realizados,
          Number(item.total),
        ]),
      },
      {
        name: 'Alertas stock',
        columns: ['Insumo', 'Categoría', 'Stock actual', 'Stock mínimo'],
        rows: stockAlerts.map((item) => [
          item.nombre,
          item.categoria?.nombre ?? '',
          item.existencias_actuales,
          item.existencias_minimas,
        ]),
      },
    ]
    exportToExcel(`milibrows-reporte-general-${from}_${until}`, sheets)
  }

  return (
    <main className="mx-auto max-w-7xl space-y-7 px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl">Dashboard</h1>
          <p className="mt-2 text-sm text-stone">
            Indicadores financieros, desempeño de servicios, equipo y alertas del estudio.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="api-secondary" onClick={query.reload}>
            Actualizar
          </button>
          <button
            type="button"
            className="api-primary"
            disabled={!data || query.loading}
            onClick={exportDashboardReport}
          >
            Exportar reporte Excel
          </button>
        </div>
      </div>

      <section className="api-panel space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold">Período de análisis</p>
          <div className="flex flex-wrap gap-2">
            {[
              ['today', 'Hoy'],
              ['7d', 'Últimos 7 días'],
              ['month', 'Este mes'],
              ['30d', 'Últimos 30 días'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="cursor-pointer rounded-full border border-line bg-ivory px-3.5 py-1.5 text-xs font-semibold text-graphite transition hover:border-gold hover:bg-champagne/60"
                onClick={() => applyPreset(key as 'today' | '7d' | 'month' | '30d')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:max-w-xl">
          <Field
            label="Desde"
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
          <Field
            label="Hasta"
            type="date"
            min={from}
            value={until}
            onChange={(event) => setUntil(event.target.value)}
          />
        </div>
      </section>

      <Feedback
        loading={query.loading}
        error={!validRange ? 'Selecciona un rango de fechas válido.' : query.error}
        onRetry={query.reload}
      />

      {!query.loading && !query.error && validRange && data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="api-panel">
              <p className="text-sm text-stone">Ingresos cobrados</p>
              <p className="mt-3 text-3xl font-semibold text-graphite">
                {money.format(totalRevenue)}
              </p>
              <p className="mt-2 text-xs text-stone">
                Ticket promedio: <strong>{money.format(avgTicket)}</strong> ({visits} visitas)
              </p>
            </div>

            <div className="api-panel">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-stone">Saldo pendiente por cobrar</p>
                <a
                  href="#cobros"
                  className="text-xs font-semibold text-caramel-dark underline underline-offset-2"
                >
                  Ir a cobros
                </a>
              </div>
              <p
                className={`mt-3 text-3xl font-semibold ${
                  pendingBalance > 0 ? 'text-caramel-dark' : 'text-sage-dark'
                }`}
              >
                {money.format(pendingBalance)}
              </p>
              <p className="mt-2 text-xs text-stone">
                Sobre citas completadas dentro del período seleccionado.
              </p>
            </div>

            <div className="api-panel">
              <p className="text-sm text-stone">Citas en el período</p>
              <p className="mt-3 text-3xl font-semibold text-graphite">{data.citas}</p>
              <p className="mt-2 text-xs text-stone">
                Cancelación / inasistencia:{' '}
                <strong className={cancellationRate > 20 ? 'text-caramel-dark' : 'text-graphite'}>
                  {cancellationRate.toFixed(1)}%
                </strong>
              </p>
            </div>

            <div className="api-panel">
              <p className="text-sm text-stone">Servicios realizados</p>
              <p className="mt-3 text-3xl font-semibold text-graphite">
                {data.servicios_realizados}
              </p>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-stone">
                {['confirmada', 'completada', 'cancelada', 'no_asistio'].map((st) => (
                  <span key={st}>
                    {statusLabels[st]}: <strong>{statusMap.get(st) ?? 0}</strong>
                  </span>
                ))}
              </div>
            </div>

            <div className="api-panel">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-stone">Clientes registrados</p>
                <a
                  href="#clientes"
                  className="text-xs font-semibold text-caramel-dark underline underline-offset-2"
                >
                  Ver clientes
                </a>
              </div>
              <p className="mt-3 text-3xl font-semibold text-graphite">
                {data.total_clientes ?? 0}
              </p>
              <p className="mt-2 text-xs text-stone">Directorio total activo del estudio.</p>
            </div>

            <div className="api-panel">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-stone">Alertas de reposición</p>
                <a
                  href="#inventario"
                  className="text-xs font-semibold text-caramel-dark underline underline-offset-2"
                >
                  Ver inventario
                </a>
              </div>
              <p
                className={`mt-3 text-3xl font-semibold ${
                  stockAlerts.length > 0 ? 'text-caramel-dark' : 'text-sage-dark'
                }`}
              >
                {stockAlerts.length}
              </p>
              <p className="mt-2 text-xs text-stone">
                {stockAlerts.length > 0
                  ? 'Insumos con stock en o por debajo del mínimo.'
                  : 'Todo el inventario está por encima del mínimo.'}
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <section className="api-panel lg:col-span-2">
              <h2 className="font-display text-2xl">Ingresos diarios</h2>
              <p className="mt-1 text-sm text-stone">Evolución de cobros vigentes por fecha.</p>
              {dailyIncome.length > 0 ? (
                <div className="mt-6 flex h-56 items-end gap-2 overflow-x-auto pb-2">
                  {dailyIncome.map((entry) => {
                    const amount = Number(entry.total)
                    const heightPct = Math.max(8, Math.round((amount / maxDailyIncome) * 100))
                    return (
                      <div
                        key={entry.fecha}
                        className="flex min-w-[46px] flex-1 flex-col items-center justify-end gap-2"
                      >
                        <span className="text-[11px] font-semibold text-graphite">
                          S/ {amount.toFixed(0)}
                        </span>
                        <div className="flex h-36 w-full items-end justify-center">
                          <div
                            title={`${entry.fecha}: ${money.format(amount)}`}
                            style={{ height: `${heightPct}%` }}
                            className="w-full max-w-[36px] rounded-t-xl bg-champagne transition hover:bg-gold"
                          />
                        </div>
                        <span className="text-[11px] text-stone">{entry.fecha.slice(5)}</span>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <EmptyState
                  className="mt-4 border-0 shadow-none"
                  title="Sin ingresos en este período"
                  description="No se registraron cobros vigentes en el rango seleccionado."
                />
              )}
            </section>

            <section className="api-panel">
              <h2 className="font-display text-2xl">Por método de pago</h2>
              <p className="mt-1 text-sm text-stone">Distribución de ingresos cobrados.</p>
              {byMethod.length > 0 ? (
                <div className="mt-5 space-y-4">
                  {byMethod.map((item) => {
                    const amount = Number(item.total)
                    const widthPct = Math.max(6, Math.round((amount / maxMethodIncome) * 100))
                    return (
                      <div key={item.id_metodo_pago} className="space-y-1.5 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-graphite">{item.nombre}</span>
                          <span className="font-semibold">{money.format(amount)}</span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-sand">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className="h-full rounded-full bg-sage"
                          />
                        </div>
                        <p className="text-xs text-stone">{item.cantidad} cobro(s)</p>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="mt-5 text-sm text-stone">Sin cobros registrados en este período.</p>
              )}
            </section>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="api-panel">
              <h2 className="font-display text-2xl">Top servicios realizados</h2>
              <p className="mt-1 text-sm text-stone">Servicios con mayor demanda en el período.</p>
              {topServices.length > 0 ? (
                <div className="mt-5 space-y-4">
                  {topServices.map((svc) => {
                    const widthPct = Math.max(8, Math.round((svc.cantidad / maxServiceCount) * 100))
                    return (
                      <div key={svc.id_servicio} className="space-y-1.5 text-sm">
                        <div className="flex items-center justify-between gap-3">
                          <span className="truncate font-semibold text-graphite">{svc.nombre}</span>
                          <span className="shrink-0 text-stone">
                            {svc.cantidad} ·{' '}
                            <strong className="text-graphite">
                              {money.format(Number(svc.total))}
                            </strong>
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-sand">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className="h-full rounded-full bg-champagne"
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="mt-5 text-sm text-stone">
                  Aún no hay servicios realizados en este período.
                </p>
              )}
            </section>

            <section className="api-panel">
              <h2 className="font-display text-2xl">Desempeño por estilista</h2>
              <p className="mt-1 text-sm text-stone">
                Servicios realizados e importe generado por miembro del equipo.
              </p>
              {byStylist.length > 0 ? (
                <div className="mt-5 space-y-4">
                  {byStylist.map((emp) => {
                    const amount = Number(emp.total)
                    const widthPct = Math.max(8, Math.round((amount / maxStylistTotal) * 100))
                    return (
                      <div key={emp.id_empleado} className="space-y-1.5 text-sm">
                        <div className="flex items-center justify-between gap-3">
                          <span className="truncate font-semibold text-graphite">{emp.nombre}</span>
                          <span className="shrink-0 text-stone">
                            {emp.servicios_realizados} serv. ·{' '}
                            <strong className="text-graphite">{money.format(amount)}</strong>
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-sand">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className="h-full rounded-full bg-caramel"
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="mt-5 text-sm text-stone">
                  Aún no hay atenciones completadas por estilistas en este período.
                </p>
              )}
            </section>
          </div>

          {stockAlerts.length > 0 && (
            <section className="api-panel border-caramel/30">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl text-caramel-dark">
                    Insumos que requieren reposición
                  </h2>
                  <p className="mt-1 text-sm text-stone">
                    Estos insumos alcanzaron o bajaron de su stock mínimo configurado.
                  </p>
                </div>
                <a href="#inventario" className="api-secondary">
                  Gestionar en Inventario
                </a>
              </div>
              <div className="mt-4 divide-y divide-line">
                {stockAlerts.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-graphite">{item.nombre}</p>
                      <p className="text-xs text-stone">{item.categoria?.nombre ?? 'Sin categoría'}</p>
                    </div>
                    <p className="font-semibold text-caramel-dark">
                      Stock: {item.existencias_actuales} / Mínimo: {item.existencias_minimas}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </main>
  )
}
