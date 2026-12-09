import { useEffect, useRef, useState } from 'react'
import type { PublicService, ServiceCategory } from '../../shared/agenda/types'
import { groupServices } from '../../shared/agenda/agendaService'
import { formatDuration } from '../../shared/agenda/dates'
import { ServiceCard, ServiceImage } from '../components/CatalogCards'
import { CatalogState } from '../components/CatalogState'

const RELATED_LIMIT = 3
const money = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' })
const sectionHeading = 'font-display text-[clamp(2rem,3.2vw,3rem)] leading-[1.1] tracking-[-.04em]'
const bookingSteps = ['Elige a tu estilista', 'Escoge fecha y hora', 'Confirma tu cita']

export function ServiceDetailPage({
  serviceId,
  services,
  categories,
  loading,
  error,
  onRetry,
  onBookService,
  overlayHeader,
  pointRate,
}: {
  serviceId: string
  services: PublicService[] | null
  categories: ServiceCategory[]
  loading: boolean
  error: string
  onRetry: () => void
  onBookService: (id: string) => void
  /** El encabezado se superpone a la página y el contenido debe dejarle espacio. */
  overlayHeader: boolean
  /** Soles por punto del club, o null si aún no se conoce. */
  pointRate: number | null
}) {
  const groups = groupServices(services ?? [], categories)
  const ordered = groups.flatMap((group) => group.services)
  const service = ordered.find((item) => item.id === serviceId)
  const group = groups.find((item) => item.services.some((other) => other.id === serviceId))
  const categoryName = groups.length > 1 ? group?.title : undefined
  const sameCategory = group?.services.filter((item) => item.id !== serviceId) ?? []
  const related = (
    sameCategory.length ? sameCategory : ordered.filter((item) => item.id !== serviceId)
  ).slice(0, RELATED_LIMIT)
  const relatedTitle =
    sameCategory.length && categoryName ? `Otros servicios de ${categoryName}` : 'Otros servicios'
  const points = service && pointRate && pointRate > 0 ? Math.floor(service.price / pointRate) : 0
  const topSpacing = overlayHeader ? 'pt-28 sm:pt-32' : 'pt-10 sm:pt-14'

  const heroActionRef = useRef<HTMLButtonElement>(null)
  const summaryRef = useRef<HTMLElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const [showBar, setShowBar] = useState(false)
  const serviceName = service?.name

  useEffect(() => {
    if (!serviceName) return
    const previous = document.title
    document.title = `${serviceName} · MiliBrows Studio`
    return () => {
      document.title = previous
    }
  }, [serviceName])

  // La barra inferior aparece solo cuando ningún botón de reserva está a la vista.
  useEffect(() => {
    if (!serviceName) return
    const targets = [heroActionRef.current, summaryRef.current, endRef.current].filter(
      (target): target is HTMLElement => target !== null,
    )
    const visible = new Set<Element>()
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target)
        else visible.delete(entry.target)
      }
      setShowBar(visible.size === 0)
    })
    targets.forEach((target) => observer.observe(target))
    return () => observer.disconnect()
  }, [serviceName])

  if (loading || error || !service)
    return (
      <main className={`bg-black pb-20 ${topSpacing}`}>
        <div className="client-container">
          {loading || error ? (
            <CatalogState loading={loading} error={error} onRetry={onRetry} />
          ) : (
            <section className="api-panel mx-auto max-w-xl">
              <h1 className="font-display text-3xl sm:text-4xl">
                Este servicio ya no está disponible
              </h1>
              <p className="mt-4 text-stone">
                Puede que se haya retirado del catálogo. Revisa los demás servicios del estudio.
              </p>
              <a href="#servicios" className="api-primary mt-6">
                Ver servicios
              </a>
            </section>
          )}
        </div>
      </main>
    )

  return (
    <main>
      <section
        className={`bg-black pb-14 text-white sm:pb-20 ${topSpacing}`}
        aria-labelledby="service-title"
      >
        <div className="client-container">
          <a
            href="#servicios"
            className="inline-flex items-center gap-2 text-sm font-semibold text-white/75 no-underline transition hover:text-gold"
          >
            <span aria-hidden="true">←</span> Volver a servicios
          </a>
          <div className="mt-8 grid items-center gap-8 sm:mt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16">
            <ServiceImage
              service={service}
              large
              className="aspect-[16/10] rounded-[18px] shadow-card lg:order-last lg:aspect-[4/3]"
            />
            <div>
              {categoryName && (
                <p className="client-eyebrow client-eyebrow--light mb-4">{categoryName}</p>
              )}
              <h1
                id="service-title"
                className="font-display text-[clamp(2.4rem,5vw,4.5rem)] leading-[1.05] tracking-[-.045em] text-balance"
              >
                {service.name}
              </h1>
              <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-4 border-t border-white/15 pt-6">
                <div>
                  <dt className="text-xs font-semibold tracking-[.14em] text-white/60 uppercase">
                    Duración
                  </dt>
                  <dd className="mt-1 text-lg">{formatDuration(service.duration)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold tracking-[.14em] text-white/60 uppercase">
                    Precio
                  </dt>
                  <dd className="mt-1 text-lg font-semibold text-gold">
                    {money.format(service.price)}
                  </dd>
                </div>
              </dl>
              <button
                ref={heroActionRef}
                type="button"
                className="client-primary mt-10"
                onClick={() => onBookService(service.id)}
              >
                Reservar este servicio <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="client-container grid items-start gap-12 py-16 sm:py-20 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-16">
        <div>
          <section aria-labelledby="service-about">
            <h2 id="service-about" className={sectionHeading}>
              Sobre el servicio
            </h2>
            <p className="mt-6 max-w-[65ch] text-base leading-relaxed whitespace-pre-line text-stone sm:text-lg">
              {service.description ||
                'Consulta con el estudio los detalles de este servicio al momento de tu cita.'}
            </p>
          </section>
          <section className="mt-16" aria-labelledby="booking-steps">
            <h2 id="booking-steps" className={sectionHeading}>
              Reserva en pocos pasos
            </h2>
            <ol className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              {bookingSteps.map((step, stepIndex) => (
                <li
                  key={step}
                  className="flex flex-col gap-3 sm:flex-1 sm:flex-row sm:items-center"
                >
                  <div className="flex flex-1 items-center gap-3 rounded-full border border-line bg-white py-2 pr-5 pl-2">
                    <span
                      aria-hidden="true"
                      className="grid size-9 shrink-0 place-items-center rounded-full bg-champagne font-display text-lg text-graphite"
                    >
                      {stepIndex + 1}
                    </span>
                    <span className="text-sm leading-tight font-semibold text-graphite">
                      {step}
                    </span>
                  </div>
                  {stepIndex < bookingSteps.length - 1 && (
                    <span aria-hidden="true" className="self-center text-xl leading-none text-gold">
                      <span className="sm:hidden">↓</span>
                      <span className="hidden sm:inline">→</span>
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside
          ref={summaryRef}
          aria-label="Resumen del servicio"
          className="rounded-[18px] bg-white p-6 shadow-card sm:p-8 lg:sticky lg:top-8"
        >
          <p className="font-display text-2xl leading-snug">{service.name}</p>
          <dl className="mt-5 divide-y divide-line border-y border-line text-sm">
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-stone">Duración</dt>
              <dd className="font-semibold text-graphite">{formatDuration(service.duration)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-stone">Precio</dt>
              <dd className="text-base font-semibold text-graphite">
                {money.format(service.price)}
              </dd>
            </div>
          </dl>
          {points > 0 && (
            <div className="mt-5 rounded-xl bg-champagne/45 p-4 text-sm leading-relaxed">
              <p className="text-graphite">
                Acumulas <strong>{points} puntos</strong> en el Club MiliBrows al pagar este
                servicio.
              </p>
              <a
                href="#club"
                className="mt-2 inline-flex items-center gap-1 font-semibold text-caramel-dark no-underline transition hover:text-graphite"
              >
                Conoce el club <span aria-hidden="true">→</span>
              </a>
            </div>
          )}
          <button
            type="button"
            className="client-primary mt-6 w-full"
            onClick={() => onBookService(service.id)}
          >
            Reservar este servicio
          </button>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="bg-sand py-16 sm:py-20" aria-labelledby="related-title">
          <div className="client-container">
            <h2 id="related-title" className={`${sectionHeading} mb-10`}>
              {relatedTitle}
            </h2>
            <div className="grid auto-rows-fr gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <ServiceCard key={item.id} service={item} onBook={onBookService} />
              ))}
            </div>
          </div>
        </section>
      )}
      <div ref={endRef} aria-hidden="true" />

      <div
        className={`fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-black/95 text-white backdrop-blur transition duration-200 lg:hidden ${
          showBar ? 'translate-y-0' : 'pointer-events-none translate-y-full'
        }`}
        inert={!showBar}
      >
        <div className="client-container flex items-center justify-between gap-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{service.name}</p>
            <p className="text-sm text-gold">{money.format(service.price)}</p>
          </div>
          <button
            type="button"
            className="client-primary min-h-[44px] shrink-0"
            onClick={() => onBookService(service.id)}
          >
            Reservar
          </button>
        </div>
      </div>
    </main>
  )
}
