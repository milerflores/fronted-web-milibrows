import { useApi } from '../../shared/api/useApi'
import type { DocumentTypeDto } from '../../shared/api/types'
import type { Client, ClientInput } from '../../shared/agenda/types'

interface Props {
  value: ClientInput
  onChange: (field: keyof ClientInput, value: string | number) => void
  errors?: Partial<Record<keyof ClientInput, string>>
  onUseExisting?: (client: Client) => void
  excludeClientId?: string
  idPrefix: string
}

export function ClientFields({ value, onChange, errors = {}, idPrefix }: Props) {
  const docTypes = useApi<DocumentTypeDto[]>('/tipos-documento')
  const types = docTypes.data ?? []
  const defaultType = types.find((t) => t.codigo === 'DNI') ?? types[0]
  const currentTypeId = value.documentTypeId ?? defaultType?.id ?? 1
  const currentType = types.find((t) => t.id === currentTypeId) ?? defaultType
  const isDni = !currentType || currentType.codigo === 'DNI'

  const fields: {
    key: 'firstName' | 'paternalLastName' | 'maternalLastName' | 'phone' | 'email'
    label: string
    type: string
    max: number
    required?: boolean
  }[] = [
    { key: 'firstName', label: 'Nombre', type: 'text', max: 100, required: true },
    { key: 'paternalLastName', label: 'Apellido paterno', type: 'text', max: 100, required: true },
    { key: 'maternalLastName', label: 'Apellido materno (opcional)', type: 'text', max: 100 },
    { key: 'phone', label: 'Teléfono (opcional)', type: 'tel', max: 30 },
    { key: 'email', label: 'Correo de contacto (opcional)', type: 'email', max: 255 },
  ]
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="form-label" htmlFor={`${idPrefix}-documentTypeId`}>
            Tipo de documento
          </label>
          <select
            id={`${idPrefix}-documentTypeId`}
            className="api-input mt-2"
            value={String(currentTypeId)}
            onChange={(event) => onChange('documentTypeId', Number(event.target.value))}
          >
            {types.length > 0 ? (
              types.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.codigo} — {t.nombre}
                </option>
              ))
            ) : (
              <option value="1">DNI</option>
            )}
          </select>
        </div>
        <div>
          <label className="form-label" htmlFor={`${idPrefix}-documentNumber`}>
            Número de documento
          </label>
          <input
            id={`${idPrefix}-documentNumber`}
            className="api-input mt-2"
            type="text"
            maxLength={isDni ? 8 : 20}
            minLength={isDni ? 8 : 6}
            required
            pattern={isDni ? '[0-9]{8}' : undefined}
            inputMode={isDni ? 'numeric' : 'text'}
            value={value.documentNumber ?? ''}
            aria-invalid={!!errors.documentNumber}
            onChange={(event) => onChange('documentNumber', event.target.value)}
          />
          {errors.documentNumber && (
            <p role="alert" className="mt-1 text-sm text-caramel-dark">
              {errors.documentNumber}
            </p>
          )}
        </div>
      </div>
      {fields.map((field) => (
        <div key={field.key}>
          <label className="form-label" htmlFor={`${idPrefix}-${field.key}`}>
            {field.label}
          </label>
          <input
            id={`${idPrefix}-${field.key}`}
            className="api-input mt-2"
            type={field.type}
            maxLength={field.max}
            required={field.required}
            value={value[field.key] ?? ''}
            aria-invalid={!!errors[field.key]}
            onChange={(event) => onChange(field.key, event.target.value)}
          />
          {errors[field.key] && (
            <p role="alert" className="mt-1 text-sm text-caramel-dark">
              {errors[field.key]}
            </p>
          )}
        </div>
      ))}
    </div>
  )
}
