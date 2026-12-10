import { useRef, useState } from "react";
import { request } from "../../shared/api/http";
import { restoreSession } from "../../shared/agenda/authService";

/** Aviso para clientes que aún no abren el enlace de verificación enviado al registrarse. */
export function EmailVerificationBanner({ email }: { email: string }) {
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const sendingRef = useRef(false);

  async function resend() {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setError("");
    setNotice("");
    try {
      const result = await request<{ mensaje: string }>(
        "/acceso/reenviar-verificacion",
        "POST",
      );
      setNotice(result.mensaje);
      // Si ya estaba verificado (por ejemplo, desde otra pestaña), se actualiza la sesión.
      void restoreSession(true);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "No se pudo reenviar el enlace. Intenta nuevamente.",
      );
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  return (
    <section
      role="status"
      aria-live="polite"
      className="border-b border-gold/40 bg-champagne/60"
    >
      <div className="client-container flex flex-wrap items-center justify-between gap-3 py-3 text-sm text-graphite">
        <p className="min-w-0 flex-1">
          <strong className="font-semibold">Verifica tu correo para poder reservar.</strong>{" "}
          Te enviamos un enlace a <span className="break-all font-semibold">{email}</span>.
          Revisa tu bandeja de entrada y la carpeta de spam.
          {notice && <span className="mt-1 block text-stone">{notice}</span>}
          {error && <span className="mt-1 block text-[#881337]">{error}</span>}
        </p>
        <button
          type="button"
          className="api-secondary shrink-0"
          disabled={sending}
          onClick={() => void resend()}
        >
          {sending ? "Enviando…" : "Reenviar correo"}
        </button>
      </div>
    </section>
  );
}
