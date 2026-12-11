import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { request, resource } from '../../shared/api/http'
import { useApi } from '../../shared/api/useApi'
import type {
  NotificationChannelDto,
  NotificationsConfigDto,
  ScheduleDto,
  StudioClosureDto,
  StudioConfigDto,
} from '../../shared/api/types'
import { format12HourRange, todayKey } from '../../shared/agenda/dates'
import { Feedback, Field } from '../../shared/components/Forms'
import { ScheduleEditor } from './ScheduleEditor'

function formatMinutesEquivalent(raw: string): string {
  const total = Number(raw)
  if (!Number.isFinite(total) || total <= 0) return ''
  const days = Math.floor(total / 1440)
  const hours = Math.floor((total % 1440) / 60)
  const mins = total % 60
  const parts: string[] = []
  if (days) parts.push(`${days} ${days === 1 ? 'día' : 'días'}`)
  if (hours) parts.push(`${hours} h`)
  if (mins) parts.push(`${mins} min`)
  return parts.join(' ')
}

function StudioEditor({
  initial,
  initialNotifications,
}: {
  initial: StudioConfigDto
  initialNotifications: NotificationsConfigDto
}) {
  const [rate, setRate] = useState(initial.monto_por_punto)
  const [minutes, setMinutes] = useState(String(initial.anticipacion_recordatorio_min))
  const [channels, setChannels] = useState<NotificationChannelDto[]>(initialNotifications.canales)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const saving = useRef(false)

  function toggleChannel(id: number, active: boolean) {
    setChannels((current) =>
      current.map((ch) => (ch.id === id ? { ...ch, activo: active } : ch)),
    )
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving.current) return
    saving.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await resource('/configuracion/estudio', 'PUT', {
        monto_por_punto: rate,
        anticipacion_recordatorio_min: Number(minutes),
      })
      await resource('/configuracion/notificaciones', 'PUT', {
        anticipacion_recordatorio_min: Number(minutes),
        canales: channels.map((ch) => ({ id: ch.id, activo: ch.activo })),
      })
      setNotice('Configuración del estudio guardada.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar la configuración.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} className="mt-6 space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Soles por punto de fidelización"
          type="number"
          min="0.01"
          max="9999999999.99"
          step="0.01"
          required
          value={rate}
          onChange={(event) => setRate(event.target.value)}
        />
        <div className="space-y-2.5">
          <Field
            label="Anticipación del recordatorio en minutos"
            type="number"
            min="1"
            max="10080"
            step="1"
            required
            value={minutes}
            onChange={(event) => setMinutes(event.target.value)}
          />
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {formatMinutesEquivalent(minutes) && (
              <span className="font-semibold text-graphite">
                Equivale a {formatMinutesEquivalent(minutes)}
              </span>
            )}
            <span className="text-stone">· Atajos:</span>
            {[
              ['2 h', '120'],
              ['12 h', '720'],
              ['24 h', '1440'],
              ['48 h', '2880'],
            ].map(([label, val]) => (
              <button
                key={val}
                type="button"
                onClick={() => setMinutes(val)}
                className={`cursor-pointer rounded-full px-2.5 py-1 font-semibold transition ${
                  minutes === val
                    ? 'bg-champagne text-black'
                    : 'border border-line bg-white text-stone hover:bg-sand hover:text-graphite'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold">Canales de avisos activos</p>
        <div className="flex flex-wrap gap-5 pt-1">
          {channels.map((ch) => (
            <label key={ch.id} className="flex items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={ch.activo}
                onChange={(event) => toggleChannel(ch.id, event.target.checked)}
              />
              {ch.nombre}
            </label>
          ))}
        </div>
      </div>
      <Feedback error={error} notice={notice} />
      <button className="api-primary" disabled={busy}>
        {busy ? 'Guardando…' : 'Guardar configuración'}
      </button>
    </form>
  )
}

function ClosuresSection() {
  const closures = useApi<StudioClosureDto[]>('/configuracion/cierres-estudio')
  const [fecha, setFecha] = useState('')
  const [allDay, setAllDay] = useState(true)
  const [horaInicio, setHoraInicio] = useState('10:00')
  const [horaFin, setHoraFin] = useState('14:00')
  const [motivo, setMotivo] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function addClosure(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (!fecha || fecha < todayKey()) {
      setError('Selecciona una fecha actual o futura para el cierre.')
      return
    }
    if (!motivo.trim()) {
      setError('Indica el motivo del cierre.')
      return
    }
    if (!allDay && (!horaInicio || !horaFin || horaFin <= horaInicio)) {
      setError('La hora de fin debe ser posterior a la hora de inicio.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await resource('/configuracion/cierres-estudio', 'POST', {
        fecha,
        hora_inicio: allDay ? null : horaInicio,
        hora_fin: allDay ? null : horaFin,
        motivo: motivo.trim(),
      })
      setFecha('')
      setMotivo('')
      setAllDay(true)
      setNotice('Cierre registrado.')
      closures.reload()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo registrar el cierre.')
    } finally {
      setBusy(false)
    }
  }

  async function removeClosure(id: number) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await request(`/configuracion/cierres-estudio/${id}`, 'DELETE')
      setNotice('Cierre eliminado.')
      closures.reload()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo eliminar el cierre.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="api-panel">
      <h2 className="font-display text-2xl">Cierres y feriados del estudio</h2>
      <p className="mt-2 text-sm text-stone">
        Registra días no laborables o cierres parciales que bloquean nuevas reservas.
      </p>
      <form onSubmit={addClosure} className="mt-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Fecha"
            type="date"
            min={todayKey()}
            required
            value={fecha}
            onChange={(event) => setFecha(event.target.value)}
          />
          <Field
            label="Motivo"
            maxLength={255}
            required
            value={motivo}
            onChange={(event) => setMotivo(event.target.value)}
          />
        </div>
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={allDay}
            onChange={(event) => setAllDay(event.target.checked)}
          />
          Todo el día
        </label>
        {!allDay && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Hora inicio"
              type="time"
              required
              value={horaInicio}
              onChange={(event) => setHoraInicio(event.target.value)}
            />
            <Field
              label="Hora fin"
              type="time"
              required
              value={horaFin}
              onChange={(event) => setHoraFin(event.target.value)}
            />
          </div>
        )}
        <Feedback error={error || closures.error} notice={notice} loading={closures.loading} />
        <button className="api-primary" disabled={busy}>
          {busy ? 'Guardando…' : 'Registrar cierre'}
        </button>
      </form>
      {(closures.data?.length ?? 0) > 0 && (
        <div className="mt-6 divide-y divide-line border-t border-line">
          {closures.data!.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div>
                <p className="font-semibold">
                  {c.fecha}{' '}
                  <span className="font-normal text-stone">
                    · {c.hora_inicio && c.hora_fin ? format12HourRange(c.hora_inicio, c.hora_fin) : 'Todo el día'}
                  </span>
                </p>
                <p className="text-stone">{c.motivo}</p>
              </div>
              <button
                type="button"
                className="api-secondary text-caramel-dark"
                disabled={busy}
                onClick={() => void removeClosure(c.id)}
              >
                Eliminar
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export function SettingsPage() {
  const schedule = useApi<ScheduleDto[]>('/configuracion/horario-estudio')
  const config = useApi<StudioConfigDto>('/configuracion/estudio')
  const notifications = useApi<NotificationsConfigDto>('/configuracion/notificaciones')
  return (
    <main className="mx-auto max-w-5xl space-y-8 px-5 py-8 sm:px-8">
      <h1 className="font-display text-3xl">Configuración del estudio</h1>
      <section className="api-panel">
        <h2 className="mb-6 font-display text-2xl">Horario de atención</h2>
        <Feedback loading={schedule.loading} error={schedule.error} onRetry={schedule.reload} />
        {schedule.data && (
          <ScheduleEditor
            initial={schedule.data}
            onSave={async (rows) => {
              await resource('/configuracion/horario-estudio', 'PUT', { horario: rows })
            }}
          />
        )}
      </section>
      <section className="api-panel">
        <h2 className="font-display text-2xl">Estudio, puntos y recordatorios</h2>
        <Feedback
          loading={config.loading || notifications.loading}
          error={config.error || notifications.error}
          onRetry={() => {
            config.reload()
            notifications.reload()
          }}
        />
        {config.data && notifications.data && (
          <StudioEditor initial={config.data} initialNotifications={notifications.data} />
        )}
      </section>
      <ClosuresSection />
    </main>
  )
}
