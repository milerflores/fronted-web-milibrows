import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { request } from '../api/http'
import { Feedback, Field } from './Forms'

export function ChangePasswordSection({ className = '' }: { className?: string }) {
  const [open, setOpen] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const saving = useRef(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving.current) return
    if (newPassword.length < 10 || !/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setError('La nueva contraseña debe tener al menos 10 caracteres, una mayúscula, una minúscula y un número.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('La confirmación de contraseña no coincide.')
      return
    }
    saving.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await request('/acceso/contrasena', 'PUT', {
        contrasena_actual: currentPassword,
        contrasena: newPassword,
        contrasena_confirmacion: confirmPassword,
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setOpen(false)
      setNotice('Tu contraseña se actualizó correctamente. Se cerraron las demás sesiones activas.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo actualizar la contraseña.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  return (
    <section className={`api-panel ${className}`.trim()}>
      <h2 className="font-display text-2xl">Contraseña</h2>
      <p className="mt-4 text-sm text-stone">
        Actualiza tu contraseña periódicamente para mantener protegida tu cuenta. Al cambiarla se
        cerrarán tus otras sesiones activas.
      </p>
      {notice && (
        <div className="mt-4">
          <Feedback notice={notice} />
        </div>
      )}
      {open ? (
        <form onSubmit={submit} className="mt-6 max-w-md space-y-4" aria-busy={busy}>
          <Field
            label="Contraseña actual"
            type="password"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
          <Field
            label="Nueva contraseña"
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
          <p className="text-xs text-stone">
            Mínimo 10 caracteres, incluyendo mayúscula, minúscula y número.
          </p>
          <Field
            label="Confirmar nueva contraseña"
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />
          <Feedback error={error} />
          <div className="flex flex-wrap gap-3">
            <button disabled={busy} className="api-primary">
              {busy ? 'Guardando…' : 'Guardar nueva contraseña'}
            </button>
            <button
              type="button"
              disabled={busy}
              className="api-secondary"
              onClick={() => {
                setOpen(false)
                setCurrentPassword('')
                setNewPassword('')
                setConfirmPassword('')
                setError('')
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          className="api-secondary mt-6"
          onClick={() => {
            setOpen(true)
            setNotice('')
            setError('')
          }}
        >
          Cambiar contraseña
        </button>
      )}
    </section>
  )
}
