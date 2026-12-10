import { useEffect, useState } from 'react'
import type { PublicStudioInfoDto } from '../../shared/api/types'
import type { PublicService, PublicStylist, ServiceCategory } from '../../shared/agenda/types'
import { groupServices } from '../../shared/agenda/agendaService'

import { ServiceCard, StudioTeam } from '../components/CatalogCards'
import { CatalogState } from '../components/CatalogState'
import hero from '../../assets/images/home/hero.jpg'
import instalacion from '../../assets/images/home/instalacion.jpg'
import invitacion from '../../assets/images/home/invitacion.jpg'

const SERVICE_PREVIEW_LIMIT = 6

export function HomePage({
  services,
  categories = [],
  stylists,
  studioInfo,
  loading,
  error,
  teamLoading,
  teamError,
  onRetry,
  onRetryTeam,
  onBookService,
}: {
  services: PublicService[] | null
  categories?: ServiceCategory[]
  stylists: PublicStylist[] | null
  studioInfo?: PublicStudioInfoDto | null
  loading: boolean
  error: string
  teamLoading: boolean
  teamError: string
  onRetry: () => void
  onRetryTeam: () => void
  onBookService: (id: string) => void
}) {
  const availableServices = services ?? []
  const availableStylists = stylists ?? []
  const [activeCategory, setActiveCategory] = useState('')
  const [showAllServices, setShowAllServices] = useState(false)
  const serviceGroups = groupServices(availableServices, categories)
  const showCategoryFilters = serviceGroups.length > 1
  const activeGroup = serviceGroups.find((group) => group.key === activeCategory)
  const visibleServices = (activeGroup ? [activeGroup] : serviceGroups).flatMap((group) =>
    group.services.map((service) => ({ service, categoryName: group.title })),
  )
  const servicesCollapsed =
    !activeGroup && !showAllServices && visibleServices.length > SERVICE_PREVIEW_LIMIT
  const shownServices = servicesCollapsed
    ? visibleServices.slice(0, SERVICE_PREVIEW_LIMIT)
    : visibleServices
  const rateNumber = Number(studioInfo?.monto_por_punto ?? 1)
  const formattedRate = Number.isInteger(rateNumber) ? String(rateNumber) : rateNumber.toFixed(2)
  const ratePhrase =
    rateNumber === 1
      ? '1 punto por cada S/ 1 pagado'
      : `1 punto por cada S/ ${formattedRate} pagados`
  const tierStyles = [
    {
      card: 'border-sage/45 bg-gradient-to-br from-[#DCE3CE] via-[#EAEFE0] to-[#F5E9C8] text-black',
      badge: 'bg-sage-dark text-ivory',
      muted: 'text-graphite/80',
      divider: 'border-sage/25',
      check: 'bg-sage-dark text-ivory',
    },
    {
      card: 'border-[#8C6839]/80 bg-gradient-to-br from-[#B8925A] via-[#9A7442] to-[#7C5A30] text-ivory',
      badge: 'bg-champagne text-black',
      muted: 'text-ivory/85',
      divider: 'border-white/20',
      check: 'bg-champagne text-black',
    },
    {
      card: 'border-gold/75 bg-gradient-to-br from-[#2E2922] via-[#221E1A] to-[#171512] text-ivory',
      badge: 'bg-champagne text-black',
      muted: 'text-ivory/75',
      divider: 'border-white/15',
      check: 'bg-champagne text-black',
    },
  ]
  const rawLevels = studioInfo?.niveles?.length
    ? studioInfo.niveles
    : [
        { id: 1, nombre: 'Glow', puntos_minimos: 0, porcentaje_descuento: '5', activo: true },
        { id: 2, nombre: 'Golden', puntos_minimos: 400, porcentaje_descuento: '10', activo: true },
        { id: 3, nombre: 'VIP', puntos_minimos: 800, porcentaje_descuento: '15', activo: true },
      ]
  const clubTiers = rawLevels.map((lvl, index) => {
    const pct = Number(lvl.porcentaje_descuento)
    const pctLabel = Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(2)}%`
    const nextTier = rawLevels[index + 1]
    const style =
      index === 0 ? tierStyles[0] : index === rawLevels.length - 1 ? tierStyles[2] : tierStyles[1]
    const tagline =
      index === 0
        ? 'Tu bienvenida desde el primer día.'
        : index === rawLevels.length - 1
          ? 'Nuestra membresía más exclusiva del estudio.'
          : 'Beneficios preferenciales por tu constancia.'
    const perks =
      index === 0
        ? [
            `${pctLabel} de descuento automático en tus citas`,
            `Acumulación de ${ratePhrase}`,
            'Gestión rápida de reservas e historial en línea',
          ]
        : nextTier
          ? [
              `${pctLabel} de descuento automático en cada servicio`,
              `Ascenso inmediato al alcanzar ${lvl.puntos_minimos} puntos`,
              `Seguimiento en tiempo real de tu progreso hacia ${nextTier.nombre}`,
            ]
          : [
              `${pctLabel} de descuento permanente en todos tus servicios`,
              'El máximo nivel de reconocimiento en MiliBrows Studio',
              'Beneficio aplicado automáticamente al reservar y cobrar',
            ]
    return {
      name: lvl.nombre,
      points: `Desde ${lvl.puntos_minimos} pts`,
      discount: pctLabel,
      tagline,
      ...style,
      perks,
    }
  })
  const [showTop, setShowTop] = useState(false)

  useEffect(() => {
    const scroller = document.getElementById('client-scroll')
    const target: EventTarget = scroller ?? window
    const onScroll = () => setShowTop((scroller ? scroller.scrollTop : window.scrollY) > 420)
    onScroll()
    target.addEventListener('scroll', onScroll, { passive: true })
    return () => target.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <main id="contenido" className="client-home-page">
      <section
        id="inicio"
        className="client-home-hero relative isolate flex items-center justify-center overflow-hidden text-center text-white"
        aria-labelledby="hero-title"
      >
        {/* En celulares la foto se recortaba demasiado: se usa el fondo sólido de .client-home-hero
            y una imagen vacía para que el navegador no descargue la foto. */}
        <picture className="hidden sm:contents">
          <source media="(max-width: 639px)" srcSet="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" />
          <img
            src={hero}
            alt=""
            className="absolute inset-0 -z-20 h-full w-full object-cover object-[54%_center]"
          />
        </picture>
        <div
          className="absolute inset-0 -z-10 hidden bg-gradient-to-b from-graphite/60 via-graphite/40 to-graphite/55 sm:block"
          aria-hidden="true"
        />
        <div className="client-container relative z-10 flex flex-col items-center pb-20 pt-44 sm:pt-48">
          <h1
            id="hero-title"
            className="max-w-[15ch] font-display text-[clamp(3.4rem,8vw,8rem)] leading-[1.02] tracking-[-.055em] text-balance"
          >
            La belleza está <span className="italic">en cada detalle.</span>
          </h1>
          <p className="mt-8 max-w-[48ch] text-base leading-relaxed text-white/95 sm:text-lg">
            Conoce los servicios de MiliBrows Studio
          </p>
          <a href="#servicios" className="client-hero-action mt-12">
            <span>Servicios</span>
            <span
              className="grid size-11 shrink-0 place-items-center rounded-full bg-ivory text-xl text-graphite"
              aria-hidden="true"
            >
              →
            </span>
          </a>
        </div>
      </section>
      <section
        id="servicios"
        className="bg-black py-20 text-white sm:py-28"
        aria-labelledby="services-title"
      >
        <div className="client-container">
          <div className="mb-12 flex flex-wrap items-end justify-between gap-8">
            <div className="max-w-[720px]">
              <h2 id="services-title" className="client-section-heading">
                Nuestros servicios
              </h2>
              <p className="mt-4 max-w-[58ch] text-base leading-relaxed text-white/80 sm:text-lg">
                Explora todos los servicios disponibles, sus tiempos y precios. Elige el cuidado que
                mejor va contigo.
              </p>
            </div>
            <a href="#reservar" className="client-secondary shrink-0 gap-2">
              Reservar cita <span aria-hidden="true">→</span>
            </a>
          </div>
          <CatalogState loading={loading} error={error} onRetry={onRetry} />
          {!loading &&
            !error &&
            (availableServices.length ? (
              <>
                {showCategoryFilters && (
                  <div
                    role="group"
                    aria-label="Filtrar servicios por categoría"
                    className="client-category-filters -mx-5 mb-10 flex gap-3 overflow-x-auto px-5 pt-1 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
                  >
                    {[{ key: '', title: 'Todos' }, ...serviceGroups].map((group) => {
                      const selected = (activeGroup?.key ?? '') === group.key
                      return (
                        <button
                          key={group.key || 'todos'}
                          type="button"
                          aria-pressed={selected}
                          className="client-category-chip"
                          onClick={() => {
                            setActiveCategory(group.key)
                            setShowAllServices(false)
                          }}
                        >
                          {group.title}
                        </button>
                      )
                    })}
                  </div>
                )}
                <p className="sr-only" aria-live="polite">
                  {showCategoryFilters &&
                    `${visibleServices.length} ${visibleServices.length === 1 ? 'servicio' : 'servicios'}${activeGroup ? ` en ${activeGroup.title}` : ''}`}
                </p>
                <div className="grid auto-rows-fr gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {shownServices.map(({ service, categoryName }) => (
                    <ServiceCard
                      key={service.id}
                      service={service}
                      category={showCategoryFilters && !activeGroup ? categoryName : undefined}
                      onBook={onBookService}
                    />
                  ))}
                </div>
                {!activeGroup && visibleServices.length > SERVICE_PREVIEW_LIMIT && (
                  <div className="mt-10 flex justify-center">
                    <button
                      type="button"
                      className="client-secondary gap-2"
                      aria-expanded={!servicesCollapsed}
                      onClick={() => setShowAllServices((value) => !value)}
                    >
                      {servicesCollapsed
                        ? `Ver todos los servicios (${visibleServices.length})`
                        : 'Ver menos'}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <p className="rounded-[18px] bg-white p-8 text-stone">
                No hay servicios activos para mostrar.
              </p>
            ))}
        </div>
      </section>
      <section
        id="club"
        className="border-t border-white/10 bg-gradient-to-b from-[#25221E] to-[#1D1B18] py-20 text-ivory sm:py-28"
        aria-labelledby="club-title"
      >
        <div className="client-container">
          <div className="mb-12 flex flex-wrap items-end justify-between gap-8">
            <div className="max-w-[780px]">
              <h2
                id="club-title"
                className="font-display text-[clamp(2.4rem,4.2vw,4.3rem)] leading-[1.12] tracking-[-.045em] text-balance text-ivory"
              >
                Cada visita suma beneficios reales en{' '}
                <span className="inline-flex align-middle items-center gap-2 rounded-full bg-champagne px-4 py-1.5 font-sans text-sm font-bold tracking-wider text-black uppercase shadow-xs sm:text-base">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="size-4 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M6 3h12l4 6-10 12L2 9l4-6z" />
                    <path d="M2 9h20" />
                    <path d="M12 21L8.5 9 12 3l3.5 6L12 21z" />
                  </svg>
                  MiliBrows Club
                </span>
              </h2>
              <p className="mt-5 max-w-[58ch] text-base leading-relaxed text-ivory/75 sm:text-lg">
                Al crear tu cuenta formas parte del club automáticamente. Acumula{' '}
                <strong className="text-ivory">{ratePhrase}</strong> y sube de nivel para disfrutar
                descuentos permanentes en cada atención.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <a href="#registro" className="api-primary">
                Unirme gratis
              </a>
              <a
                href="#login"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-white/25 bg-white/8 px-5 py-2.5 text-sm font-semibold text-ivory no-underline transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-gold"
              >
                Ya tengo cuenta
              </a>
            </div>
          </div>

          <div className="grid auto-rows-fr gap-6 lg:grid-cols-3">
            {clubTiers.map((tier) => (
              <article
                key={tier.name}
                className={`flex h-full flex-col rounded-[24px] border p-7 shadow-card transition hover:-translate-y-1 ${tier.card}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold tracking-wide uppercase ${tier.badge}`}
                  >
                    Nivel {tier.name}
                  </span>
                  <span className={`text-xs font-semibold ${tier.muted}`}>{tier.points}</span>
                </div>
                <div className="mt-6 flex items-baseline gap-2">
                  <span className="font-display text-5xl font-semibold tracking-tight">
                    {tier.discount}
                  </span>
                  <span className={`text-sm font-medium ${tier.muted}`}>
                    de descuento automático
                  </span>
                </div>
                <p className={`mt-3 text-sm leading-relaxed ${tier.muted}`}>{tier.tagline}</p>
                <ul className={`mt-6 space-y-3 border-t pt-5 text-sm ${tier.divider}`}>
                  {tier.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 inline-grid size-4 shrink-0 place-items-center rounded-full text-[10px] font-bold ${tier.check}`}
                      >
                        ✓
                      </span>
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section
        className="relative isolate flex min-h-[620px] items-center overflow-hidden bg-graphite py-24 text-white sm:py-32"
        aria-labelledby="studio-title"
      >
        <img
          src={instalacion}
          alt=""
          loading="lazy"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 -z-10 bg-graphite/60" aria-hidden="true" />
        <div className="client-container">
          <div className="max-w-[680px]">
            <h2
              id="studio-title"
              className="max-w-[13ch] font-display text-[clamp(2.8rem,5.5vw,5.6rem)] leading-[1.05] tracking-[-.04em]"
            >
              Un espacio para elegir con calma.
            </h2>
            <p className="mt-6 max-w-[47ch] text-base leading-relaxed text-white/90 sm:text-lg">
              Un lugar preparado para disfrutar cada atención con calma. Conoce nuestros servicios y
              a las estilistas que te acompañarán.
            </p>
            <a
              href="#estilistas"
              className="mt-8 inline-flex items-center gap-2 border-b border-champagne/70 pb-1 text-base font-semibold text-champagne transition hover:border-white hover:text-white"
            >
              Conocer a las estilistas <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </section>
      <section
        id="estilistas"
        className="bg-sage-dark py-20 text-white sm:py-28"
        aria-labelledby="team-title"
      >
        <div className="client-container">
          <div className="mb-12 max-w-[720px]">
            <h2 id="team-title" className="client-section-heading">
              Nuestro equipo
            </h2>
            <p className="mt-4 max-w-[54ch] text-base leading-relaxed text-white/85 sm:text-lg">
              Conoce a las estilistas que te acompañarán en cada atención y los servicios en los que
              se especializan.
            </p>
          </div>
          <CatalogState loading={teamLoading} error={teamError} onRetry={onRetryTeam} />
          {!teamLoading &&
            !teamError &&
            (availableStylists.length ? (
              <StudioTeam stylists={availableStylists} services={availableServices} />
            ) : (
              <p className="rounded-[18px] bg-white p-8 text-stone">
                Al reservar podrás elegir entre las estilistas disponibles para tus servicios y la
                fecha que prefieras.
              </p>
            ))}
        </div>
      </section>
      <section
        className="relative isolate flex min-h-[470px] items-center overflow-hidden bg-black py-20 text-white sm:min-h-[520px] sm:py-28"
        aria-labelledby="invitation-title"
      >
        <img
          src={invitacion}
          alt=""
          loading="lazy"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-0 -z-10 bg-gradient-to-r from-black/85 via-black/55 to-black/25"
          aria-hidden="true"
        />
        <div className="client-container">
          <div className="max-w-[620px]">
            <h2
              id="invitation-title"
              className="max-w-[15ch] font-display text-4xl leading-tight tracking-[-.04em] text-balance sm:text-5xl lg:text-6xl"
            >
              ¿Lista para tu próxima visita?
            </h2>
            <p className="mt-5 max-w-[38ch] text-lg leading-relaxed text-white/90">
              Elige el momento y los servicios que mejor van contigo.
            </p>
            <a href="#reservar" className="client-primary mt-8 shadow-lg">
              Reservar cita
            </a>
          </div>
        </div>
      </section>
      {showTop && (
        <button
          type="button"
          aria-label="Volver arriba"
          title="Volver arriba"
          onClick={() => {
            const scroller = document.getElementById('client-scroll')
            if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' })
            else window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
          className="fixed right-5 bottom-5 z-30 grid size-12 cursor-pointer place-items-center rounded-full bg-champagne text-black shadow-[0_10px_28px_rgb(26_26_26/25%)] transition hover:-translate-y-0.5 hover:bg-[#EAD58E] focus-visible:outline-2 focus-visible:outline-gold sm:right-8 sm:bottom-8"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M10 15V5" />
            <path d="M5 10l5-5 5 5" />
          </svg>
        </button>
      )}
    </main>
  )
}
