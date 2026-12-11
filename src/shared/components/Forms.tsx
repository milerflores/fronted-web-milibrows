import { useEffect, useId, useRef, useState } from 'react'
import type { InputHTMLAttributes, ReactNode } from 'react'
import { format12Hour } from '../agenda/dates'

export function Field({
  label,
  type,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const isPassword = type === 'password'
  return (
    <label htmlFor={id} className="block text-sm font-semibold">
      {label}
      {isPassword ? (
        <div className="relative mt-2">
          <input
            {...props}
            id={id}
            type={visible ? 'text' : 'password'}
            className="api-input border-line"
            style={{ paddingRight: '3rem', ...props.style }}
          />
          <button
            type="button"
            tabIndex={-1}
            aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            title={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            disabled={props.disabled}
            onClick={() => setVisible((current) => !current)}
            className="absolute inset-y-0 right-0 grid w-12 cursor-pointer place-items-center text-stone transition hover:text-graphite focus-visible:outline-2 focus-visible:outline-gold disabled:cursor-not-allowed disabled:opacity-50"
          >
            {visible ? (
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.77 21.77 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-3.17 4.35" />
                <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                <path d="M1 1l22 22" />
              </svg>
            ) : (
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        </div>
      ) : (
        <input {...props} id={id} type={type} className="api-input border-line mt-2" />
      )}
    </label>
  )
}
export function Feedback({
  error,
  notice,
  loading,
  onRetry,
}: {
  error?: string
  notice?: string
  loading?: boolean
  onRetry?: () => void
}) {
  const [dismissedNotice, setDismissedNotice] = useState('')
  const showNotice = Boolean(notice) && notice !== dismissedNotice

  return (
    <>
      {loading && (
        <div
          role="status"
          aria-label="Cargando contenido"
          className="my-4 space-y-3 rounded-[16px] border border-line bg-white/80 p-5"
        >
          <span className="sr-only">Cargando…</span>
          <div className="h-3.5 w-1/3 animate-pulse rounded-full bg-sand" />
          <div className="h-3 w-4/5 animate-pulse rounded-full bg-sand/85" />
          <div className="h-3 w-3/5 animate-pulse rounded-full bg-sand/70" />
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="my-4 flex flex-wrap items-center justify-between gap-3 rounded-card border border-caramel/25 bg-[#FAF0EA] px-4 py-3.5 text-sm text-caramel-dark"
        >
          <div className="flex items-start gap-2.5">
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              className="mt-0.5 size-4 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="10" cy="10" r="8" />
              <path d="M10 6v4.5" />
              <circle cx="10" cy="13.8" r="0.6" fill="currentColor" />
            </svg>
            <span>{error}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="cursor-pointer rounded-full border border-caramel/30 bg-white/80 px-3 py-1 text-xs font-semibold text-caramel-dark transition hover:bg-white"
            >
              Reintentar
            </button>
          )}
        </div>
      )}
      {showNotice && (
        <div
          role="status"
          className="my-4 flex items-center justify-between gap-3 rounded-card border border-sage/25 bg-[#E9EEE3] px-4 py-3.5 text-sm text-sage-dark"
        >
          <div className="flex items-center gap-2.5">
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              className="size-4 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="10" cy="10" r="8" />
              <path d="M6.8 10.2l2.1 2.1 4.4-4.4" />
            </svg>
            <span>{notice}</span>
          </div>
          <button
            type="button"
            aria-label="Cerrar aviso"
            onClick={() => setDismissedNotice(notice ?? '')}
            className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-full text-sage-dark/80 transition hover:bg-sage/15 hover:text-sage-dark"
          >
            ×
          </button>
        </div>
      )}
    </>
  )
}

export function EmptyState({
  title,
  description,
  action,
  className = '',
}: {
  title: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={`api-panel flex flex-col items-center justify-center py-12 text-center ${className}`}
    >
      <div
        aria-hidden="true"
        className="mb-4 grid size-12 place-items-center rounded-full bg-sand text-stone"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="5" width="18" height="16" rx="2.5" />
          <path d="M16 3v4M8 3v4M3 10h18" />
        </svg>
      </div>
      <h3 className="font-display text-lg font-semibold text-graphite">{title}</h3>
      {description && (
        <p className="mt-2 max-w-md text-sm leading-relaxed text-stone">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
export function Modal({
  title,
  children,
  onClose,
  busy = false,
}: {
  title: string
  children: ReactNode
  onClose: () => void
  busy?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const mounted = useRef(false)
  const titleId = useId()
  useEffect(() => {
    mounted.current = true
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => {
      mounted.current = false
      if (dialog?.open) dialog.close()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="api-modal"
      onClose={() => {
        if (mounted.current && !ref.current?.open) onClose()
      }}
      onClick={(event) => {
        if (event.target === ref.current && !busy) onClose()
      }}
      onCancel={(event) => {
        if (busy) event.preventDefault()
      }}
    >
      <div className="flex shrink-0 items-center justify-between gap-4 border-b border-line p-6 sm:px-8">
        <h2 id={titleId} className="font-display text-2xl sm:text-3xl">
          {title}
        </h2>
        <button
          type="button"
          className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-white text-xl leading-none text-graphite transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-50"
          aria-label="Cerrar"
          disabled={busy}
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <div className="api-modal__body p-6 sm:p-8">{children}</div>
    </dialog>
  )
}
export function Drawer({
  title,
  eyebrow,
  onBack,
  backLabel = 'Volver',
  children,
  onClose,
  busy = false,
  size = 'md',
}: {
  title: string
  eyebrow?: string
  onBack?: () => void
  backLabel?: string
  children: ReactNode
  onClose: () => void
  busy?: boolean
  size?: 'md' | 'lg'
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const mounted = useRef(false)
  const titleId = useId()
  useEffect(() => {
    mounted.current = true
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => {
      mounted.current = false
      if (dialog?.open) dialog.close()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={`api-drawer ${size === 'lg' ? 'api-drawer--lg' : ''}`}
      onClose={() => {
        if (mounted.current && !ref.current?.open) onClose()
      }}
      onClick={(event) => {
        if (event.target === ref.current && !busy) onClose()
      }}
      onCancel={(event) => {
        if (busy) event.preventDefault()
      }}
    >
      <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line bg-ivory/60 px-6 py-5 sm:px-7">
        <div className="min-w-0">
          {onBack && (
            <button
              type="button"
              disabled={busy}
              onClick={onBack}
              className="mb-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-stone transition hover:text-graphite disabled:opacity-50"
            >
              <span aria-hidden="true">←</span>
              <span>{backLabel}</span>
            </button>
          )}
          {eyebrow && (
            <p className="text-xs font-semibold tracking-[.12em] text-caramel-dark uppercase">
              {eyebrow}
            </p>
          )}
          <h2 id={titleId} className="mt-0.5 truncate font-display text-2xl">
            {title}
          </h2>
        </div>
        <button
          type="button"
          className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-white text-xl leading-none text-graphite transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-50"
          aria-label="Cerrar panel"
          disabled={busy}
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <div className="api-drawer__body p-6 sm:p-7">{children}</div>
    </dialog>
  )
}
export function ServiceResults({
  services,
}: {
  services: {
    id: string
    serviceName: string
    stylistName?: string
    startTime?: string
    agreedPrice: number
    agreedDuration: number
    result: string
    resultReason?: string
  }[]
}) {
  const labels: Record<string, string> = {
    pendiente: 'Pendiente',
    en_proceso: 'En proceso',
    realizado: 'Realizado',
    cancelado: 'Cancelado',
    no_realizado: 'No realizado',
  }
  return (
    <ul className="divide-y divide-line">
      {services.map((service) => (
        <li key={service.id} className="flex flex-wrap items-start justify-between gap-3 py-4 text-sm">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{service.serviceName}</p>
            <p className="mt-1 text-stone">
              {service.startTime ? `${format12Hour(service.startTime)} · ` : ''}
              {service.stylistName ? `${service.stylistName} · ` : ''}
              {service.agreedDuration} min · {labels[service.result] ?? service.result}
            </p>
            {service.resultReason && <p className="mt-1 text-stone">{service.resultReason}</p>}
          </div>
          <strong className="shrink-0 whitespace-nowrap">
            {new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(
              service.agreedPrice,
            )}
          </strong>
        </li>
      ))}
    </ul>
  )
}
