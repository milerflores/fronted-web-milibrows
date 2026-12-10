import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useApi } from '../../shared/api/useApi'
import type {
  AvailabilityDto,
  PublicStylistDto,
  ScheduleDto,
  ServiceCatalogDto,
} from '../../shared/api/types'
import { ApiError, resource } from '../../shared/api/http'
import {
  groupServices,
  mapPublicStylist,
  mapService,
  mapServiceCategory,
} from '../../shared/agenda/agendaService'
import {
  addDays,
  dateFromKey,
  dateKey,
  endTime,
  format12Hour,
  formatDuration,
  formatHumanDate,
  formatStudioDays,
  todayKey,
} from '../../shared/agenda/dates'
import { availableStartTimes } from '../../shared/agenda/availability'
import { hoursLabel, useStudioRules } from '../../shared/agenda/serviceLimit'
import type { Service } from '../../shared/agenda/types'
import type { BookingSelection } from '../../shared/components/BookingForm'
import { Feedback } from '../../shared/components/Forms'

const money = new Intl.NumberFormat('es-PE', {
  style: 'currency',
  currency: 'PEN',
})
const ANY = 'any'
const STRIP_DAYS = 14
const SEARCH_DAYS = 60

type Step = 1 | 2 | 3
type Assignment = { stylistId: string; startTime: string }

const isoWeekday = (key: string) => dateFromKey(key).getDay() || 7

/** Estilista que puede empezar a la hora indicada; con "sin preferencia" toma la primera libre. */
function resolveStylist(list: AvailabilityDto[] | null | undefined, choice: string, time: string) {
  const open = (list ?? []).filter((item) => item.intervalos.length > 0)
  if (choice !== ANY) return open.find((item) => String(item.id_empleado) === choice)
  return open.find((item) => availableStartTimes(item).includes(time))
}

function timesFor(list: AvailabilityDto[] | null | undefined, choice: string) {
  const open = (list ?? []).filter((item) => item.intervalos.length > 0)
  if (choice !== ANY)
    return availableStartTimes(open.find((item) => String(item.id_empleado) === choice))
  return [...new Set(open.flatMap((item) => availableStartTimes(item)))].sort()
}

export function BookingWizard({
  initialServiceId,
  onSave,
  signedIn,
  onRequireAuth,
}: {
  initialServiceId?: string
  onSave: (input: BookingSelection) => Promise<void>
  signedIn: boolean
  onRequireAuth: () => void
}) {
  const catalog = useApi<ServiceCatalogDto>('/servicios', false, true)
  const team = useApi<PublicStylistDto[]>('/estilistas')
  const studioSchedule = useApi<ScheduleDto[]>('/horario-estudio')
  const { maxServices, minHoursToChange } = useStudioRules()
  const openWeekdays = new Set((studioSchedule.data ?? []).map((row) => row.dia_semana))
  const isClosed = (key: string) => openWeekdays.size > 0 && !openWeekdays.has(isoWeekday(key))
  const studioDays = formatStudioDays(studioSchedule.data)
  const photos = new Map((team.data ?? []).map(mapPublicStylist).map((s) => [s.id, s.imageUrl]))

  const [requestedStep, setStep] = useState<Step>(initialServiceId ? 2 : 1)
  const [serviceIds, setServiceIds] = useState<string[]>(initialServiceId ? [initialServiceId] : [])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [date, setDate] = useState(todayKey)
  const [stylistChoice, setStylistChoice] = useState(ANY)
  const [startTime, setStartTime] = useState('')
  const [perService, setPerService] = useState(false)
  const [assignments, setAssignments] = useState<Record<string, Assignment>>({})
  const [perServiceData, setPerServiceData] = useState<{
    key: string
    data: Record<string, AvailabilityDto[]>
  }>({ key: '', data: {} })
  const [search, setSearch] = useState<{ busy: boolean; message: string }>({
    busy: false,
    message: '',
  })
  const searchRun = useRef(0)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const stepRefs = useRef<Record<Step, HTMLHeadingElement | null>>({
    1: null,
    2: null,
    3: null,
  })
  const movedStep = useRef(false)

  const services = (catalog.data?.datos ?? []).filter((s) => s.activo).map(mapService)
  const groups = groupServices(services, (catalog.data?.categorias ?? []).map(mapServiceCategory))
  const selected = services.filter((s) => serviceIds.includes(s.id))
  const validIds = selected.map((s) => s.id)
  const validIdsKey = validIds.join(',')
  // Si el servicio de partida ya no existe, se vuelve a la elección de servicios.
  const limitReached = selected.length >= maxServices
  const overLimit = selected.length > maxServices
  const step: Step = catalog.data && (!selected.length || overLimit) ? 1 : requestedStep
  const multiMode = perService && selected.length > 1
  const duration = selected.reduce((sum, s) => sum + s.duration, 0)
  const total = selected.reduce((sum, s) => sum + s.price, 0)

  // Disponibilidad conjunta (una estilista para todos los servicios).
  const params = new URLSearchParams({ fecha: date })
  validIds.forEach((id) => params.append('ids_servicios[]', id))
  const availability = useApi<AvailabilityDto[]>(
    step >= 2 && !multiMode && selected.length ? `/disponibilidad?${params}` : null,
  )
  const openStylists = (availability.data ?? []).filter((item) => item.intervalos.length > 0)
  const times = timesFor(availability.data, stylistChoice)
  const stylist = resolveStylist(availability.data, stylistChoice, startTime)

  // Disponibilidad por servicio (opciones avanzadas).
  const perServiceKey = step >= 2 && multiMode && validIdsKey ? `${date}|${validIdsKey}` : ''
  const loadingPerService = !!perServiceKey && perServiceData.key !== perServiceKey
  useEffect(() => {
    if (!perServiceKey) return
    let active = true
    Promise.all(
      validIdsKey.split(',').map(async (id) => {
        const q = new URLSearchParams({ fecha: date })
        q.append('ids_servicios[]', id)
        return [id, await resource<AvailabilityDto[]>(`/disponibilidad?${q}`)] as const
      }),
    )
      .then((entries) => {
        if (active)
          setPerServiceData({
            key: perServiceKey,
            data: Object.fromEntries(entries),
          })
      })
      .catch(() => {
        if (active) setPerServiceData({ key: perServiceKey, data: {} })
      })
    return () => {
      active = false
    }
  }, [perServiceKey, date, validIdsKey])

  useEffect(() => {
    if (!movedStep.current) return
    const heading = stepRefs.current[step]
    heading?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    heading?.focus({ preventScroll: true })
  }, [step])

  // Citas resultantes: en modo simple los servicios van seguidos con la misma estilista.
  const lines: BookingSelection['services'] = []
  if (multiMode) {
    for (const svc of selected) {
      const assign = assignments[svc.id]
      const list = perServiceData.data[svc.id]
      const emp = assign && resolveStylist(list, assign.stylistId, assign.startTime)
      if (
        !assign?.startTime ||
        !emp ||
        !timesFor(list, assign.stylistId).includes(assign.startTime)
      )
        break
      lines.push({
        serviceId: svc.id,
        stylistId: String(emp.id_empleado),
        startTime: assign.startTime,
      })
    }
  } else if (stylist && times.includes(startTime)) {
    let cursor = startTime
    for (const svc of selected) {
      lines.push({
        serviceId: svc.id,
        stylistId: String(stylist.id_empleado),
        startTime: cursor,
      })
      cursor = endTime(cursor, svc.duration)
    }
  }
  const scheduleReady = selected.length > 0 && !overLimit && lines.length === selected.length
  const stylistNames = new Map<string, string>()
  Object.values(perServiceData.data)
    .flat()
    .concat(availability.data ?? [])
    .forEach((item) => stylistNames.set(String(item.id_empleado), item.nombre_completo))
  const sortedLines = [...lines].sort((a, b) => a.startTime.localeCompare(b.startTime))
  const firstStart = sortedLines[0]?.startTime
  const lastEnd = sortedLines.reduce((latest, line) => {
    const svc = selected.find((s) => s.id === line.serviceId)
    const end = svc ? endTime(line.startTime, svc.duration) : line.startTime
    return end > latest ? end : latest
  }, '')

  function goTo(next: Step) {
    movedStep.current = true
    setError('')
    setStep(next)
  }

  function toggleService(id: string) {
    setServiceIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : current.length < maxServices
          ? [...current, id]
          : current,
    )
    setStartTime('')
    setAssignments({})
  }

  function changeDate(value: string) {
    searchRun.current += 1
    setSearch({ busy: false, message: '' })
    setDate(value)
    setStartTime('')
    setAssignments({})
  }

  async function findNextAvailableDay() {
    const run = ++searchRun.current
    setSearch({ busy: true, message: '' })
    const base = dateFromKey(date)
    try {
      for (let offset = 1; offset <= SEARCH_DAYS; offset++) {
        const key = dateKey(addDays(base, offset))
        if (isClosed(key)) continue
        const q = new URLSearchParams({ fecha: key })
        validIds.forEach((id) => q.append('ids_servicios[]', id))
        const data = await resource<AvailabilityDto[]>(`/disponibilidad?${q}`)
        if (run !== searchRun.current) return
        if (timesFor(data, stylistChoice).length) {
          changeDate(key)
          return
        }
      }
      setSearch({
        busy: false,
        message: 'No encontramos horarios en los próximos dos meses. Prueba con otra estilista.',
      })
    } catch {
      if (run === searchRun.current)
        setSearch({
          busy: false,
          message: 'No pudimos buscar el próximo día disponible.',
        })
    }
  }

  async function confirm() {
    if (savingRef.current) return
    setError('')
    if (!signedIn) {
      onRequireAuth()
      return
    }
    if (!scheduleReady) {
      setError('Elige un horario disponible para cada servicio.')
      goTo(2)
      return
    }
    savingRef.current = true
    setSaving(true)
    try {
      await onSave({ date, services: lines })
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'No se pudo confirmar la cita.'
      if (cause instanceof ApiError && (cause.status === 409 || cause.status === 422)) {
        setStartTime('')
        setAssignments({})
        availability.reload()
        setPerServiceData({ key: '', data: {} })
        goTo(2)
        setError(`${message} Elige otro horario, por favor.`)
      } else {
        setError(message)
      }
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const loading =
    catalog.loading || availability.loading || loadingPerService || search.busy || saving
  const cta =
    step === 1
      ? {
          label: 'Continuar: fecha y hora',
          disabled: !selected.length || overLimit || catalog.loading,
          run: () => goTo(2),
        }
      : step === 2
        ? {
            label: 'Revisar mi reserva',
            disabled: !scheduleReady || loading,
            run: () => goTo(3),
          }
        : {
            label: saving
              ? 'Confirmando…'
              : signedIn
                ? 'Confirmar cita'
                : 'Iniciar sesión para confirmar',
            disabled: saving || !scheduleReady,
            run: () => void confirm(),
          }
  const ctaHint =
    step === 1 && !selected.length
      ? 'Elige al menos un servicio.'
      : step === 1 && overLimit
        ? `Máximo ${maxServices} ${maxServices === 1 ? 'servicio' : 'servicios'} por cita.`
        : step === 2 && !scheduleReady
          ? 'Elige día y hora para continuar.'
          : ''

  // ---------- Paso 1: servicios ----------
  const normalized = query.trim().toLowerCase()
  const visibleGroups = groups
    .filter((group) => !category || group.key === category)
    .map((group) => ({
      ...group,
      services: group.services.filter(
        (s) => !normalized || s.name.toLowerCase().includes(normalized),
      ),
    }))
    .filter((group) => group.services.length)

  const servicesStep = (
    <>
      {limitReached && (
        <p className="mt-3 rounded-card bg-sand px-4 py-3 text-sm">
          Llegaste al máximo de servicios para esta cita. Si quieres otro tratamiento, puedes
          reservar una nueva cita después de confirmar esta, o quitar uno para cambiarlo.
        </p>
      )}
      {overLimit && (
        <p
          role="alert"
          className="mt-3 rounded-card bg-[#FAF0EA] px-4 py-3 text-sm text-caramel-dark"
        >
          Quita{' '}
          {selected.length - maxServices === 1
            ? 'un servicio'
            : `${selected.length - maxServices} servicios`}{' '}
          para continuar.
        </p>
      )}
      <Feedback loading={catalog.loading} error={catalog.error} onRetry={catalog.reload} />
      {!catalog.loading && !catalog.error && !services.length && (
        <p className="mt-4 text-stone">Aún no hay servicios disponibles para reservar.</p>
      )}
      {services.length > 0 && (
        <div className="mt-5 space-y-4">
          {services.length > 8 && (
            <input
              type="search"
              className="api-input"
              placeholder="Buscar servicio…"
              aria-label="Buscar servicio"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          )}
          {groups.length > 1 && (
            <div role="group" aria-label="Filtrar por categoría" className="flex flex-wrap gap-2">
              {[{ key: '', title: 'Todos' }, ...groups].map((group) => (
                <Chip
                  key={group.key || 'all'}
                  active={category === group.key}
                  onClick={() => setCategory(group.key)}
                >
                  {group.title}
                </Chip>
              ))}
            </div>
          )}
          {visibleGroups.map((group) => (
            <div key={group.key}>
              {groups.length > 1 && !category && (
                <h4 className="mb-2 text-xs font-semibold tracking-[0.18em] text-stone uppercase">
                  {group.title}
                </h4>
              )}
              <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-white">
                {group.services.map((service) => (
                  <ServiceRow
                    key={service.id}
                    service={service}
                    checked={serviceIds.includes(service.id)}
                    disabled={limitReached && !serviceIds.includes(service.id)}
                    onToggle={() => toggleService(service.id)}
                  />
                ))}
              </ul>
            </div>
          ))}
          {!visibleGroups.length && (
            <p className="text-sm text-stone">No hay servicios que coincidan con tu búsqueda.</p>
          )}
        </div>
      )}
    </>
  )

  // ---------- Paso 2: fecha, estilista y hora ----------
  const today = todayKey()
  const strip = Array.from({ length: STRIP_DAYS }, (_, i) =>
    dateKey(addDays(dateFromKey(today), i)),
  )
  const noSlots =
    !multiMode &&
    !availability.loading &&
    !availability.error &&
    !!availability.data &&
    !times.length

  const scheduleStep = (
    <div className="space-y-7">
      <div>
        <h4 className="text-sm font-semibold">Día</h4>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-2" role="radiogroup" aria-label="Día">
          {strip.map((key) => {
            const day = dateFromKey(key)
            const closed = isClosed(key)
            const active = key === date
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={closed || saving}
                onClick={() => changeDate(key)}
                title={closed ? 'El estudio no atiende este día' : undefined}
                className={`flex w-16 shrink-0 cursor-pointer flex-col items-center rounded-2xl border px-2 py-2.5 text-xs transition focus-visible:outline-2 focus-visible:outline-gold disabled:cursor-not-allowed disabled:opacity-40 ${
                  active
                    ? 'border-gold bg-champagne text-black'
                    : 'border-line bg-white hover:border-gold/60'
                }`}
              >
                <span className="capitalize">
                  {key === today
                    ? 'Hoy'
                    : day.toLocaleDateString('es-PE', { weekday: 'short' }).replace('.', '')}
                </span>
                <span className="mt-0.5 font-display text-xl font-semibold">{day.getDate()}</span>
                <span className="capitalize text-stone">
                  {day.toLocaleDateString('es-PE', { month: 'short' }).replace('.', '')}
                </span>
              </button>
            )
          })}
        </div>
        <label className="mt-2 inline-flex items-center gap-2 text-xs text-stone">
          ¿Otra fecha?
          <input
            type="date"
            className="rounded-lg border border-line bg-white px-2 py-1 text-xs text-graphite"
            min={today}
            value={date}
            disabled={saving}
            onChange={(event) => event.target.value && changeDate(event.target.value)}
          />
        </label>
      </div>

      {!multiMode && (
        <>
          <Feedback
            loading={availability.loading}
            error={availability.error}
            onRetry={availability.reload}
          />
          {availability.data && openStylists.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold">Estilista</h4>
              <div role="radiogroup" aria-label="Estilista" className="mt-3 flex flex-wrap gap-2.5">
                <StylistCard
                  name="Sin preferencia"
                  hint="La primera disponible"
                  active={stylistChoice === ANY}
                  onClick={() => {
                    setStylistChoice(ANY)
                    setStartTime('')
                  }}
                />
                {openStylists.map((item) => (
                  <StylistCard
                    key={item.id_empleado}
                    name={item.nombre_completo}
                    imageUrl={photos.get(String(item.id_empleado))}
                    active={stylistChoice === String(item.id_empleado)}
                    onClick={() => {
                      setStylistChoice(String(item.id_empleado))
                      setStartTime('')
                    }}
                  />
                ))}
              </div>
            </div>
          )}
          {times.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold">Hora</h4>
              <TimeChips
                times={times}
                value={startTime}
                disabled={saving}
                onChange={setStartTime}
                label="Hora"
              />
              {stylistChoice === ANY && stylist && startTime && (
                <p className="mt-3 text-xs text-stone">Te atenderá {stylist.nombre_completo}.</p>
              )}
            </div>
          )}
          {noSlots && (
            <NoSlots
              text={`No hay horarios para ${formatHumanDate(date).toLowerCase()}${
                stylistChoice !== ANY ? ' con esta estilista' : ''
              }.${studioDays ? ` Atendemos de ${studioDays}.` : ''}`}
              busy={search.busy}
              message={search.message}
              onSearch={() => void findNextAvailableDay()}
              extra={
                selected.length > 1
                  ? 'También puedes elegir una estilista distinta por servicio en "Opciones avanzadas".'
                  : undefined
              }
            />
          )}
        </>
      )}

      {multiMode && (
        <div className="space-y-4">
          {loadingPerService && <Feedback loading />}
          {!loadingPerService &&
            selected.map((svc) => {
              const assign = assignments[svc.id] ?? {
                stylistId: ANY,
                startTime: '',
              }
              const list = perServiceData.data[svc.id]
              const open = (list ?? []).filter((item) => item.intervalos.length > 0)
              const slotTimes = timesFor(list, assign.stylistId)
              const update = (patch: Partial<Assignment>) =>
                setAssignments((current) => ({
                  ...current,
                  [svc.id]: { ...assign, ...patch },
                }))
              return (
                <div
                  key={svc.id}
                  className="space-y-4 rounded-card border border-line bg-white p-4"
                >
                  <p className="text-sm font-semibold">
                    {svc.name} · {formatDuration(svc.duration)}
                  </p>
                  {open.length ? (
                    <>
                      <div
                        role="radiogroup"
                        aria-label={`Estilista para ${svc.name}`}
                        className="flex flex-wrap gap-2"
                      >
                        <Chip
                          active={assign.stylistId === ANY}
                          onClick={() => update({ stylistId: ANY, startTime: '' })}
                        >
                          Sin preferencia
                        </Chip>
                        {open.map((item) => (
                          <Chip
                            key={item.id_empleado}
                            active={assign.stylistId === String(item.id_empleado)}
                            onClick={() =>
                              update({
                                stylistId: String(item.id_empleado),
                                startTime: '',
                              })
                            }
                          >
                            {item.nombre_completo}
                          </Chip>
                        ))}
                      </div>
                      <TimeChips
                        times={slotTimes}
                        value={assign.startTime}
                        disabled={saving}
                        onChange={(time) => update({ startTime: time })}
                        label={`Hora para ${svc.name}`}
                      />
                    </>
                  ) : (
                    <p className="text-sm text-stone">
                      No hay horarios para este servicio en la fecha elegida.
                    </p>
                  )}
                </div>
              )
            })}
        </div>
      )}

      {selected.length > 1 && (
        <details
          className="group rounded-card border border-line bg-white/70 px-4 py-3"
          open={perService}
        >
          <summary className="cursor-pointer text-sm font-semibold text-stone select-none">
            Opciones avanzadas
          </summary>
          <label className="mt-3 flex cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="accent-[#C9A24B]"
              checked={perService}
              disabled={saving}
              onChange={(event) => {
                setPerService(event.target.checked)
                setStartTime('')
                setAssignments({})
              }}
            />
            Elegir estilista y horario distinto por servicio
          </label>
        </details>
      )}
    </div>
  )

  // ---------- Paso 3: revisión ----------
  const reviewStep = (
    <div className="space-y-5">
      <div className="rounded-2xl border border-gold/40 bg-champagne/25 p-5">
        <p className="text-xs font-bold tracking-wide text-caramel-dark uppercase">
          Resumen de tu visita
        </p>
        <p className="mt-2 font-display text-2xl capitalize">
          {formatHumanDate(date, { relative: false, includeYear: true })}
        </p>
        <p className="mt-1 text-sm">
          {firstStart && format12Hour(firstStart)} – {lastEnd && format12Hour(lastEnd)} ·{' '}
          {formatDuration(duration)}
        </p>
        {!multiMode && stylist && (
          <p className="mt-1 text-sm text-stone">Con {stylist.nombre_completo}</p>
        )}
      </div>
      <ul className="divide-y divide-line">
        {sortedLines.map((line) => {
          const svc = selected.find((s) => s.id === line.serviceId)
          if (!svc) return null
          return (
            <li
              key={line.serviceId}
              className="flex items-start justify-between gap-4 py-3 text-sm"
            >
              <div>
                <p className="font-semibold">{svc.name}</p>
                <p className="mt-0.5 text-stone">
                  {format12Hour(line.startTime)} · {formatDuration(svc.duration)}
                  {multiMode ? ` · ${stylistNames.get(line.stylistId) ?? ''}` : ''}
                </p>
              </div>
              <strong className="whitespace-nowrap">{money.format(svc.price)}</strong>
            </li>
          )
        })}
      </ul>
      <div className="flex items-center justify-between border-t border-line pt-4">
        <span className="text-sm font-semibold text-stone">Total estimado</span>
        <strong className="font-display text-2xl">{money.format(total)}</strong>
      </div>
      <p className="text-xs text-stone">
        Precios incluyen IGV. Si tienes descuento por nivel en MiliBrows Club, se aplicará
        automáticamente al confirmar. El pago se realiza en el estudio · Jirón Alberto Montellanos
        289, Lima.
        {minHoursToChange > 0 &&
          ` Puedes cancelar o reprogramar hasta ${hoursLabel(minHoursToChange)} antes de tu cita.`}
      </p>
    </div>
  )

  const summaries: Record<Step, string> = {
    1: selected.length
      ? `${selected.map((s) => s.name).join(', ')} · ${formatDuration(duration)} · ${money.format(total)}`
      : '',
    2: scheduleReady
      ? `${formatHumanDate(date)} · ${firstStart ? format12Hour(firstStart) : ''}${
          !multiMode && stylist ? ` · ${stylist.nombre_completo}` : ''
        }`
      : '',
    3: '',
  }
  const canOpen = (target: Step) =>
    target === 1 ||
    (target === 2 && selected.length > 0 && !overLimit) ||
    (target === 3 && scheduleReady)

  const steps: { id: Step; title: string; locked: string; body: ReactNode }[] = [
    { id: 1, title: 'Elige tus servicios', locked: '', body: servicesStep },
    {
      id: 2,
      title: 'Fecha, estilista y hora',
      locked: 'Elige al menos un servicio para continuar.',
      body: scheduleStep,
    },
    {
      id: 3,
      title: 'Revisa y confirma',
      locked: 'Elige tu horario para revisar la reserva.',
      body: reviewStep,
    },
  ]

  const summaryCard = (
    <div className="space-y-4">
      <p className="text-xs font-bold tracking-wide text-stone uppercase">Tu reserva</p>
      {selected.length ? (
        <ul className="space-y-2 text-sm">
          {selected.map((svc) => (
            <li key={svc.id} className="flex justify-between gap-3">
              <span className="min-w-0">{svc.name}</span>
              <span className="whitespace-nowrap text-stone">{money.format(svc.price)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-stone">Aún no has elegido servicios.</p>
      )}
      {scheduleReady && <p className="rounded-xl bg-sand px-3 py-2 text-sm">{summaries[2]}</p>}
      <div className="flex items-center justify-between border-t border-line pt-3">
        <span className="text-sm text-stone">{formatDuration(duration)}</span>
        <strong className="font-display text-xl">{money.format(total)}</strong>
      </div>
      <Feedback error={error} />
      <button
        type="button"
        className="api-primary w-full"
        disabled={cta.disabled}
        onClick={cta.run}
      >
        {cta.label}
      </button>
      {ctaHint && <p className="text-center text-xs text-stone">{ctaHint}</p>}
    </div>
  )

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
      <ol aria-label="Pasos de la reserva" className="space-y-4">
        {steps.map(({ id, title, locked, body }) => {
          const open = step === id
          const done = id < step && !!summaries[id]
          const reachable = canOpen(id)
          return (
            <li
              key={id}
              aria-current={open ? 'step' : undefined}
              className={`rounded-[18px] border bg-white p-5 transition sm:p-6 ${
                open ? 'border-gold/60 shadow-card' : 'border-line'
              } ${!open && !reachable ? 'opacity-60' : ''}`}
            >
              <div className="flex items-start gap-4">
                <span
                  aria-hidden="true"
                  className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold ${
                    done
                      ? 'bg-sage-dark text-ivory'
                      : open
                        ? 'bg-champagne text-black'
                        : 'bg-sand text-stone'
                  }`}
                >
                  {done ? '✓' : id}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3
                      ref={(node) => {
                        stepRefs.current[id] = node
                      }}
                      tabIndex={-1}
                      className="scroll-mt-6 font-display text-xl outline-none sm:text-2xl"
                    >
                      <span className="sr-only">Paso {id}: </span>
                      {title}
                    </h3>
                    {!open && reachable && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => goTo(id)}
                        className="cursor-pointer text-sm font-semibold text-caramel-dark underline-offset-4 hover:underline disabled:opacity-50"
                      >
                        {done ? 'Editar' : 'Abrir'}
                      </button>
                    )}
                  </div>
                  {!open && done && <p className="mt-1 text-sm text-stone">{summaries[id]}</p>}
                  {!open && !reachable && locked && (
                    <p className="mt-1 text-sm text-stone">{locked}</p>
                  )}
                </div>
              </div>
              {open && <div className="mt-5 sm:pl-[52px]">{body}</div>}
              {open && step > 1 && (
                <div className="mt-6 sm:pl-[52px]">
                  <button
                    type="button"
                    className="api-secondary"
                    disabled={saving}
                    onClick={() => goTo((step - 1) as Step)}
                  >
                    ← Volver
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ol>

      <aside className="hidden rounded-[18px] border border-line bg-white p-6 shadow-card lg:sticky lg:top-6 lg:block">
        {summaryCard}
      </aside>

      <div className="sticky bottom-3 z-10 rounded-2xl border border-line bg-white/95 px-4 py-3 shadow-card backdrop-blur lg:hidden">
        <Feedback error={error} />
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 text-sm">
            <p className="font-semibold">
              {selected.length} {selected.length === 1 ? 'servicio' : 'servicios'} ·{' '}
              {money.format(total)}
            </p>
            <p className="truncate text-xs text-stone">
              {ctaHint || summaries[2] || formatDuration(duration)}
            </p>
          </div>
          <button
            type="button"
            className="api-primary shrink-0"
            disabled={cta.disabled}
            onClick={cta.run}
          >
            {cta.label}
          </button>
        </div>
      </div>
    </div>
  )
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-gold ${
        active ? 'border-gold bg-champagne text-black' : 'border-line bg-white hover:border-gold/60'
      }`}
    >
      {children}
    </button>
  )
}

function ServiceRow({
  service,
  checked,
  disabled,
  onToggle,
}: {
  service: Service
  checked: boolean
  disabled?: boolean
  onToggle: () => void
}) {
  return (
    <li>
      <label
        className={`flex items-center gap-4 px-4 py-3 text-sm transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-gold ${
          checked
            ? 'cursor-pointer bg-champagne/30'
            : disabled
              ? 'cursor-not-allowed opacity-50'
              : 'cursor-pointer hover:bg-ivory'
        }`}
      >
        <input
          type="checkbox"
          className="sr-only"
          checked={checked}
          disabled={disabled}
          onChange={onToggle}
        />
        <span className="min-w-0 flex-1">
          <strong className="block">{service.name}</strong>
          <span className="text-stone">
            {formatDuration(service.duration)} · {money.format(service.price)}
          </span>
        </span>
        <span
          aria-hidden="true"
          className={`inline-flex shrink-0 items-center rounded-full border px-3 py-1 text-xs font-semibold ${
            checked ? 'border-gold bg-champagne text-black' : 'border-line text-graphite'
          }`}
        >
          {checked ? '✓ Añadido' : disabled ? 'Máximo alcanzado' : '+ Añadir'}
        </span>
      </label>
    </li>
  )
}

function StylistCard({
  name,
  hint,
  imageUrl,
  active,
  onClick,
}: {
  name: string
  hint?: string
  imageUrl?: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`flex min-w-[150px] cursor-pointer items-center gap-3 rounded-2xl border px-3 py-2.5 text-left text-sm transition focus-visible:outline-2 focus-visible:outline-gold ${
        active ? 'border-gold bg-champagne/40' : 'border-line bg-white hover:border-gold/60'
      }`}
    >
      {imageUrl ? (
        <img src={imageUrl} alt="" className="size-10 shrink-0 rounded-full object-cover" />
      ) : (
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-full bg-sand font-display font-semibold text-stone"
        >
          {hint ? '★' : name.charAt(0)}
        </span>
      )}
      <span className="min-w-0">
        <strong className="block truncate">{name}</strong>
        {hint && <span className="block text-xs text-stone">{hint}</span>}
      </span>
    </button>
  )
}

function TimeChips({
  times,
  value,
  onChange,
  disabled,
  label,
}: {
  times: string[]
  value: string
  onChange: (time: string) => void
  disabled?: boolean
  label: string
}) {
  if (!times.length) return null
  const groups = [
    { title: 'Mañana', items: times.filter((t) => t < '12:00') },
    { title: 'Tarde', items: times.filter((t) => t >= '12:00' && t < '18:00') },
    { title: 'Noche', items: times.filter((t) => t >= '18:00') },
  ].filter((group) => group.items.length)
  return (
    <div role="radiogroup" aria-label={label} className="mt-3 space-y-3">
      {groups.map((group) => (
        <div key={group.title}>
          <p className="mb-2 text-xs font-semibold tracking-[0.14em] text-stone uppercase">
            {group.title}
          </p>
          <div className="flex flex-wrap gap-2">
            {group.items.map((time) => {
              const label = format12Hour(time)
              const [clock, ...period] = label.split(' ')
              return (
                <button
                  key={time}
                  type="button"
                  role="radio"
                  aria-checked={value === time}
                  aria-label={label}
                  disabled={disabled}
                  onClick={() => onChange(time)}
                  className={`min-w-[84px] cursor-pointer rounded-full border px-3 py-1.5 text-sm font-semibold tabular-nums transition focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-50 ${
                    value === time
                      ? 'border-gold bg-champagne text-black'
                      : 'border-line bg-white hover:border-gold/60'
                  }`}
                >
                  {clock}
                  <span className="ml-1 text-xs font-normal text-stone">{period.join(' ')}</span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

function NoSlots({
  text,
  extra,
  busy,
  message,
  onSearch,
}: {
  text: string
  extra?: string
  busy: boolean
  message: string
  onSearch: () => void
}) {
  return (
    <div role="status" className="space-y-3 rounded-card bg-sand p-4 text-sm">
      <p>{text}</p>
      {extra && <p className="text-stone">{extra}</p>}
      <button type="button" className="api-secondary" disabled={busy} onClick={onSearch}>
        {busy ? 'Buscando…' : 'Ver el próximo día disponible'}
      </button>
      {message && <p className="text-caramel-dark">{message}</p>}
    </div>
  )
}
