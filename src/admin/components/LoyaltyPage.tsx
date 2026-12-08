import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { request, resource } from '../../shared/api/http'
import { useApi } from '../../shared/api/useApi'
import type {
  ClientDto,
  DiscountReasonDto,
  LevelDto,
  PointMovementDto,
  StudioConfigDto,
} from '../../shared/api/types'
import { Drawer, Feedback, Field } from '../../shared/components/Forms'

function PointAdjustmentModal({
  clients,
  onClose,
  onSaved,
}: {
  clients: ClientDto[]
  onClose: () => void
  onSaved: () => void
}) {
  const [clientId, setClientId] = useState(String(clients[0]?.id ?? ''))
  const [points, setPoints] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const saving = useRef(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving.current) return
    const parsedPoints = Number(points)
    if (!Number.isInteger(parsedPoints) || parsedPoints === 0) {
      setError('Ingresa un número entero de puntos distinto de cero.')
      return
    }
    if (!reason.trim()) {
      setError('Indica el motivo del ajuste.')
      return
    }
    saving.current = true
    setBusy(true)
    setError('')
    try {
      await resource('/fidelizacion/puntos/ajustes', 'POST', {
        id_cliente: Number(clientId),
        puntos: Number(points),
        motivo: reason.trim(),
      })
      onSaved()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo registrar el ajuste.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  return (
    <Drawer eyebrow="Fidelización" title="Ajuste manual de puntos" busy={busy} onClose={onClose}>
      <form onSubmit={submit} className="space-y-5">
        <label className="block text-sm font-semibold">
          Cliente
          <select
            className="api-input mt-2"
            required
            disabled={busy}
            value={clientId}
            onChange={(event) => setClientId(event.target.value)}
          >
            <option value="">Seleccionar cliente</option>
            {clients.map((item) => (
              <option key={item.id} value={item.id}>
                {item.persona.nombre_completo}
                {item.persona.numero_documento ? ` · ${item.persona.numero_documento}` : ''}
              </option>
            ))}
          </select>
        </label>
        <Field
          label="Puntos (+/- entero distinto de cero)"
          type="number"
          step="1"
          required
          disabled={busy}
          value={points}
          onChange={(event) => setPoints(event.target.value)}
        />
        <label className="block text-sm font-semibold">
          Motivo del ajuste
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
        <button className="api-primary" disabled={busy}>
          {busy ? 'Guardando…' : 'Registrar ajuste'}
        </button>
      </form>
    </Drawer>
  )
}

function ReasonEditor({
  initial,
  onClose,
  onSaved,
}: {
  initial: DiscountReasonDto | null
  onClose: () => void
  onSaved: () => void
}) {
  const [name, setName] = useState(initial?.nombre ?? '')
  const [active, setActive] = useState(initial?.activo ?? true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const saving = useRef(false)
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving.current) return
    if (!name.trim()) {
      setError('Indica el nombre del motivo.')
      return
    }
    saving.current = true
    setBusy(true)
    setError('')
    try {
      await resource(
        `/fidelizacion/motivos-descuento${initial ? `/${initial.id}` : ''}`,
        initial ? 'PATCH' : 'POST',
        { nombre: name.trim(), activo: active },
      )
      onSaved()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar el motivo.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  return (
    <Drawer
      eyebrow="Fidelización"
      title={initial ? 'Editar motivo de descuento' : 'Nuevo motivo de descuento'}
      busy={busy}
      onClose={onClose}
    >
      <form onSubmit={submit} className="space-y-5">
        <Field
          label="Nombre del motivo"
          required
          maxLength={255}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
          />
          Motivo activo
        </label>
        <Feedback error={error} />
        <button disabled={busy} className="api-primary">
          {busy ? 'Guardando…' : 'Guardar motivo'}
        </button>
      </form>
    </Drawer>
  )
}

function levelPreviewStyle(name: string): string {
  const lower = name.toLowerCase()
  if (lower.includes('vip') || lower.includes('diam') || lower.includes('plat')) {
    return 'bg-gradient-to-r from-black to-[#342B1D] text-champagne'
  }
  if (lower.includes('gold') || lower.includes('oro')) {
    return 'bg-gradient-to-r from-[#B8925A] to-[#7C5A30] text-ivory'
  }
  return 'bg-gradient-to-r from-[#DCE3CE] to-[#F5E9C8] text-black'
}

function LevelEditor({
  initial,
  initialRate,
  onReload,
}: {
  initial: LevelDto[]
  initialRate: string
  onReload: () => void
}) {
  const [levels, setLevels] = useState(initial)
  const [rate, setRate] = useState(initialRate)
  const [newName, setNewName] = useState('')
  const [newPoints, setNewPoints] = useState('')
  const [newDiscount, setNewDiscount] = useState('')
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const saving = useRef(false)

  function change(index: number, value: Partial<LevelDto>) {
    setLevels((current) =>
      current.map((item, position) => (index === position ? { ...item, ...value } : item)),
    )
  }

  async function saveRate(event: FormEvent) {
    event.preventDefault()
    if (saving.current) return
    saving.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await resource('/configuracion/estudio', 'PUT', { monto_por_punto: rate })
      setNotice('Tasa de puntos guardada.')
      onReload()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar la tasa.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  async function saveLevel(level: LevelDto) {
    if (saving.current) return
    const pct = Number(level.porcentaje_descuento)
    const pts = Number(level.puntos_minimos)
    if (!level.nombre.trim()) {
      setError('El nombre del nivel es obligatorio.')
      return
    }
    if (!Number.isInteger(pts) || pts < 0) {
      setError('Los puntos mínimos deben ser un número entero mayor o igual a 0.')
      return
    }
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      setError('El porcentaje de descuento debe estar entre 0 y 100.')
      return
    }
    saving.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const updated = await resource<LevelDto>(`/fidelizacion/niveles/${level.id}`, 'PATCH', {
        nombre: level.nombre.trim(),
        puntos_minimos: Number(level.puntos_minimos),
        porcentaje_descuento: level.porcentaje_descuento,
        activo: level.activo,
      })
      setLevels((current) =>
        current
          .map((item) => (item.id === updated.id ? updated : item))
          .sort((a, b) => a.puntos_minimos - b.puntos_minimos),
      )
      setNotice(`Nivel «${updated.nombre}» guardado.`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar el nivel.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  async function deleteLevel(level: LevelDto) {
    if (saving.current) return
    saving.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await request(`/fidelizacion/niveles/${level.id}`, 'DELETE')
      setLevels((current) => current.filter((item) => item.id !== level.id))
      setNotice(`Nivel «${level.nombre}» eliminado.`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo eliminar el nivel.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  async function createLevel(event: FormEvent) {
    event.preventDefault()
    if (saving.current) return
    saving.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const created = await resource<LevelDto>('/fidelizacion/niveles', 'POST', {
        nombre: newName.trim(),
        puntos_minimos: Number(newPoints),
        porcentaje_descuento: newDiscount,
        activo: true,
      })
      setLevels((current) =>
        [...current, created].sort((a, b) => a.puntos_minimos - b.puntos_minimos),
      )
      setNewName('')
      setNewPoints('')
      setNewDiscount('')
      setAdding(false)
      setNotice(`Nivel «${created.nombre}» creado.`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo crear el nivel.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  return (
    <div className="mt-6 space-y-5">
      <p className="text-sm text-stone">
        El nivel con 0 puntos mínimos es el nivel inicial permanente. Puedes editar, desactivar o
        agregar nuevos niveles ordenados por puntos mínimos.
      </p>
      <form onSubmit={saveRate} className="flex flex-wrap items-end gap-4">
        <div className="min-w-[240px] flex-1">
          <Field
            label="Monto en soles por cada punto ganado"
            type="number"
            min="0.01"
            max="9999999999.99"
            step="0.01"
            required
            disabled={busy}
            value={rate}
            onChange={(event) => setRate(event.target.value)}
          />
        </div>
        <button className="api-primary" disabled={busy}>
          {busy ? 'Guardando…' : 'Guardar tasa'}
        </button>
        <button
          type="button"
          className="api-secondary"
          disabled={busy}
          onClick={() => setAdding((v) => !v)}
        >
          {adding ? 'Cancelar nuevo nivel' : 'Nuevo nivel'}
        </button>
      </form>
      {adding && (
        <form onSubmit={createLevel} className="rounded-card border border-line bg-ivory p-5 space-y-4">
          <h3 className="font-semibold">Agregar nivel de fidelización</h3>
          <div className="grid gap-5 sm:grid-cols-3">
            <Field
              label="Nombre"
              required
              maxLength={100}
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
            />
            <Field
              label="Puntos mínimos"
              type="number"
              min="1"
              max="1000000000"
              step="1"
              required
              value={newPoints}
              onChange={(event) => setNewPoints(event.target.value)}
            />
            <Field
              label="Descuento (%)"
              type="number"
              min="0"
              max="100"
              step="0.01"
              required
              value={newDiscount}
              onChange={(event) => setNewDiscount(event.target.value)}
            />
          </div>
          <button className="api-primary" disabled={busy}>
            {busy ? 'Creando…' : 'Crear nivel'}
          </button>
        </form>
      )}
      <fieldset disabled={busy} className="space-y-5">
        {levels.map((level, index) => {
          const isInitial = level.puntos_minimos === 0
          return (
            <section key={level.id} className="rounded-card border border-line p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold tracking-wide uppercase ${levelPreviewStyle(level.nombre)}`}
                  >
                    {level.nombre}
                  </span>
                  <span className="text-xs text-stone">
                    {level.puntos_minimos} pts · {Number(level.porcentaje_descuento || 0)}% desc.
                  </span>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    level.activo
                      ? 'bg-status-active-bg text-status-active-text'
                      : 'bg-status-inactive-bg text-status-inactive-text'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`size-1.5 rounded-full ${
                      level.activo ? 'bg-status-active-dot' : 'bg-status-inactive-dot'
                    }`}
                  />
                  {level.activo ? 'Activo' : 'Inactivo'}
                </span>
              </div>
              <div className="grid gap-5 sm:grid-cols-3">
                <Field
                  label="Nombre visible"
                  required
                  maxLength={100}
                  value={level.nombre}
                  onChange={(event) => change(index, { nombre: event.target.value })}
                />
                <Field
                  label="Puntos mínimos"
                  type="number"
                  min={isInitial ? '0' : '1'}
                  max="1000000000"
                  step="1"
                  disabled={isInitial}
                  required
                  value={String(level.puntos_minimos)}
                  onChange={(event) =>
                    change(index, { puntos_minimos: Number(event.target.value || 0) })
                  }
                />
                <Field
                  label="Descuento (%)"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  required
                  value={level.porcentaje_descuento}
                  onChange={(event) => change(index, { porcentaje_descuento: event.target.value })}
                />
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    disabled={isInitial}
                    checked={level.activo}
                    onChange={(event) => change(index, { activo: event.target.checked })}
                  />
                  Nivel activo
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="api-secondary"
                    disabled={busy}
                    onClick={() => void saveLevel(level)}
                  >
                    Guardar cambios
                  </button>
                  {!isInitial && (
                    <button
                      type="button"
                      className="api-secondary text-caramel-dark"
                      disabled={busy}
                      onClick={() => void deleteLevel(level)}
                    >
                      Eliminar
                    </button>
                  )}
                </div>
              </div>
            </section>
          )
        })}
      </fieldset>
      <Feedback error={error} notice={notice} />
    </div>
  )
}

export function LoyaltyPage() {
  const levels = useApi<LevelDto[]>('/fidelizacion/niveles')
  const config = useApi<StudioConfigDto>('/configuracion/estudio')
  const reasons = useApi<DiscountReasonDto[]>('/fidelizacion/motivos-descuento')
  const movements = useApi<PointMovementDto[]>('/fidelizacion/puntos', true)
  const clients = useApi<ClientDto[]>('/clientes', true)
  const [editing, setEditing] = useState<DiscountReasonDto | 'new' | null>(null)
  const [adjusting, setAdjusting] = useState(false)
  const [notice, setNotice] = useState('')
  const clientNameMap = new Map(
    (clients.data ?? []).map((item) => [item.id, item.persona.nombre_completo]),
  )
  return (
    <main className="mx-auto max-w-6xl space-y-8 px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-5">
        <h1 className="font-display text-3xl">Fidelización</h1>
        <button
          className="api-primary"
          disabled={!clients.data?.length}
          onClick={() => setAdjusting(true)}
        >
          Ajustar puntos
        </button>
      </div>
      <section className="api-panel">
        <h2 className="font-display text-2xl">Puntos y niveles de descuento</h2>
        <Feedback
          loading={levels.loading || config.loading}
          error={levels.error || config.error}
          onRetry={() => {
            levels.reload()
            config.reload()
          }}
        />
        {levels.data && config.data && (
          <LevelEditor
            initial={levels.data}
            initialRate={config.data.monto_por_punto}
            onReload={() => {
              levels.reload()
              config.reload()
            }}
          />
        )}
      </section>
      <section className="api-panel">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-2xl">Motivos de descuento manual</h2>
          <button className="api-secondary" onClick={() => setEditing('new')}>
            Nuevo motivo
          </button>
        </div>
        <Feedback
          loading={reasons.loading}
          error={reasons.error}
          notice={notice}
          onRetry={reasons.reload}
        />
        <div className="mt-5 divide-y divide-line">
          {reasons.data?.map((reason) => (
            <div key={reason.id} className="flex flex-wrap items-center justify-between gap-4 py-4 text-sm">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-semibold text-graphite">{reason.nombre}</span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    reason.activo
                      ? 'bg-status-active-bg text-status-active-text'
                      : 'bg-status-inactive-bg text-status-inactive-text'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`size-1.5 rounded-full ${
                      reason.activo ? 'bg-status-active-dot' : 'bg-status-inactive-dot'
                    }`}
                  />
                  {reason.activo ? 'Activo' : 'Inactivo'}
                </span>
              </div>
              <button className="api-secondary" onClick={() => setEditing(reason)}>
                Editar
              </button>
            </div>
          ))}
        </div>
        {reasons.data?.length === 0 && (
          <p className="mt-5 text-sm text-stone">
            Todavía no hay motivos de descuento configurados.
          </p>
        )}
      </section>
      <section className="api-panel">
        <h2 className="font-display text-2xl">Movimientos recientes de puntos</h2>
        <Feedback
          loading={movements.loading}
          error={movements.error}
          onRetry={movements.reload}
        />
        <div className="mt-5 divide-y divide-line">
          {(movements.data ?? []).slice(0, 30).map((mov) => (
            <div
              key={mov.id}
              className="flex flex-wrap items-center justify-between gap-4 py-4 text-sm"
            >
              <div>
                <p className="font-semibold">
                  {clientNameMap.get(mov.id_cliente) ?? `Cliente #${mov.id_cliente}`} ·{' '}
                  <span className="capitalize text-stone">{mov.tipo}</span>
                </p>
                {mov.motivo && <p className="mt-1 text-stone">{mov.motivo}</p>}
              </div>
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${
                  mov.puntos >= 0
                    ? 'bg-status-active-bg text-status-active-text'
                    : 'bg-status-inactive-bg text-status-inactive-text'
                }`}
              >
                {mov.puntos > 0 ? `+${mov.puntos}` : mov.puntos} pts
              </span>
            </div>
          ))}
        </div>
        {!movements.loading && (movements.data?.length ?? 0) === 0 && (
          <p className="mt-5 text-sm text-stone">Aún no hay movimientos de puntos registrados.</p>
        )}
      </section>
      {editing && (
        <ReasonEditor
          initial={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            reasons.reload()
            setNotice('Motivo guardado correctamente.')
          }}
        />
      )}
      {adjusting && clients.data && (
        <PointAdjustmentModal
          clients={clients.data}
          onClose={() => setAdjusting(false)}
          onSaved={() => {
            setAdjusting(false)
            movements.reload()
            setNotice('Ajuste de puntos registrado correctamente.')
          }}
        />
      )}
    </main>
  )
}
