import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useApi } from '../../shared/api/useApi'
import type {
  AppointmentDto,
  ClientPaymentDto,
  LoyaltyDto,
  ProfileDto,
} from '../../shared/api/types'
import {
  mapAppointment,
  profileClient,
  updateClientSelfProfile,
} from '../../shared/agenda/agendaService'
import { restoreSession } from '../../shared/agenda/authService'
import { formatDateTimeLabel, formatHumanDate } from '../../shared/agenda/dates'
import { Drawer, EmptyState, Feedback, Field, ServiceResults } from '../../shared/components/Forms'
import { ChangePasswordSection } from '../../shared/components/ChangePasswordSection'
import { isValidEmail, isValidPhone } from '../../shared/validation'
import type { ClientInput } from '../../shared/agenda/types'

const pointLabels: Record<string, string> = {
  ganado: 'Puntos ganados',
  reversion: 'Reversión',
  ajuste: 'Ajuste',
}

function formatPercent(value: string | number): string {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? String(Math.trunc(numeric)) : String(value)
}

type TierCode = 'glow' | 'golden' | 'vip'

const tierThemes: Record<
  TierCode,
  {
    card: string
    avatar: string
    badge: string
    discount: string
    kpi: string
    muted: string
    track: string
    fill: string
    action: string
    tabActive: string
    accentBorder: string
    tagline: string
  }
> = {
  glow: {
    card: 'border-sage/45 bg-gradient-to-br from-[#DCE3CE] via-[#EAEFE0] to-[#F5E9C8] text-black',
    avatar: 'bg-sage-dark text-ivory shadow-sm',
    badge: 'bg-sage-dark text-ivory shadow-sm',
    discount: 'border border-sage/35 bg-white/90 text-sage-dark',
    kpi: 'border border-sage/25 bg-white/80 text-black',
    muted: 'text-graphite/80',
    track: 'bg-white/85',
    fill: 'bg-sage-dark',
    action: 'border border-sage/35 bg-white/90 text-black hover:bg-white',
    tabActive: 'bg-champagne text-black',
    accentBorder: 'border-t-2 border-t-sage',
    tagline: 'Tu punto de partida en MiliBrows Studio.',
  },
  golden: {
    card: 'border-[#8C6839]/80 bg-gradient-to-br from-[#B8925A] via-[#9A7442] to-[#7C5A30] text-ivory',
    avatar: 'bg-champagne text-black shadow-sm',
    badge: 'border border-champagne/45 bg-black/20 text-champagne',
    discount: 'bg-champagne text-black shadow-sm',
    kpi: 'border border-white/18 bg-black/15 text-ivory',
    muted: 'text-ivory/85',
    track: 'bg-black/25',
    fill: 'bg-champagne',
    action: 'border border-white/30 bg-white/15 text-ivory hover:bg-white/25',
    tabActive: 'bg-champagne text-black',
    accentBorder: 'border-t-2 border-t-[#9A7442]',
    tagline: 'Beneficios preferenciales por tu constancia.',
  },
  vip: {
    card: 'border-gold/70 bg-gradient-to-br from-black via-[#24211D] to-[#342B1D] text-ivory',
    avatar: 'bg-gradient-to-br from-champagne to-gold text-black',
    badge: 'border border-gold/50 bg-gold/20 text-champagne',
    discount: 'bg-champagne text-black',
    kpi: 'border border-white/12 bg-white/8 text-ivory',
    muted: 'text-ivory/75',
    track: 'bg-white/15',
    fill: 'bg-champagne',
    action: 'border border-white/25 bg-white/10 text-ivory hover:bg-white/20',
    tabActive: 'bg-black text-champagne',
    accentBorder: 'border-t-2 border-t-gold',
    tagline: 'Membresía exclusiva con el máximo beneficio del estudio.',
  },
}

function resolveTierCode(levelName?: string): TierCode {
  const normalized = (levelName ?? '').toLowerCase()
  if (normalized.includes('vip') || normalized.includes('diam') || normalized.includes('plat')) {
    return 'vip'
  }
  if (normalized.includes('gold') || normalized.includes('oro')) {
    return 'golden'
  }
  return 'glow'
}

function TierIcon({ code }: { code: TierCode }) {
  if (code === 'vip') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        className="size-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 15h14l1-9-4.5 3.5L10 4 6.5 9.5 2 6l1 9z" />
      </svg>
    )
  }
  if (code === 'golden') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        className="size-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M10 2.5l2.3 4.7 5.2.8-3.7 3.6.9 5.2-4.7-2.5-4.7 2.5.9-5.2-3.7-3.6 5.2-.8L10 2.5z" />
      </svg>
    )
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className="size-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M10 2.5l1.6 4.9 4.9 1.6-4.9 1.6L10 15.5l-1.6-4.9L3.5 9l4.9-1.6L10 2.5z" />
    </svg>
  )
}

function ProfileEditor({
  initial,
  onSaved,
  onClose,
}: {
  initial: ClientInput
  onSaved: () => void
  onClose: () => void
}) {
  const [value, setValue] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const saving = useRef(false)
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving.current) return
    if (!value.firstName.trim() || !value.paternalLastName.trim()) {
      setError('Ingresa tu nombre y apellido paterno.')
      return
    }
    if (value.phone.trim() && !isValidPhone(value.phone)) {
      setError('Ingresa un teléfono válido (al menos 7 dígitos).')
      return
    }
    if (value.email.trim() && !isValidEmail(value.email)) {
      setError('Ingresa un correo electrónico válido.')
      return
    }
    saving.current = true
    setBusy(true)
    setError('')
    try {
      await updateClientSelfProfile(value)
      onSaved()
      void restoreSession()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar el perfil.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  return (
    <Drawer eyebrow="Mi perfil" title="Mis datos de contacto" onClose={onClose} busy={busy}>
      <form onSubmit={submit} className="space-y-5">
        <Field
          label="Nombre"
          required
          maxLength={100}
          value={value.firstName}
          onChange={(event) => setValue({ ...value, firstName: event.target.value })}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Apellido paterno"
            required
            maxLength={100}
            value={value.paternalLastName}
            onChange={(event) => setValue({ ...value, paternalLastName: event.target.value })}
          />
          <Field
            label="Apellido materno (opcional)"
            maxLength={100}
            value={value.maternalLastName ?? ''}
            onChange={(event) => setValue({ ...value, maternalLastName: event.target.value })}
          />
        </div>
        <Field
          label="Teléfono"
          type="tel"
          maxLength={30}
          value={value.phone}
          onChange={(event) => setValue({ ...value, phone: event.target.value })}
        />
        <Field
          label="Correo de contacto"
          type="email"
          maxLength={255}
          value={value.email}
          onChange={(event) => setValue({ ...value, email: event.target.value })}
        />
        <Feedback error={error} />
        <div className="flex flex-wrap gap-3">
          <button disabled={busy} className="api-primary">
            {busy ? 'Guardando…' : 'Guardar datos'}
          </button>
          <button type="button" disabled={busy} className="api-secondary" onClick={onClose}>
            Cancelar
          </button>
        </div>
      </form>
    </Drawer>
  )
}

export function MyHomePage() {
  const profile = useApi<ProfileDto>('/mi-perfil')
  const loyalty = useApi<LoyaltyDto>('/mi-perfil/fidelizacion')
  const payments = useApi<ClientPaymentDto[]>('/mi-perfil/pagos', true)
  const appointmentsQuery = useApi<AppointmentDto[]>('/citas', true)
  const [section, setSection] = useState<'proximas' | 'puntos' | 'pagos' | 'historial'>('proximas')
  const client = profile.data ? profileClient(profile.data) : null
  const allAppointments = (appointmentsQuery.data ?? []).map(mapAppointment)
  const upcoming = allAppointments
    .filter((item) => item.status === 'confirmada' && new Date(item.startsAt) > new Date())
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
  const visits = allAppointments
    .filter(
      (item) =>
        item.status === 'completada' &&
        item.services.some((service) => service.result === 'realizado'),
    )
    .reverse()

  const tierCode: TierCode = resolveTierCode(loyalty.data?.nivel.nombre)
  const theme = tierThemes[tierCode]
  const initialLetter = (client?.name || profile.data?.correo || 'M').trim().charAt(0).toUpperCase()
  const discountValue = Number(loyalty.data?.nivel.porcentaje_descuento ?? 0)
  const progressPercent = loyalty.data?.siguiente_nivel
    ? Math.min(
        100,
        Math.max(
          0,
          (loyalty.data.puntos / Math.max(1, loyalty.data.siguiente_nivel.puntos_minimos)) * 100,
        ),
      )
    : 100

  const tabs: { id: typeof section; label: string; count?: number }[] = [
    { id: 'proximas', label: 'Próximas citas', count: upcoming.length },
    { id: 'puntos', label: 'Movimientos de puntos', count: loyalty.data?.movimientos.length },
    { id: 'pagos', label: 'Mis pagos', count: payments.data?.length },
    { id: 'historial', label: 'Historial de atenciones', count: visits.length },
  ]

  return (
    <main id="contenido" className="client-container py-10 sm:py-14">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl sm:text-4xl">Mi inicio</h1>
        <a href="#reservar" className="api-primary">
          Reservar nueva cita
        </a>
      </div>
      <Feedback loading={profile.loading} error={profile.error} onRetry={profile.reload} />

      {(client || loyalty.data) && (
        <section
          aria-label="Tarjeta de membresía"
          className={`relative overflow-hidden rounded-[24px] border p-6 shadow-card sm:p-8 ${theme.card}`}
        >
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="flex min-w-0 items-center gap-4">
              <div
                aria-hidden="true"
                className={`grid size-14 shrink-0 place-items-center rounded-full font-display text-2xl font-semibold sm:size-16 ${theme.avatar}`}
              >
                {initialLetter}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  {loyalty.data && (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold tracking-wide uppercase ${theme.badge}`}
                    >
                      <TierIcon code={tierCode} />
                      Nivel {loyalty.data.nivel.nombre}
                    </span>
                  )}
                  {loyalty.data && (
                    <span
                      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${theme.discount}`}
                    >
                      {discountValue > 0
                        ? `${formatPercent(loyalty.data.nivel.porcentaje_descuento)}% de descuento`
                        : 'Beneficio inicial'}
                    </span>
                  )}
                </div>
                <h2 className="mt-2 truncate font-display text-2xl sm:text-3xl">
                  {client?.name || profile.data?.correo}
                </h2>
                <p className={`mt-1 text-sm ${theme.muted}`}>{theme.tagline}</p>
              </div>
            </div>
          </div>

          <Feedback loading={loyalty.loading} error={loyalty.error} onRetry={loyalty.reload} />

          {loyalty.data && (
            <>
              <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                {[
                  ['Puntos acumulados', `${loyalty.data.puntos} pts`],
                  ['Visitas', String(loyalty.data.visitas)],
                  ['Servicios realizados', String(loyalty.data.servicios_realizados)],
                  ['Total pagado', `S/ ${loyalty.data.monto_pagado}`],
                ].map(([label, stat]) => (
                  <div key={label} className={`rounded-2xl p-4 ${theme.kpi}`}>
                    <p className={`text-xs font-medium ${theme.muted}`}>{label}</p>
                    <p className="mt-1.5 font-display text-xl font-semibold sm:text-2xl">{stat}</p>
                  </div>
                ))}
              </div>

              <div className="mt-6">
                {loyalty.data.siguiente_nivel ? (
                  <>
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                      <p>
                        Te faltan{' '}
                        <strong>{loyalty.data.siguiente_nivel.puntos_faltantes} puntos</strong> para
                        alcanzar <strong>{loyalty.data.siguiente_nivel.nombre}</strong> (
                        {formatPercent(loyalty.data.siguiente_nivel.porcentaje_descuento)}% de
                        descuento).
                      </p>
                      <span className={`text-xs font-semibold ${theme.muted}`}>
                        {loyalty.data.puntos} / {loyalty.data.siguiente_nivel.puntos_minimos} pts
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label="Progreso hacia el siguiente nivel"
                      aria-valuemin={0}
                      aria-valuemax={loyalty.data.siguiente_nivel.puntos_minimos}
                      aria-valuenow={Math.max(0, loyalty.data.puntos)}
                      className={`mt-3 h-2.5 w-full overflow-hidden rounded-full ${theme.track}`}
                    >
                      <div
                        className={`h-full rounded-full transition-all ${theme.fill}`}
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </>
                ) : (
                  <p className={`text-sm font-medium ${theme.muted}`}>
                    Has alcanzado el nivel más alto de MiliBrows Studio. ¡Gracias por tu preferencia!
                  </p>
                )}
              </div>
            </>
          )}
        </section>
      )}

      <nav
        aria-label="Secciones de mi inicio"
        className="mt-8 flex flex-wrap gap-2 border-b border-line pb-4"
      >
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-current={section === item.id ? 'page' : undefined}
            onClick={() => setSection(item.id)}
            className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-gold ${
              section === item.id
                ? theme.tabActive
                : 'border border-line bg-white text-stone hover:bg-sand hover:text-graphite'
            }`}
          >
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs">{item.count}</span>
            )}
          </button>
        ))}
      </nav>

      {section === 'proximas' && (
        <section className="mt-6">
          <Feedback
            loading={appointmentsQuery.loading}
            error={appointmentsQuery.error}
            onRetry={appointmentsQuery.reload}
          />
          {!appointmentsQuery.loading && !appointmentsQuery.error && !upcoming.length && (
            <EmptyState
              className={theme.accentBorder}
              title="No tienes citas próximas"
              description="Reserva tu próxima atención y acumula puntos con cada visita."
              action={
                <a href="#reservar" className="api-primary">
                  Reservar una cita
                </a>
              }
            />
          )}
          {upcoming.length > 0 && (
            <div className="grid auto-rows-fr gap-5 md:grid-cols-2">
              {upcoming.map((item) => (
                <article
                  key={item.id}
                  className={`api-panel flex h-full flex-col ${theme.accentBorder}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-full bg-champagne px-3 py-1 text-xs font-semibold text-[#3D2F0A]">
                      Confirmada
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-2xl">
                    {formatDateTimeLabel(item.date, item.startTime)}
                  </h3>
                  <p className="mt-1.5 text-sm text-stone">Estilista: {item.stylistName}</p>
                  <p className="mt-3 text-sm leading-relaxed">
                    {item.services.map((service) => service.serviceName).join(' · ')}
                  </p>
                  <div className="mt-auto pt-5">
                    <a href={`#mis-citas/${item.id}`} className="api-secondary">
                      Gestionar cita
                    </a>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {section === 'puntos' && (
        <section className={`api-panel mt-6 ${theme.accentBorder}`}>
          <h2 className="font-display text-2xl">Movimientos de puntos</h2>
          <Feedback loading={loyalty.loading} error={loyalty.error} onRetry={loyalty.reload} />
          {!loyalty.loading && !loyalty.error && !(loyalty.data?.movimientos.length ?? 0) && (
            <p className="mt-4 text-sm text-stone">
              Aún no tienes movimientos de puntos registrados.
            </p>
          )}
          {(loyalty.data?.movimientos.length ?? 0) > 0 && (
            <ul className="mt-4 divide-y divide-line">
              {loyalty.data!.movimientos.map((mov) => (
                <li
                  key={mov.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm"
                >
                  <div>
                    <p className="font-semibold">{pointLabels[mov.tipo] ?? mov.tipo}</p>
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
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {section === 'pagos' && (
        <section className={`api-panel mt-6 ${theme.accentBorder}`}>
          <h2 className="font-display text-2xl">Mis pagos registrados</h2>
          <Feedback loading={payments.loading} error={payments.error} onRetry={payments.reload} />
          {!payments.loading && !payments.error && !(payments.data?.length ?? 0) && (
            <p className="mt-4 text-sm text-stone">Aún no tienes pagos registrados.</p>
          )}
          {(payments.data?.length ?? 0) > 0 && (
            <ul className="mt-4 divide-y divide-line">
              {payments.data!.map((payment) => (
                <li
                  key={payment.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm"
                >
                  <div>
                    <p className="font-semibold">
                      {payment.metodo?.nombre ?? 'Pago'}
                    </p>
                    <p className="mt-1 text-stone">
                      {payment.cita?.fecha ? formatHumanDate(payment.cita.fecha, { includeYear: true }) : ''}
                      {payment.referencia_pago ? ` · Ref. ${payment.referencia_pago}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                        !payment.anulado
                          ? 'bg-status-active-bg text-status-active-text'
                          : 'bg-status-inactive-bg text-status-inactive-text'
                      }`}
                    >
                      {payment.anulado ? 'anulado' : 'registrado'}
                    </span>
                    <strong className="whitespace-nowrap">S/ {payment.importe}</strong>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {section === 'historial' && (
        <section className="mt-6">
          <Feedback
            loading={appointmentsQuery.loading}
            error={appointmentsQuery.error}
            onRetry={appointmentsQuery.reload}
          />
          {!appointmentsQuery.loading && !appointmentsQuery.error && !visits.length && (
            <EmptyState
              className={theme.accentBorder}
              title="Aún no tienes atenciones completadas"
              description="Aquí aparecerán los servicios recibidos cuando completes tu primera visita."
            />
          )}
          <div className="grid auto-rows-fr gap-5 md:grid-cols-2">
            {visits.map((item) => (
              <article
                key={item.id}
                className={`api-panel flex h-full flex-col ${theme.accentBorder}`}
              >
                <h3 className="font-display text-xl">
                  {formatHumanDate(item.date, { includeYear: true })} · {item.stylistName}
                </h3>
                <ServiceResults
                  services={item.services.filter((service) => service.result === 'realizado')}
                />
                <div className="mt-auto pt-4">
                  <a
                    href={`#mis-citas/${item.id}`}
                    className="text-sm font-semibold text-caramel-dark underline underline-offset-4 hover:text-graphite"
                  >
                    Ver cita completa
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </main>
  )
}

export function MyProfilePage() {
  const profile = useApi<ProfileDto>('/mi-perfil')
  const loyalty = useApi<LoyaltyDto>('/mi-perfil/fidelizacion')
  const [editing, setEditing] = useState(false)
  const [notice, setNotice] = useState('')
  const client = profile.data ? profileClient(profile.data) : null

  const tierCode: TierCode = resolveTierCode(loyalty.data?.nivel.nombre)
  const theme = tierThemes[tierCode]
  const initialLetter = (client?.name || profile.data?.correo || 'M').trim().charAt(0).toUpperCase()
  const discountValue = Number(loyalty.data?.nivel.porcentaje_descuento ?? 0)

  return (
    <main id="contenido" className="client-container py-10 sm:py-14">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-display text-3xl sm:text-4xl">Mi perfil</h1>
          {client && (
            <button type="button" className="api-primary" onClick={() => setEditing(true)}>
              Editar mis datos
            </button>
          )}
        </div>
        <Feedback
          loading={profile.loading}
          error={profile.error}
          onRetry={profile.reload}
          notice={notice}
        />

        {client && (
          <>
            <section
              aria-label="Resumen de cuenta y nivel"
              className={`rounded-[24px] border p-6 shadow-card sm:p-7 ${theme.card}`}
            >
              <div className="flex flex-wrap items-center gap-4">
                <div
                  aria-hidden="true"
                  className={`grid size-14 shrink-0 place-items-center rounded-full font-display text-2xl font-semibold sm:size-16 ${theme.avatar}`}
                >
                  {initialLetter}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {loyalty.data && (
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold tracking-wide uppercase ${theme.badge}`}
                      >
                        <TierIcon code={tierCode} />
                        Nivel {loyalty.data.nivel.nombre}
                      </span>
                    )}
                    {loyalty.data && (
                      <span
                        className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${theme.discount}`}
                      >
                        {discountValue > 0
                          ? `${formatPercent(loyalty.data.nivel.porcentaje_descuento)}% de descuento`
                          : 'Beneficio inicial'}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-2 truncate font-display text-2xl sm:text-3xl">{client.name}</h2>
                </div>
              </div>
            </section>

            <section className={`api-panel mt-6 ${theme.accentBorder}`}>
              <h2 className="font-display text-2xl">Mis datos personales</h2>
              <dl className="mt-6 grid gap-5 text-sm sm:grid-cols-2">
                <div className="rounded-card bg-ivory p-4">
                  <dt className="text-xs font-medium text-stone">
                    {client.documentTypeCode || 'Documento'}
                  </dt>
                  <dd className="mt-1 font-semibold">{client.documentNumber || 'Sin registrar'}</dd>
                </div>
                <div className="rounded-card bg-ivory p-4">
                  <dt className="text-xs font-medium text-stone">Correo de acceso</dt>
                  <dd className="mt-1 break-all font-semibold">{profile.data?.correo}</dd>
                </div>
                <div className="rounded-card bg-ivory p-4">
                  <dt className="text-xs font-medium text-stone">Teléfono</dt>
                  <dd className="mt-1 font-semibold">{client.phone || 'Sin registrar'}</dd>
                </div>
                <div className="rounded-card bg-ivory p-4">
                  <dt className="text-xs font-medium text-stone">Correo de contacto</dt>
                  <dd className="mt-1 break-all font-semibold">{client.email || 'Sin registrar'}</dd>
                </div>
              </dl>
            </section>

            <ChangePasswordSection className="mt-6" />
          </>
        )}

        {editing && client && (
          <ProfileEditor
            initial={client}
            onClose={() => setEditing(false)}
            onSaved={() => {
              setEditing(false)
              profile.reload()
              setNotice('Tus datos se guardaron correctamente.')
            }}
          />
        )}
      </div>
    </main>
  )
}
