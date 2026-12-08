import { useState } from 'react'
import { useApi } from '../../shared/api/useApi'
import type { ClientDto } from '../../shared/api/types'
import { createClient, mapClient, saveAppointment } from '../../shared/agenda/agendaService'
import type { Client, ClientInput, CreatedAppointment } from '../../shared/agenda/types'
import { BookingForm } from '../../shared/components/BookingForm'
import { Feedback } from '../../shared/components/Forms'
import { validateClientInput } from '../../shared/validation'
import { ClientFields } from './ClientFields'

export function NewAppointmentDialog({
  preferredClient,
  onClose,
  onCreated,
  allowInternal = false,
}: {
  preferredClient?: Client
  onClose: () => void
  onCreated: (result: CreatedAppointment) => void
  allowInternal?: boolean
}) {
  const clients = useApi<ClientDto[]>('/clientes', true)
  const [mode, setMode] = useState<'existing' | 'new'>('existing')
  const [clientId, setClientId] = useState(preferredClient?.id ?? '')
  const [search, setSearch] = useState('')
  const [createdClient, setCreatedClient] = useState<Client | null>(null)
  const [busy, setBusy] = useState(false)
  const [internal, setInternal] = useState(false)
  const [value, setValue] = useState<ClientInput>({
    documentTypeId: 1,
    documentNumber: '',
    firstName: '',
    paternalLastName: '',
    maternalLastName: '',
    phone: '',
    email: '',
  })
  const [clientErrors, setClientErrors] = useState<Partial<Record<keyof ClientInput, string>>>({})
  const records = new Map((clients.data ?? []).map(mapClient).map((client) => [client.id, client]))
  if (preferredClient) records.set(preferredClient.id, preferredClient)
  const matches = [...records.values()].filter((item) =>
    `${item.name} ${item.documentNumber} ${item.phone}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  )

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-5 py-8 sm:px-8" aria-busy={busy}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="mb-2 inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-stone transition hover:text-graphite disabled:opacity-50"
          >
            <span aria-hidden="true">←</span>
            <span>Volver a la agenda</span>
          </button>
          <h1 className="font-display text-3xl">Nueva cita</h1>
          <p className="mt-1 text-sm text-stone">
            Selecciona o registra a la cliente y define los servicios y horario.
          </p>
        </div>
        <button type="button" disabled={busy} className="api-secondary" onClick={onClose}>
          Cancelar
        </button>
      </div>

      <section className="api-panel">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl">1. Cliente</h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              className={mode === 'existing' ? 'api-primary' : 'api-secondary'}
              onClick={() => setMode('existing')}
            >
              Cliente existente
            </button>
            <button
              type="button"
              disabled={busy}
              className={mode === 'new' ? 'api-primary' : 'api-secondary'}
              onClick={() => setMode('new')}
            >
              Crear ficha
            </button>
          </div>
        </div>
        <fieldset disabled={busy} className="space-y-5">
          {mode === 'existing' ? (
            <div className="grid gap-5 md:grid-cols-2">
              <label className="block text-sm font-semibold">
                Buscar por nombre, DNI o teléfono
                <input
                  className="api-input mt-2"
                  placeholder="Ej. María, 7234…"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
              <label className="block text-sm font-semibold">
                Cliente
                <select
                  className="api-input mt-2"
                  value={clientId}
                  onChange={(event) => setClientId(event.target.value)}
                >
                  <option value="">Seleccionar cliente</option>
                  {matches.map((client) => (
                    <option value={client.id} key={client.id}>
                      {client.name}{' '}
                      {client.documentNumber &&
                        `· ${client.documentTypeCode || 'DOC'} ${client.documentNumber}`}
                    </option>
                  ))}
                </select>
              </label>
              {(clients.loading || clients.error) && (
                <div className="md:col-span-2">
                  <Feedback
                    loading={clients.loading}
                    error={clients.error}
                    onRetry={clients.reload}
                  />
                </div>
              )}
            </div>
          ) : createdClient ? (
            <p className="rounded-card bg-sand p-4 text-sm">
              La ficha de {createdClient.name} está creada. Se utilizará al confirmar o reintentar
              esta reserva.
            </p>
          ) : (
            <ClientFields
              idPrefix="new-booking-client"
              value={value}
              errors={clientErrors}
              onChange={(field, next) => {
                setValue({ ...value, [field]: next })
                setClientErrors((current) => ({ ...current, [field]: undefined }))
              }}
            />
          )}
        </fieldset>
      </section>

      <section className="api-panel">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl">2. Servicios y horario</h2>
          {allowInternal && (
            <label className="flex items-center gap-2.5 text-sm font-semibold">
              <input
                type="checkbox"
                checked={internal}
                disabled={busy}
                onChange={(event) => setInternal(event.target.checked)}
              />
              Utilizar el catálogo interno y definir el horario
            </label>
          )}
        </div>
        <BookingForm
          key={String(internal)}
          internal={internal}
          onSave={async (input) => {
            setBusy(true)
            try {
              let selectedClient = clientId
              if (mode === 'new') {
                if (!createdClient) {
                  const validationErrors = validateClientInput(value)
                  if (Object.keys(validationErrors).length > 0) {
                    setClientErrors(validationErrors)
                    throw new Error('Revisa los datos de la nueva ficha de cliente.')
                  }
                }
                const client = createdClient ?? (await createClient(value)).client
                setCreatedClient(client)
                selectedClient = client.id
              }
              if (!selectedClient) throw new Error('Selecciona una ficha de cliente para reservar.')
              onCreated(await saveAppointment({ ...input, clientId: selectedClient }))
            } finally {
              setBusy(false)
            }
          }}
        />
      </section>
    </main>
  )
}
