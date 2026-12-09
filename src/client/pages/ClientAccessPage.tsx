import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { request } from "../../shared/api/http";
import { useApi } from "../../shared/api/useApi";
import type { DocumentTypeDto } from "../../shared/api/types";
import { signIn } from "../../shared/agenda/authService";
import type { Session } from "../../shared/agenda/authService";
import { Feedback, Field } from "../../shared/components/Forms";
import { SignInForm } from "../../shared/components/SignInForm";
import {
  isValidPhone,
  validatePasswordStrength,
} from "../../shared/validation";
import logo from "../../assets/images/logo/logo.png";

export function ClientAccessPage({
  mode,
  onSignedIn,
}: {
  mode: "login" | "registro";
  onSignedIn: (session: Session) => void;
}) {
  const docTypes = useApi<DocumentTypeDto[]>(
    mode === "registro" ? "/tipos-documento" : null,
  );
  const [firstName, setFirstName] = useState("");
  const [paternalLastName, setPaternalLastName] = useState("");
  const [maternalLastName, setMaternalLastName] = useState("");
  const [selectedDocTypeId, setSelectedDocTypeId] = useState<string>("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [created, setCreated] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const types = docTypes.data ?? [];
  const defaultType = types.find((t) => t.codigo === "DNI") ?? types[0];
  const currentTypeId =
    selectedDocTypeId || (defaultType ? String(defaultType.id) : "");
  const currentType =
    types.find((t) => String(t.id) === currentTypeId) ?? defaultType;
  const isDni = !currentType || currentType.codigo === "DNI";

  async function register(event: FormEvent) {
    event.preventDefault();
    if (savingRef.current) return;
    if (!firstName.trim() || !paternalLastName.trim()) {
      setError("Ingresa tu nombre y apellido paterno.");
      return;
    }
    if (!documentNumber.trim()) {
      setError("Ingresa tu número de documento.");
      return;
    }
    if (phone.trim() && !isValidPhone(phone)) {
      setError("Ingresa un teléfono válido (al menos 7 dígitos).");
      return;
    }
    const passwordError = validatePasswordStrength(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (password !== confirmation) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      if (!created) {
        await request("/acceso/registro", "POST", {
          id_tipo_documento: Number(currentTypeId || 1),
          numero_documento: documentNumber.trim(),
          nombre: firstName.trim(),
          apellido_paterno: paternalLastName.trim(),
          apellido_materno: maternalLastName.trim() || null,
          telefono: phone.trim() || null,
          correo: email.trim(),
          contrasena: password,
          contrasena_confirmacion: confirmation,
        });
        setCreated(true);
      }
      onSignedIn(await signIn(email, password, "client"));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "No se pudo registrar tu cuenta.",
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  return (
    <main id="contenido" className="client-container py-10 sm:py-14">
      <section
        className={`api-panel mx-auto w-full ${mode === "login" ? "max-w-[460px]" : "max-w-xl"}`}
      >
        <a
          href="#inicio"
          aria-label="MiliBrows Studio, volver al inicio"
          className="mb-6 block text-center"
        >
          <img
            src={logo}
            alt="MiliBrows Studio"
            className="mx-auto w-[170px]"
          />
        </a>
        <h1 className="mb-8 text-center font-display text-2xl sm:text-3xl">
          {mode === "login"
            ? "Nos alegra que estés de vuelta"
            : "Crea tu cuenta"}
        </h1>
        {mode === "login" ? (
          <SignInForm area="client" onSignedIn={onSignedIn} />
        ) : (
          <form onSubmit={register} className="space-y-5" aria-busy={saving}>
            <fieldset disabled={saving || created} className="space-y-5">
              <Field
                label="Nombre"
                autoComplete="given-name"
                maxLength={100}
                required
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
              />
              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Apellido paterno"
                  autoComplete="family-name"
                  maxLength={100}
                  required
                  value={paternalLastName}
                  onChange={(event) => setPaternalLastName(event.target.value)}
                />
                <Field
                  label="Apellido materno (opcional)"
                  maxLength={100}
                  value={maternalLastName}
                  onChange={(event) => setMaternalLastName(event.target.value)}
                />
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <label className="block text-sm font-semibold">
                  Tipo de documento
                  <select
                    className="api-input mt-2"
                    value={currentTypeId}
                    onChange={(event) =>
                      setSelectedDocTypeId(event.target.value)
                    }
                    required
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
                </label>
                <Field
                  label="Número de documento"
                  inputMode={isDni ? "numeric" : "text"}
                  pattern={isDni ? "[0-9]{8}" : undefined}
                  minLength={isDni ? 8 : 6}
                  maxLength={isDni ? 8 : 20}
                  required
                  value={documentNumber}
                  onChange={(event) => setDocumentNumber(event.target.value)}
                />
              </div>

              <Field
                label="Teléfono (opcional)"
                type="tel"
                autoComplete="tel"
                maxLength={30}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
              />
              <Field
                label="Correo de acceso"
                type="email"
                autoComplete="username"
                maxLength={255}
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <Field
                label="Contraseña"
                type="password"
                autoComplete="new-password"
                minLength={10}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <ul
                aria-label="Requisitos de contraseña"
                className="grid grid-cols-2 gap-2 rounded-xl bg-sand/70 p-3.5 text-xs"
              >
                {[
                  ["Mínimo 10 caracteres", password.length >= 10],
                  ["Una mayúscula (A–Z)", /[A-Z]/.test(password)],
                  ["Una minúscula (a–z)", /[a-z]/.test(password)],
                  ["Un número (0–9)", /\d/.test(password)],
                ].map(([label, ok]) => (
                  <li
                    key={label as string}
                    className={`flex items-center gap-1.5 font-medium transition-colors ${
                      ok ? "text-status-active-text" : "text-stone"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`inline-grid size-4 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                        ok
                          ? "bg-status-active-bg text-status-active-dot"
                          : "border border-line bg-white text-stone/60"
                      }`}
                    >
                      {ok ? "✓" : "·"}
                    </span>
                    <span>{label}</span>
                  </li>
                ))}
              </ul>
              <Field
                label="Confirmar contraseña"
                type="password"
                autoComplete="new-password"
                required
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
              />
              {confirmation.length > 0 && (
                <p
                  className={`text-xs font-semibold ${
                    password === confirmation
                      ? "text-status-active-text"
                      : "text-caramel-dark"
                  }`}
                >
                  {password === confirmation
                    ? "✓ Las contraseñas coinciden."
                    : "Las contraseñas todavía no coinciden."}
                </p>
              )}
            </fieldset>
            <Feedback
              error={error}
              notice={
                created
                  ? "Tu cuenta está creada. Puedes reintentar el ingreso o iniciar sesión con tus credenciales."
                  : ""
              }
            />
            <button disabled={saving} className="api-primary w-full">
              {saving
                ? "Ingresando…"
                : created
                  ? "Entrar a mi cuenta"
                  : "Crear cuenta"}
            </button>
          </form>
        )}
        <p className="mt-7 text-center text-sm text-stone">
          {mode === "login" ? "¿Aún no tienes cuenta? " : "¿Ya tienes cuenta? "}
          <a
            className="font-semibold text-graphite underline underline-offset-4"
            href={mode === "login" ? "#registro" : "#login"}
          >
            {mode === "login" ? "Regístrate" : "Inicia sesión"}
          </a>
        </p>
        <p className="mt-4 text-center text-sm">
          <a
            href="#inicio"
            className="font-medium text-stone transition hover:text-graphite"
          >
            ← Volver al inicio
          </a>
        </p>
      </section>
    </main>
  );
}
