import type { ClientInput } from './agenda/types'

export const PHONE_REGEX = /^(?=(?:.*\d){7,})[0-9+\-\s()]{7,30}$/
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isValidPhone(value: string): boolean {
  return PHONE_REGEX.test(value.trim())
}

export function isValidEmail(value: string): boolean {
  return EMAIL_REGEX.test(value.trim())
}

export function validatePasswordStrength(password: string): string | null {
  if (
    password.length < 10 ||
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/\d/.test(password)
  ) {
    return 'La contraseña debe tener al menos 10 caracteres, una mayúscula, una minúscula y un número.'
  }
  return null
}

export function validateClientInput(
  value: ClientInput,
  isDni = (value.documentTypeId ?? 1) === 1,
): Partial<Record<keyof ClientInput, string>> {
  const errors: Partial<Record<keyof ClientInput, string>> = {}
  const doc = (value.documentNumber ?? '').trim()
  if (!doc) {
    errors.documentNumber = 'Ingresa el número de documento.'
  } else if (isDni && !/^[0-9]{8}$/.test(doc)) {
    errors.documentNumber = 'El DNI debe tener exactamente 8 dígitos.'
  } else if (!isDni && (doc.length < 6 || doc.length > 20 || !/^[A-Za-z0-9-]+$/.test(doc))) {
    errors.documentNumber = 'El documento debe tener entre 6 y 20 caracteres alfanuméricos.'
  }

  if (!value.firstName.trim()) {
    errors.firstName = 'Ingresa el nombre.'
  }
  if (!value.paternalLastName.trim()) {
    errors.paternalLastName = 'Ingresa el apellido paterno.'
  }
  if (value.phone.trim() && !isValidPhone(value.phone)) {
    errors.phone = 'Ingresa un teléfono válido (al menos 7 dígitos).'
  }
  if (value.email.trim() && !isValidEmail(value.email)) {
    errors.email = 'Ingresa un correo electrónico válido.'
  }
  return errors
}
