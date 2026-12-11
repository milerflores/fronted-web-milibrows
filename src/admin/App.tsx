import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { resource } from '../shared/api/http'
import { useApi } from '../shared/api/useApi'
import type { AppointmentDto } from '../shared/api/types'
import { mapAppointment } from '../shared/agenda/agendaService'
import { restoreSession, signOut } from '../shared/agenda/authService'
import type { Session } from '../shared/agenda/authService'
import { useAuth } from '../shared/agenda/useAuth'
import {
  addDays,
  dateFromKey,
  dateKey,
  format12Hour,
  startOfWeek,
  todayKey,
} from '../shared/agenda/dates'
import type {
  AgendaData,
  Appointment,
  Client,
  CreatedAppointment,
  Actor,
} from '../shared/agenda/types'
import { appUrl } from '../shared/appUrls'
import { EmptyState, Feedback, Field } from '../shared/components/Forms'
import { SignInForm } from '../shared/components/SignInForm'
import { MfaPanel } from '../shared/components/MfaPanel'
import { ChangePasswordSection } from '../shared/components/ChangePasswordSection'
import { PasswordRecovery } from '../shared/components/PasswordRecovery'
import { AppointmentDialog } from './components/AppointmentDialog'
import { NewAppointmentDialog } from './components/NewAppointmentDialog'
import { ClientsPage } from './components/ClientsPage'
import { ClientEditorDialog } from './components/ClientEditorDialog'
import { ClientProfileDialog } from './components/ClientProfileDialog'
import { CatalogPage } from './components/CatalogPage'
import { PersonnelAccountsSection } from './components/PersonnelAccountsSection'
import { SettingsPage } from './components/SettingsPage'
import { LoyaltyPage } from './components/LoyaltyPage'
import { PaymentsPage } from './components/PaymentsPage'
import { InventoryPage } from './components/InventoryPage'
import { StatusBadge } from './components/StatusBadge'
import { AgendaCalendar } from './components/AgendaCalendar'
import { DashboardPage } from './components/DashboardPage'
import { StylistNextServiceCard } from './components/StylistNextServiceCard'
import { exportToExcel } from '../shared/exportExcel'
import logo from '../assets/images/logo/logo.png'

/** Página inicial del panel: Administración abre el dashboard; el resto del personal, la agenda. */
function homeRoute(role: string) {
  return role === 'administrador' ? 'dashboard' : 'agenda'
}

function readRoute() {
  if (window.location.pathname.includes('restablecer-contrasena')) return 'recuperar'
  // Sin ruta, cada rol abre su página inicial (ver homeRoute).
  return window.location.hash.slice(1)
}

function SecurityPage({ session }: { session: Session }) {
  const [configuring, setConfiguring] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  const [password, setPassword] = useState('')
  const [codes, setCodes] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const saving = useRef(false)

  async function regenerateCodes(event: FormEvent) {
    event.preventDefault()
    if (saving.current) return
    saving.current = true
    setBusy(true)
    setError('')
    try {
      const result = await resource<{ codigos_recuperacion: string[] }>(
        '/acceso/segundo-factor/codigos-respaldo',
        'POST',
        { contrasena: password },
      )
      setCodes(result.codigos_recuperacion)
      setPassword('')
      setRegenerating(false)
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'No se pudieron generar nuevos códigos de respaldo.',
      )
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-5 py-8 sm:px-8">
      <h1 className="mb-7 font-display text-3xl">Seguridad de mi cuenta</h1>
      {configuring ? (
        <MfaPanel session={session} onDone={() => setConfiguring(false)} />
      ) : (
        <section className="api-panel">
          <h2 className="font-display text-2xl">Segundo factor</h2>
          <p className="mt-4 text-sm text-stone">
            {session.mfaConfigured
              ? 'Tu cuenta utiliza una aplicación de autenticación para verificar cada inicio de sesión.'
              : 'Puedes añadir una aplicación de autenticación para proteger tu acceso.'}
          </p>
          {!session.mfaConfigured ? (
            <button className="api-primary mt-6" onClick={() => setConfiguring(true)}>
              Activar segundo factor
            </button>
          ) : codes.length > 0 ? (
            <div className="mt-6 max-w-md">
              <p className="text-sm text-stone">
                Guarda estos nuevos códigos de respaldo en un lugar privado. Los códigos anteriores
                fueron invalidados y cada código sirve una sola vez.
              </p>
              <ul className="my-5 grid grid-cols-2 gap-3 rounded-card bg-sand p-4 text-center font-mono text-sm">
                {codes.map((value) => (
                  <li key={value}>{value}</li>
                ))}
              </ul>
              <button className="api-primary" onClick={() => setCodes([])}>
                Ya guardé mis códigos
              </button>
            </div>
          ) : regenerating ? (
            <form onSubmit={regenerateCodes} className="mt-6 max-w-md space-y-4" aria-busy={busy}>
              <p className="text-sm text-stone">
                Confirma tu contraseña actual. Al generar nuevos códigos, todos los anteriores
                dejarán de funcionar.
              </p>
              <Field
                label="Contraseña actual"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <Feedback error={error} />
              <div className="flex flex-wrap gap-3">
                <button disabled={busy} className="api-primary">
                  {busy ? 'Generando…' : 'Confirmar y generar códigos'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="api-secondary"
                  onClick={() => {
                    setRegenerating(false)
                    setPassword('')
                    setError('')
                  }}
                >
                  Cancelar
                </button>
              </div>
            </form>
          ) : (
            <button
              className="api-secondary mt-6"
              onClick={() => {
                setRegenerating(true)
                setError('')
              }}
            >
              Generar nuevos códigos de respaldo
            </button>
          )}
        </section>
      )}
      <ChangePasswordSection className="mt-6" />
    </main>
  )
}

const roleLabels: Record<Session['role'], string> = {
  administrador: 'Administración',
  recepcionista: 'Recepción',
  estilista: 'Estilista',
  cliente: 'Cliente',
}

function UserMenu({
  session,
  activeView,
  loggingOut,
  onLogout,
}: {
  session: Session
  activeView: string
  loggingOut: boolean
  onLogout: () => void
}) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const firstName = session.name.trim().split(/\s+/)[0] || session.name
  const initial = firstName.charAt(0).toUpperCase()

  useEffect(() => {
    if (!open) return
    function handleOutside(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-[38px] cursor-pointer items-center gap-2.5 rounded-full border border-line bg-white/90 py-1 pl-1.5 pr-3 text-sm font-semibold text-graphite transition hover:border-gold/70 hover:bg-white focus-visible:outline-2 focus-visible:outline-gold"
      >
        <span
          aria-hidden="true"
          className="grid size-7 shrink-0 place-items-center rounded-full bg-champagne text-xs font-bold text-graphite"
        >
          {initial}
        </span>
        <span className="whitespace-nowrap">{firstName}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className={`size-3.5 text-stone transition-transform ${open ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-2 w-64 rounded-2xl border border-line bg-white p-2 shadow-[0_16px_40px_rgb(26_26_26/12%)]"
        >
          <div className="border-b border-line px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-graphite">{session.name}</p>
            <p className="mt-0.5 truncate text-xs text-stone">{roleLabels[session.role]}</p>
            <p className="mt-0.5 truncate text-xs text-stone">{session.accessEmail}</p>
          </div>
          <div className="space-y-1.5 pt-1.5">
            <a
              href="#seguridad"
              role="menuitem"
              aria-current={activeView === 'seguridad' ? 'page' : undefined}
              onClick={() => setOpen(false)}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold text-graphite no-underline transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-gold"
            >
              <span>Seguridad</span>
            </a>
            <button
              type="button"
              role="menuitem"
              disabled={loggingOut}
              onClick={() => {
                setOpen(false)
                onLogout()
              }}
              className="flex w-full cursor-pointer items-center justify-between rounded-xl bg-champagne px-3 py-2 text-left text-sm font-semibold text-black transition hover:bg-[#EAD58E] focus-visible:outline-2 focus-visible:outline-gold disabled:cursor-wait disabled:opacity-55"
            >
              <span>{loggingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

interface Summary {
  citas: number
  servicios_realizados: number
  visitas: number
}

function Workspace({
  session,
  route,
  onLogout,
  loggingOut,
}: {
  session: Session
  route: string
  onLogout: () => void
  loggingOut: boolean
}) {
  const [agendaMode, setAgendaMode] = useState<'calendar' | 'list'>('calendar')
  const [weekStart, setWeekStart] = useState(() => startOfWeek(dateFromKey(todayKey())))
  const [from, setFrom] = useState(todayKey)
  const [until, setUntil] = useState(() => dateKey(addDays(dateFromKey(todayKey()), 6)))
  const [status, setStatus] = useState('')
  const [stylist, setStylist] = useState('')
  const [selected, setSelected] = useState<Appointment | null>(null)
  const [selectedServiceId, setSelectedServiceId] = useState<string | undefined>(undefined)
  const [booking, setBooking] = useState(false)
  const [bookingClient, setBookingClient] = useState<Client | undefined>()
  const [editingClient, setEditingClient] = useState<Client | 'new' | null>(null)
  const [profileClient, setProfileClient] = useState<{ id: string; appointmentId?: string } | null>(
    null,
  )
  const [profileRefreshKey, setProfileRefreshKey] = useState(0)
  const [notice, setNotice] = useState('')
  const queryFrom = agendaMode === 'calendar' ? dateKey(weekStart) : from
  const queryUntil = agendaMode === 'calendar' ? dateKey(addDays(weekStart, 5)) : until
  const datesValid = !!queryFrom && !!queryUntil && queryUntil >= queryFrom
  const params = new URLSearchParams({ fecha_desde: queryFrom, fecha_hasta: queryUntil })
  if (status) params.set('estado', status)
  const query = useApi<AppointmentDto[]>(datesValid ? `/citas?${params}` : null, true)
  const summary = useApi<Summary>(
    session.role === 'administrador' && datesValid && route === 'agenda'
      ? `/administracion/resumen?fecha_desde=${queryFrom}&fecha_hasta=${queryUntil}`
      : null,
  )
  const actor = useMemo<Actor>(
    () =>
      session.role === 'estilista'
        ? { role: 'estilista', stylistId: session.stylistId ?? '' }
        : { role: session.role === 'administrador' ? 'administrador' : 'recepcionista' },
    [session.role, session.stylistId],
  )
  const data = useMemo<AgendaData>(() => {
    const appointments = (query.data ?? []).map(mapAppointment)
    const references = selected ? [...appointments, selected] : appointments
    return {
      appointments,
      clients: [
        ...new Map(
          references.filter((item) => item.client).map((item) => [item.clientId, item.client!]),
        ).values(),
      ],
      stylists: [
        ...new Map(
          references
            .flatMap((item) => item.services)
            .map((svc) => [
              svc.stylistId,
              { id: svc.stylistId, name: svc.stylistName, active: true, serviceIds: [] },
            ]),
        ).values(),
      ],
    }
  }, [query.data, selected])
  const items = data.appointments.filter((item) => !stylist || item.stylistIds.includes(stylist))
  const days = [...new Set(items.map((item) => item.date))].sort()
  const tabs = [
    { id: 'dashboard', label: 'Dashboard', allowed: session.role === 'administrador' },
    { id: 'agenda', label: 'Agenda', allowed: true },
    { id: 'clientes', label: 'Clientes', allowed: session.role !== 'estilista' },
    { id: 'cobros', label: 'Cobros', allowed: session.role !== 'estilista' },
    {
      id: 'inventario',
      label: session.role === 'estilista' ? 'Mis insumos' : 'Inventario',
      allowed: session.role === 'administrador' || session.role === 'estilista',
    },
    { id: 'servicios', label: 'Servicios', allowed: session.role === 'administrador' },
    { id: 'personal', label: 'Personal', allowed: session.role === 'administrador' },
    { id: 'fidelizacion', label: 'Fidelización', allowed: session.role === 'administrador' },
    { id: 'configuracion', label: 'Estudio', allowed: session.role === 'administrador' },
  ].filter((item) => item.allowed)
  const view = route === 'seguridad' || tabs.some((item) => item.id === route) ? route : homeRoute(session.role)

  function updated(result: CreatedAppointment, message = 'Cita guardada correctamente.') {
    setBooking(false)
    setSelected(result.appointment)
    query.reload()
    summary.reload()
    setNotice(message)
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-ivory font-sans text-graphite">
      <header className="relative z-20 shrink-0 border-b border-line bg-sand shadow-[0_2px_12px_rgb(26_26_26/4%)]">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-x-5 gap-y-3 px-5 py-3.5 sm:px-8 lg:flex-nowrap">
          <a href={`#${homeRoute(session.role)}`} className="inline-flex shrink-0 items-center">
            <img src={logo} alt="MiliBrows Studio" className="w-[135px] sm:w-[145px]" />
          </a>
          <nav
            aria-label="Panel interno"
            className="order-3 flex w-full min-w-0 items-center gap-1.5 overflow-x-auto py-1 lg:order-none lg:w-auto lg:flex-1 lg:justify-center"
          >
            {tabs.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                aria-current={view === item.id ? 'page' : undefined}
                onClick={() => {
                  if (booking) setBooking(false)
                  if (profileClient) setProfileClient(null)
                }}
                className={`inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-full px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap no-underline transition focus-visible:outline-2 focus-visible:outline-gold ${
                  view === item.id
                    ? 'bg-champagne text-black'
                    : 'text-graphite/80 hover:bg-white/75 hover:text-black'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>
          <UserMenu
            session={session}
            activeView={view}
            loggingOut={loggingOut}
            onLogout={onLogout}
          />
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
      {profileClient ? (
        <ClientProfileDialog
          clientId={profileClient.id}
          sourceAppointmentId={profileClient.appointmentId}
          actor={actor}
          data={data}
          refreshKey={profileRefreshKey}
          onClose={() => setProfileClient(null)}
          onEdit={(client) => setEditingClient(client)}
          onBook={(client) => {
            setProfileClient(null)
            setBookingClient(client)
            setBooking(true)
            window.location.hash = 'agenda'
          }}
          onOpenAppointment={(item) => {
            setSelected(item)
          }}
        />
      ) : (
      <>
      {view === 'dashboard' && <DashboardPage />}
      {view === 'agenda' && booking && (
        <NewAppointmentDialog
          allowInternal={session.role === 'administrador'}
          preferredClient={bookingClient}
          onClose={() => setBooking(false)}
          onCreated={updated}
        />
      )}
      {view === 'agenda' && !booking && (
        <main className="mx-auto max-w-7xl space-y-7 px-5 py-8 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div>
              <h1 className="font-display text-3xl">
                {session.role === 'estilista' ? 'Mi agenda' : 'Agenda del estudio'}
              </h1>
              <p className="mt-2 text-sm text-stone">Horarios de atención en Lima.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div
                role="group"
                aria-label="Modo de vista de agenda"
                className="inline-flex rounded-full border border-line bg-white p-1"
              >
                <button
                  type="button"
                  onClick={() => setAgendaMode('calendar')}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                    agendaMode === 'calendar'
                      ? 'bg-champagne text-black'
                      : 'text-stone hover:text-graphite'
                  }`}
                >
                  Calendario
                </button>
                <button
                  type="button"
                  onClick={() => setAgendaMode('list')}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                    agendaMode === 'list'
                      ? 'bg-champagne text-black'
                      : 'text-stone hover:text-graphite'
                  }`}
                >
                  Lista
                </button>
              </div>
              <button
                className="api-secondary"
                onClick={() => {
                  query.reload()
                  summary.reload()
                }}
              >
                Actualizar
              </button>
              {session.role !== 'estilista' && (
                <button
                  type="button"
                  className="api-secondary"
                  disabled={!items.length}
                  onClick={() => {
                    exportToExcel(`milibrows-agenda-${queryFrom}_${queryUntil}`, [
                      {
                        name: 'Agenda',
                        columns: [
                          'ID Cita',
                          'Fecha',
                          'Hora inicio',
                          'Cliente',
                          'Documento',
                          'Teléfono',
                          'Estilista(s)',
                          'Servicios',
                          'Estado',
                          'Total realizado (S/)',
                          'Pagado (S/)',
                          'Saldo pendiente (S/)',
                        ],
                        rows: items.map((item) => [
                          item.id,
                          item.date,
                          item.startTime,
                          item.client?.name ?? `Cliente ${item.clientId}`,
                          item.client?.documentNumber ?? '',
                          item.client?.phone ?? '',
                          item.stylistName,
                          item.services.map((s) => s.serviceName).join(' · '),
                          item.status,
                          Number(item.totalRealized.toFixed(2)),
                          Number(item.totalPaid.toFixed(2)),
                          Number(item.pendingBalance.toFixed(2)),
                        ]),
                      },
                    ])
                  }}
                >
                  Exportar Excel
                </button>
              )}
              {session.role !== 'estilista' && (
                <button
                  className="api-primary"
                  onClick={() => {
                    setBookingClient(undefined)
                    setBooking(true)
                  }}
                >
                  Nueva cita
                </button>
              )}
            </div>
          </div>
          <section className="api-panel grid items-end gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {agendaMode === 'calendar' ? (
              <div className="sm:col-span-2">
                <p className="text-sm font-semibold">Semana visible</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="api-secondary"
                    aria-label="Semana anterior"
                    onClick={() => setWeekStart((current) => addDays(current, -7))}
                  >
                    ← Anterior
                  </button>
                  <button
                    type="button"
                    className="api-secondary"
                    onClick={() => setWeekStart(startOfWeek(dateFromKey(todayKey())))}
                  >
                    Hoy
                  </button>
                  <button
                    type="button"
                    className="api-secondary"
                    aria-label="Semana siguiente"
                    onClick={() => setWeekStart((current) => addDays(current, 7))}
                  >
                    Siguiente →
                  </button>
                  <span className="ml-1 text-sm font-semibold text-graphite capitalize">
                    {new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' }).format(
                      weekStart,
                    )}{' '}
                    –{' '}
                    {new Intl.DateTimeFormat('es-PE', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    }).format(addDays(weekStart, 5))}
                  </span>
                </div>
              </div>
            ) : (
              <>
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
              </>
            )}
            <label className="block text-sm font-semibold">
              Estado
              <select
                className="api-input mt-2"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option value="">Todos</option>
                <option value="confirmada">Confirmada</option>
                <option value="completada">Completada</option>
                <option value="cancelada">Cancelada</option>
                <option value="no_asistio">No asistió</option>
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Estilista
              <select
                className="api-input mt-2"
                value={stylist}
                onChange={(event) => setStylist(event.target.value)}
              >
                <option value="">Todas</option>
                {data.stylists.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          </section>
          <Feedback
            loading={query.loading}
            error={!datesValid ? 'Elige un rango de fechas válido.' : query.error}
            onRetry={query.reload}
            notice={notice}
          />
          {!query.loading && !query.error && datesValid && (
            <>
              {actor.role === 'estilista' && actor.stylistId && (
                <StylistNextServiceCard
                  appointments={items}
                  stylistId={actor.stylistId}
                  onSelectAppointment={(item, serviceId) => {
                    setSelected(item)
                    setSelectedServiceId(serviceId)
                    setNotice('')
                  }}
                  onUpdated={(result) => {
                    query.reload()
                    summary.reload()
                    setNotice('')
                    if (selected && result.appointment && selected.id === result.appointment.id) {
                      setSelected(result.appointment)
                    }
                  }}
                />
              )}
              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  ['Citas en el período', summary.data?.citas ?? data.appointments.length],
                  [
                    'Confirmadas en la vista',
                    items.filter((item) => item.status === 'confirmada').length,
                  ],
                  [
                    'Servicios realizados',
                    summary.data?.servicios_realizados ??
                      items
                        .flatMap((item) => item.services)
                        .filter((item) => item.result === 'realizado').length,
                  ],
                ].map(([label, value]) => (
                  <div key={label} className="api-panel">
                    <p className="text-sm text-stone">{label}</p>
                    <p className="mt-3 text-3xl font-semibold">{value}</p>
                  </div>
                ))}
              </div>
              {summary.error && <Feedback error={summary.error} onRetry={summary.reload} />}
              {agendaMode === 'calendar' ? (
                <AgendaCalendar
                  weekStart={weekStart}
                  appointments={items}
                  stylistId={actor.role === 'estilista' ? actor.stylistId : undefined}
                  onSelect={(item, serviceId) => {
                    setSelected(item)
                    setSelectedServiceId(serviceId)
                    setNotice('')
                  }}
                />
              ) : (
                <>
                  {days.map((day) => (
                    <section key={day}>
                      <h2 className="mb-4 font-display text-xl capitalize">
                        {new Intl.DateTimeFormat('es-PE', {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                        }).format(dateFromKey(day))}
                      </h2>
                      <div className="grid auto-rows-fr gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {items
                          .filter((item) => item.date === day)
                          .map((item) => (
                            <button
                              key={item.id}
                              className="api-panel flex h-full w-full flex-col items-stretch text-left transition hover:border-gold focus-visible:outline-2 focus-visible:outline-gold"
                              onClick={() => {
                                setSelected(item)
                                setNotice('')
                              }}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <strong>{format12Hour(item.startTime)}</strong>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {item.status === 'completada' && item.pendingBalance > 0 && (
                                    <span className="rounded-full bg-[#FAF0EA] px-2.5 py-0.5 text-xs font-semibold text-caramel-dark">
                                      Por cobrar S/ {item.pendingBalance.toFixed(2)}
                                    </span>
                                  )}
                                  <StatusBadge status={item.status} />
                                </div>
                              </div>
                              <dl className="mt-4 space-y-1.5 text-sm">
                                <div>
                                  <dt className="inline text-xs font-semibold text-stone">
                                    Cliente:{' '}
                                  </dt>
                                  <dd className="inline font-semibold text-graphite">
                                    {item.client?.name ?? `Cliente ${item.clientId}`}
                                  </dd>
                                </div>
                                <div>
                                  <dt className="inline text-xs font-semibold text-stone">
                                    Estilista:{' '}
                                  </dt>
                                  <dd className="inline text-graphite">{item.stylistName}</dd>
                                </div>
                              </dl>
                              <p className="mt-auto pt-4 text-sm leading-relaxed">
                                {item.services.map((service) => service.serviceName).join(' · ')}
                              </p>
                            </button>
                          ))}
                      </div>
                    </section>
                  ))}
                  {!items.length && (
                    <EmptyState
                      title="No hay citas en este período"
                      description="Prueba cambiando el rango de fechas o los filtros de estado y estilista."
                      action={
                        session.role !== 'estilista' ? (
                          <button
                            type="button"
                            className="api-primary"
                            onClick={() => {
                              setBookingClient(undefined)
                              setBooking(true)
                            }}
                          >
                            Nueva cita
                          </button>
                        ) : undefined
                      }
                    />
                  )}
                </>
              )}
            </>
          )}
        </main>
      )}
      {view === 'clientes' && (
        <ClientsPage
          actor={actor}
          data={data}
          notice={notice}
          onOpen={(client) => setProfileClient({ id: client.id })}
          onEdit={setEditingClient}
          onNew={() => setEditingClient('new')}
        />
      )}
      {view === 'cobros' && <PaymentsPage isAdmin={session.role === 'administrador'} />}
      {view === 'inventario' && <InventoryPage isAdmin={session.role === 'administrador'} />}
      {view === 'servicios' && <CatalogPage />}
      {view === 'personal' && <PersonnelAccountsSection />}
      {view === 'fidelizacion' && <LoyaltyPage />}
      {view === 'configuracion' && <SettingsPage />}
      {view === 'seguridad' && <SecurityPage session={session} />}
      </>
      )}
      </div>
      {selected && (
        <AppointmentDialog
          key={selected.id}
          appointment={selected}
          focusServiceId={selectedServiceId}
          data={data}
          actor={actor}
          notice={notice}
          onClose={() => {
            setSelected(null)
            setSelectedServiceId(undefined)
          }}
          onOpenClient={(item) => {
            setSelected(null)
            setProfileClient({ id: item.clientId, appointmentId: item.id })
          }}
          onUpdated={updated}
        />
      )}
      {editingClient && (
        <ClientEditorDialog
          client={editingClient === 'new' ? null : editingClient}
          actor={actor}
          onClose={() => setEditingClient(null)}
          onSaved={() => {
            setEditingClient(null)
            setProfileRefreshKey((k) => k + 1)
            query.reload()
            setNotice('Ficha de cliente guardada correctamente.')
          }}
          onDeleted={() => {
            setEditingClient(null)
            setProfileClient(null)
            query.reload()
            setNotice('Ficha de cliente eliminada correctamente.')
          }}
        />
      )}
    </div>
  )
}

function App() {
  const { session, loading, error } = useAuth()
  const [route, setRoute] = useState(readRoute)
  const [logoutError, setLogoutError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)
  useEffect(() => {
    const update = () => setRoute(readRoute())
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  async function logout() {
    if (loggingOut) return
    setLoggingOut(true)
    setLogoutError('')
    try {
      await signOut()
      window.location.hash = 'login'
    } catch (cause) {
      setLogoutError(cause instanceof Error ? cause.message : 'No se pudo cerrar sesión.')
    } finally {
      setLoggingOut(false)
    }
  }
  if (route.startsWith('recuperar'))
    return (
      <div className="min-h-screen bg-ivory px-5 py-10 font-sans">
        <PasswordRecovery />
      </div>
    )
  if (loading)
    return (
      <main className="grid min-h-screen place-items-center bg-ivory font-sans">
        <Feedback loading />
      </main>
    )
  if (session?.mfaRequired)
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-ivory px-5 py-12 font-sans text-graphite">
        <img src={logo} alt="MiliBrows Studio" className="mb-8 w-[180px]" />
        <MfaPanel session={session} />
      </main>
    )
  if (session && session.role !== 'cliente')
    return (
      <>
        <Feedback error={logoutError} />
        <Workspace
          key={`${session.id}/${session.role}`}
          session={session}
          route={route === 'estilistas' ? 'personal' : route}
          onLogout={() => {
            void logout()
          }}
          loggingOut={loggingOut}
        />
      </>
    )
  return (
    <main className="admin-access-page grid min-h-screen place-items-center bg-ivory px-5 py-12 font-sans text-graphite">
      <section className="api-panel w-full max-w-[480px]">
        <img src={logo} alt="MiliBrows Studio" className="mx-auto w-[180px]" />
        <h1 className="mt-8 text-center font-display text-3xl sm:text-4xl">
          {session ? 'Tu cuenta es de cliente' : 'Ingresa a tu cuenta'}
        </h1>
        <Feedback
          error={error || logoutError}
          onRetry={() => {
            void restoreSession()
          }}
        />
        {session ? (
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <a className="api-primary" href={appUrl('client', '#mi-perfil')}>
              Ir a mi portal
            </a>
            <button
              className="api-secondary"
              disabled={loggingOut}
              onClick={() => {
                void logout()
              }}
            >
              Cerrar sesión
            </button>
          </div>
        ) : (
          <div className="mt-8">
            <SignInForm
              area="admin"
              onSignedIn={(signed) => {
                window.location.hash = homeRoute(signed.role)
              }}
            />
          </div>
        )}
      </section>
    </main>
  )
}
export default App
