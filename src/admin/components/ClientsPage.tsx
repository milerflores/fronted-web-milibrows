import { useEffect, useState } from 'react'
import { getClientList } from '../../shared/agenda/agendaService'
import { todayKey } from '../../shared/agenda/dates'
import type { AgendaData, Client, Actor } from '../../shared/agenda/types'
import { exportToExcel } from '../../shared/exportExcel'
import { EmptyState, Feedback } from '../../shared/components/Forms'
import { Icon } from './Icon'

interface ClientsPageProps {
  actor: Actor
  data: AgendaData | null
  notice: string | null
  onOpen: (client: Client) => void
  onEdit: (client: Client) => void
  onNew: () => void
}

function normalized(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function ClientsPage({ actor, data, notice, onOpen, onEdit, onNew }: ClientsPageProps) {
  const [clients, setClients] = useState<Client[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let active = true
    getClientList()
      .then((result) => {
        if (active) {
          setClients(result)
          setLoading(false)
          setError('')
        }
      })
      .catch((cause) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'No se pudo cargar el listado.')
          setLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [actor, data, retryCount])

  const search = normalized(query)
  const digits = query.replace(/\D/g, '')
  const visible = clients.filter(
    (client) =>
      normalized(client.name).includes(search) ||
      (client.documentNumber.toLowerCase().includes(query.trim().toLowerCase()) &&
        query.trim().length > 0) ||
      (digits.length > 0 && client.phone.replace(/\D/g, '').includes(digits)),
  )

  return (
    <main id="clientes" className="mx-auto max-w-6xl space-y-7 px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl">Clientes</h1>
          <p className="mt-2 text-sm text-stone">
            Contacto e historial de atenciones en un solo lugar.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {actor.role === 'administrador' && (
            <button
              type="button"
              className="api-secondary"
              disabled={!visible.length}
              onClick={() => {
                exportToExcel(`milibrows-clientes-${todayKey()}`, [
                  {
                    name: 'Clientes',
                    columns: ['ID', 'Nombre completo', 'Tipo doc.', 'N.º documento', 'Teléfono', 'Correo'],
                    rows: visible.map((c) => [
                      c.id,
                      c.name,
                      c.documentTypeCode || 'DOC',
                      c.documentNumber,
                      c.phone,
                      c.email,
                    ]),
                  },
                ])
              }}
            >
              Exportar Excel
            </button>
          )}
          <button type="button" className="api-primary" onClick={onNew}>
            Nuevo cliente
          </button>
        </div>
      </div>
      <Feedback notice={notice ?? ''} />
      <section aria-label="Listado de clientes" className="api-panel">
        <div className="pb-5">
          <label className="block text-sm font-semibold" htmlFor="clients-search">
            Buscar por nombre, DNI o teléfono
            <input
              id="clients-search"
              className="api-input mt-2"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Nombre, DNI o teléfono"
            />
          </label>
        </div>
        {loading ? (
          <Feedback loading />
        ) : error ? (
          <Feedback
            error={error}
            onRetry={() => {
              setLoading(true)
              setRetryCount((count) => count + 1)
            }}
          />
        ) : !clients.length ? (
          <EmptyState
            className="border-0 shadow-none"
            title="Todavía no hay clientes registrados"
            description="Registra el primer cliente para gestionar su historial, reservas y beneficios."
            action={
              <button type="button" className="api-primary" onClick={onNew}>
                Nuevo cliente
              </button>
            }
          />
        ) : !visible.length ? (
          <EmptyState
            className="border-0 shadow-none"
            title="Sin resultados para esa búsqueda"
            description="Verifica el nombre, DNI o número de teléfono e intenta nuevamente."
          />
        ) : (
          <div className="divide-y divide-line">
            {visible.map((client) => {
              const initial = (client.name.trim().charAt(0) || '?').toUpperCase()
              return (
                <div
                  key={client.id}
                  className="-mx-3 flex flex-wrap items-center justify-between gap-4 rounded-xl px-3 py-4 transition hover:bg-sand/45"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3.5">
                    <span
                      aria-hidden="true"
                      className="grid size-10 shrink-0 place-items-center rounded-full bg-champagne/80 font-display text-sm font-bold text-black"
                    >
                      {initial}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-semibold text-graphite">{client.name}</p>
                        {client.documentNumber && (
                          <span className="rounded-full bg-sand px-2.5 py-0.5 text-xs font-medium text-stone">
                            {client.documentTypeCode || 'DOC'} {client.documentNumber}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-stone">
                        {client.phone || 'Sin teléfono'}
                        {client.email && (
                          <span className="block break-all sm:inline sm:before:mx-2 sm:before:content-['·']">
                            {client.email}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      className="api-secondary"
                      onClick={() => onOpen(client)}
                    >
                      Ver ficha
                    </button>
                    <button
                      type="button"
                      className="api-secondary"
                      onClick={() => onEdit(client)}
                    >
                      Editar
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
      {!loading && !error && visible.length > 0 && (
        <p className="flex items-center gap-2 text-xs text-stone">
          <Icon name="user" className="size-4" />
          {visible.length} {visible.length === 1 ? 'cliente visible' : 'clientes visibles'}
        </p>
      )}
    </main>
  )
}
