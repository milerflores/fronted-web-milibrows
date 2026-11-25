import { useEffect, useId, useRef, useState } from 'react'
import type { InputHTMLAttributes, ReactNode } from 'react'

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
  return (
    <>
      {loading && (
        <p role="status" className="py-6 text-sm text-stone">
          Cargando…
        </p>
      )}
      {error && (
        <div role="alert" className="my-4 rounded-card bg-[#FAF0EA] p-4 text-sm text-caramel-dark">
          {error}
          {onRetry && (
            <button type="button" onClick={onRetry} className="ml-3 font-semibold underline">
              Reintentar
            </button>
          )}
        </div>
      )}
      {notice && (
        <p role="status" className="my-4 rounded-card bg-[#E9EEE3] p-4 text-sm text-sage-dark">
          {notice}
        </p>
      )}
    </>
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
              {service.startTime ? `${service.startTime} · ` : ''}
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
