import { useEffect, useRef, useState } from "react";
import { useApi } from "../shared/api/useApi";
import type {
  PublicStudioInfoDto,
  PublicStylistDto,
  ServiceCatalogDto,
} from "../shared/api/types";
import { formatStudioScheduleSummary } from "../shared/agenda/dates";
import {
  mapPublicStylist,
  mapService,
  mapServiceCategory,
} from "../shared/agenda/agendaService";
import { signOut } from "../shared/agenda/authService";
import type { Session } from "../shared/agenda/authService";
import { useAuth } from "../shared/agenda/useAuth";
import { appUrl } from "../shared/appUrls";
import { Feedback } from "../shared/components/Forms";
import { PasswordRecovery } from "../shared/components/PasswordRecovery";
import { HomePage } from "./pages/HomePage";
import { BookingPage } from "./pages/BookingPage";
import { ServiceDetailPage } from "./pages/ServiceDetailPage";
import { ClientAccessPage } from "./pages/ClientAccessPage";
import { EmailVerificationBanner } from "./components/EmailVerificationBanner";
import { MyAppointmentsPage } from "./pages/MyAppointmentsPage";
import { MyHomePage, MyProfilePage } from "./pages/MyProfilePage";
import logo from "../assets/images/logo/logo.png";

const HOME_PAGES = ["inicio", "servicios", "club", "estilistas"];

function pageOf(route: string) {
  return route.split("/")[0].split("?")[0];
}

function readRoute() {
  if (window.location.pathname.includes("restablecer-contrasena"))
    return "recuperar";
  return window.location.hash.slice(1) || "inicio";
}

function ClientUserMenu({
  session,
  isClient,
  activePage,
  loggingOut,
  onLogout,
}: {
  session: Session;
  isClient: boolean;
  activePage: string;
  loggingOut: boolean;
  onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const firstName = session.name.trim().split(/\s+/)[0] || session.name;
  const initial = firstName.charAt(0).toUpperCase();

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-[38px] cursor-pointer items-center gap-2.5 rounded-full border border-line bg-white/90 py-1 pl-1.5 pr-3 text-sm font-semibold text-graphite transition hover:border-gold/70 hover:bg-white focus-visible:outline-2 focus-visible:outline-gold"
      >
        <span
          aria-hidden="true"
          className="grid size-7 shrink-0 place-items-center rounded-full bg-champagne text-xs font-bold text-graphite"
        >
          {initial}
        </span>
        <span className="whitespace-nowrap">{firstName}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className={`size-3.5 text-stone transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-2 w-64 rounded-2xl border border-line bg-white p-2 text-graphite shadow-[0_16px_40px_rgb(26_26_26/12%)]"
        >
          <div className="border-b border-line px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-graphite">
              {session.name}
            </p>
            <p className="mt-0.5 truncate text-xs text-stone">
              {session.accessEmail}
            </p>
          </div>
          <div className="space-y-1.5 pt-1.5">
            {isClient && (
              <a
                href="#mi-perfil"
                role="menuitem"
                aria-current={activePage === "mi-perfil" ? "page" : undefined}
                onClick={() => setOpen(false)}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold text-graphite no-underline transition hover:bg-sand focus-visible:outline-2 focus-visible:outline-gold"
              >
                <span>Mi perfil</span>
              </a>
            )}
            <button
              type="button"
              role="menuitem"
              disabled={loggingOut}
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              className="flex w-full cursor-pointer items-center justify-between rounded-xl bg-champagne px-3 py-2 text-left text-sm font-semibold text-black transition hover:bg-[#EAD58E] focus-visible:outline-2 focus-visible:outline-gold disabled:cursor-wait disabled:opacity-55"
            >
              <span>{loggingOut ? "Cerrando sesión…" : "Cerrar sesión"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function App() {
  const { session, loading, error: authError } = useAuth();
  const catalog = useApi<ServiceCatalogDto>("/servicios", false, true);
  const team = useApi<PublicStylistDto[]>("/estilistas");
  const studioInfo = useApi<PublicStudioInfoDto>("/estudio");
  const scheduleSummary =
    formatStudioScheduleSummary(studioInfo.data?.horarios) ||
    "Lunes a sábado · 9:00 a. m. – 8:00 p. m.";
  const [route, setRoute] = useState(readRoute);
  const [menuOpen, setMenuOpen] = useState(false);
  const [bookingService, setBookingService] = useState(
    () => readRoute().split("/")[1],
  );
  const [bookingKey, setBookingKey] = useState(0);
  const [returnTo, setReturnTo] = useState("mi-inicio");
  const [logoutError, setLogoutError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const services = catalog.data?.datos.map(mapService) ?? null;
  const categories = catalog.data?.categorias?.map(mapServiceCategory) ?? [];
  function bookService(id: string) {
    setBookingService(id);
    setBookingKey((key) => key + 1);
    window.location.hash = `reservar/${id}`;
  }
  const page = pageOf(route);
  const home = HOME_PAGES.includes(page);
  // El detalle de servicio comparte el encabezado oscuro de la portada.
  const overlayHeader = home || page === "servicio";
  const client = session?.role === "cliente";
  const standaloneAuth = !session && ["login", "registro", "recuperar"].includes(page);
  const portalLayout = client && !standaloneAuth;

  useEffect(() => {
    let current = readRoute();
    const update = () => {
      const next = readRoute();
      // Dentro de la portada se desliza; al cambiar de página se salta y el contenido aparece.
      const withinHome =
        HOME_PAGES.includes(pageOf(current)) && HOME_PAGES.includes(pageOf(next));
      current = next;
      setRoute(next);
      setMenuOpen(false);
      if (next.startsWith("reservar/")) setBookingService(next.split("/")[1]);
      const behavior: ScrollBehavior = withinHome ? "smooth" : "instant";
      requestAnimationFrame(() => {
        if (["servicios", "club", "estilistas"].includes(pageOf(next)))
          document.getElementById(pageOf(next))?.scrollIntoView({ behavior });
        else (scrollRef.current ?? window).scrollTo({ top: 0, behavior });
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (!withinHome && !reduceMotion)
          contentRef.current?.animate(
            [
              { opacity: 0, transform: "translateY(8px)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 260, easing: "ease-out" },
          );
      });
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError("");
    try {
      await signOut();
      setBookingKey((key) => key + 1);
      window.location.hash = "inicio";
    } catch (cause) {
      setLogoutError(
        cause instanceof Error ? cause.message : "No se pudo cerrar sesión.",
      );
    } finally {
      setLoggingOut(false);
    }
  }

  function requireAuth() {
    setReturnTo("reservar");
    window.location.hash = "login";
  }
  const clientNav = [
    { href: "#mi-inicio", id: "mi-inicio", label: "Mi inicio" },
    { href: "#mis-citas", id: "mis-citas", label: "Mis citas" },
    { href: "#reservar", id: "reservar", label: "Reservar cita" },
    { href: "#servicios", id: "servicios", label: "Servicios" },
  ];
  const guestNav = [
    { href: "#servicios", id: "servicios", label: "Servicios" },
    { href: "#reservar", id: "reservar", label: "Reservar cita" },
  ];
  const navPillClass = (active: boolean) =>
    `inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-full px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap no-underline transition focus-visible:outline-2 focus-visible:outline-gold ${
      active
        ? "bg-champagne text-black"
        : "text-graphite/80 hover:bg-white/75 hover:text-black"
    }`;

  const bodyContent = (
    <>
      <div
        ref={contentRef}
        className={`flex flex-1 flex-col ${standaloneAuth ? "justify-center" : ""}`}
      >
        <div
          className={
            !portalLayout && overlayHeader
              ? "absolute top-28 z-10 w-full px-5"
              : "client-container"
          }
        >
          <Feedback error={logoutError || (!home ? authError : "")} />
        </div>
        {home && (
          <HomePage
            key={portalLayout ? "portal" : "public"}
            services={services}
            categories={categories}
            stylists={team.data?.map(mapPublicStylist) ?? null}
            studioInfo={studioInfo.data}
            loading={catalog.loading}
            error={catalog.error}
            teamLoading={team.loading}
            teamError={team.error}
            onRetry={catalog.reload}
            onRetryTeam={team.reload}
            onBookService={bookService}
          />
        )}
        {page === "servicio" && (
          <ServiceDetailPage
            key={route.split("/")[1] ?? ""}
            serviceId={route.split("/")[1] ?? ""}
            services={services}
            categories={categories}
            loading={catalog.loading}
            error={catalog.error}
            onRetry={catalog.reload}
            onBookService={bookService}
            overlayHeader={!portalLayout}
            pointRate={
              studioInfo.data ? Number(studioInfo.data.monto_por_punto) : null
            }
          />
        )}
        <div hidden={page !== "reservar"}>
          <BookingPage
            key={`${bookingKey}/${bookingService ?? ""}`}
            initialServiceId={bookingService}
            onRequireAuth={requireAuth}
          />
        </div>
        {page === "recuperar" && (
          <main className="client-container py-12 sm:py-16">
            <PasswordRecovery />
          </main>
        )}
        {(page === "login" || page === "registro") && !loading && !session && (
          <ClientAccessPage
            key={page}
            mode={page}
            onSignedIn={() => {
              window.location.hash = returnTo;
            }}
          />
        )}
        {(page === "login" ||
          page === "registro" ||
          page === "mi-inicio" ||
          page === "mis-citas" ||
          page === "mi-perfil") &&
          loading && (
            <div className="client-container py-16">
              <Feedback loading />
            </div>
          )}
        {(page === "mi-inicio" || page === "mis-citas" || page === "mi-perfil") &&
          !loading &&
          !session && (
            <main className="client-container py-16">
              <section className="api-panel mx-auto max-w-xl">
                <h1 className="font-display text-3xl">Ingresa a tu cuenta</h1>
                <p className="my-5 text-stone">
                  Consulta tus reservas, tu historial y tus beneficios.
                </p>
                <a
                  href="#login"
                  className="api-primary"
                  onClick={() => setReturnTo(route)}
                >
                  Iniciar sesión
                </a>
              </section>
            </main>
          )}
        {session && !client && !home && (
          <main className="client-container py-16">
            <section className="api-panel mx-auto max-w-xl">
              <h1 className="font-display text-3xl">
                Tu cuenta pertenece al personal
              </h1>
              <p className="mt-4 text-stone">
                Gestiona la agenda y las operaciones desde el panel interno.
              </p>
              <a href={appUrl("admin", "#agenda")} className="api-primary mt-6">
                Ir al panel
              </a>
            </section>
          </main>
        )}
        {(page === "login" || page === "registro") && client && (
          <main className="client-container py-16">
            <section className="api-panel mx-auto max-w-xl">
              <h1 className="font-display text-3xl">Ya iniciaste sesión</h1>
              <p className="mt-4 text-stone">
                Puedes consultar tus citas o revisar tus beneficios acumulados.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a href="#mi-inicio" className="api-primary">
                  Ir a mi inicio
                </a>
                <a href="#mi-perfil" className="api-secondary">
                  Ver mi perfil
                </a>
              </div>
            </section>
          </main>
        )}
        {page === "mi-inicio" && client && <MyHomePage key={session.id} />}
        {page === "mis-citas" && client && (
          <MyAppointmentsPage
            key={`${session.id}/${route.split("/")[1] ?? ""}`}
            initialAppointmentId={route.split("/")[1]}
          />
        )}
        {page === "mi-perfil" && client && <MyProfilePage key={session.id} />}
        {![
          "inicio",
          "servicios",
          "club",
          "estilistas",
          "reservar",
          "servicio",
          "login",
          "registro",
          "recuperar",
          "mi-inicio",
          "mis-citas",
          "mi-perfil",
        ].includes(page) && (
          <main className="client-container py-20">
            <section className="api-panel mx-auto max-w-xl">
              <h1 className="font-display text-3xl sm:text-4xl">
                Página no encontrada
              </h1>
              <p className="mt-4 text-stone">
                La ruta que buscas no existe o cambió de dirección.
              </p>
              <a href="#inicio" className="api-primary mt-6">
                Volver al inicio
              </a>
            </section>
          </main>
        )}
      </div>
      {!standaloneAuth && (
        <footer className="bg-black text-white">
          <div className="client-container grid items-start gap-8 py-14 sm:grid-cols-3">
            <div>
              <p className="font-display text-2xl sm:text-3xl">
                MiliBrows Studio
              </p>
              <p className="mt-3 text-sm leading-relaxed text-white/75">
                Un espacio para disfrutar cada atención.
              </p>
            </div>
            <nav
              aria-label="Pie de página"
              className="flex flex-col items-start gap-3 text-sm"
            >
              {guestNav.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="text-white/85 transition hover:text-champagne"
                >
                  {item.label}
                </a>
              ))}
              <a
                href={appUrl("admin", "#login")}
                className="text-white/85 transition hover:text-champagne"
              >
                Acceso del personal
              </a>
            </nav>
            <div className="space-y-2 text-sm leading-relaxed text-white/75">
              <p className="font-semibold text-white">Visítanos</p>
              <p>Jirón Alberto Montellanos 289, Lima 15018</p>
              <p>{scheduleSummary}</p>
            </div>
          </div>
        </footer>
      )}
    </>
  );

  if (portalLayout && session) {
    return (
      <div className="client-shell flex h-dvh flex-col overflow-hidden bg-ivory font-sans text-graphite">
        <header className="relative z-30 shrink-0 border-b border-line bg-sand shadow-[0_2px_12px_rgb(26_26_26/4%)]">
          <div className="client-container flex items-center justify-between gap-5 py-3.5">
            <a
              href="#mi-inicio"
              aria-label="MiliBrows Studio, inicio"
              className="inline-flex shrink-0 items-center"
            >
              <img
                src={logo}
                alt="MiliBrows Studio"
                className="w-[135px] sm:w-[145px]"
              />
            </a>
            <nav
              aria-label="Navegación principal"
              className="hidden min-w-0 flex-1 items-center justify-center gap-1.5 lg:flex"
            >
              {clientNav.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={page === item.id ? "page" : undefined}
                  className={navPillClass(page === item.id)}
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="flex shrink-0 items-center gap-2.5">
              <ClientUserMenu
                session={session}
                isClient
                activePage={page}
                loggingOut={loggingOut}
                onLogout={() => {
                  void logout();
                }}
              />
              <button
                className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-full border border-line bg-white/90 px-4 py-1.5 text-sm font-semibold text-graphite transition hover:border-gold/70 hover:bg-white lg:hidden"
                type="button"
                aria-controls="mobile-menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen(!menuOpen)}
              >
                {menuOpen ? "Cerrar" : "Menú"}
              </button>
            </div>
          </div>
          {menuOpen && (
            <nav
              id="mobile-menu"
              aria-label="Navegación móvil"
              className="flex flex-col gap-2 border-t border-line bg-sand px-5 py-4 text-sm text-graphite shadow-card lg:hidden"
            >
              {clientNav.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={page === item.id ? "page" : undefined}
                  className={`rounded-xl px-3.5 py-2.5 font-semibold no-underline transition ${
                    page === item.id
                      ? "bg-champagne text-black"
                      : "text-graphite hover:bg-white/75"
                  }`}
                >
                  {item.label}
                </a>
              ))}
              <a
                href="#mi-perfil"
                aria-current={page === "mi-perfil" ? "page" : undefined}
                className={`rounded-xl px-3.5 py-2.5 font-semibold no-underline transition ${
                  page === "mi-perfil"
                    ? "bg-champagne text-black"
                    : "text-graphite hover:bg-white/75"
                }`}
              >
                Mi perfil
              </a>
            </nav>
          )}
        </header>
        <div
          ref={scrollRef}
          id="client-scroll"
          className="min-h-0 flex-1 overflow-y-auto"
        >
          <div className="flex min-h-full flex-col">
            {!session.emailVerified && (
              <EmailVerificationBanner email={session.accessEmail} />
            )}
            {bodyContent}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`client-shell flex min-h-screen flex-col bg-ivory font-sans text-graphite ${overlayHeader ? "client-shell--home" : ""}`}
    >
      {!standaloneAuth && (
        <header
          className={`client-header ${overlayHeader ? "client-header--home absolute inset-x-0 top-0 z-20" : "relative z-20 border-b border-line bg-ivory"}`}
        >
          <div className="client-container flex min-h-[88px] items-center justify-between gap-5 py-4">
            <a
              href="#inicio"
              aria-label="MiliBrows Studio, inicio"
              className="inline-flex shrink-0 items-center"
            >
              <img
                src={logo}
                alt="MiliBrows Studio"
                className="w-[150px] sm:w-[175px]"
              />
            </a>
            <nav
              aria-label="Navegación principal"
              className="hidden items-center gap-6 lg:flex"
            >
              {guestNav.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={page === item.id ? "page" : undefined}
                  className="client-nav-link"
                >
                  {item.label}
                </a>
              ))}
              <a
                href="#club"
                aria-current={page === "club" ? "page" : undefined}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-bold tracking-wide no-underline transition focus-visible:outline-2 focus-visible:outline-gold ${
                  overlayHeader
                    ? "border-champagne/80 bg-champagne/20 text-champagne shadow-[0_6px_20px_rgb(243_229_181/18%)] hover:bg-champagne hover:text-black"
                    : "border-gold/60 bg-champagne/45 text-graphite hover:bg-champagne hover:text-black"
                }`}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-4 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M6 3h12l4 6-10 12L2 9l4-6z" />
                  <path d="M2 9h20" />
                  <path d="M12 21L8.5 9 12 3l3.5 6L12 21z" />
                </svg>
                <span>Club</span>
              </a>
              {session && (
                <a href={appUrl("admin", "#agenda")} className="client-nav-link">
                  Panel del personal
                </a>
              )}
              {session ? (
                <button
                  type="button"
                  disabled={loggingOut}
                  className="client-header-action"
                  onClick={() => {
                    void logout();
                  }}
                >
                  {loggingOut ? "Cerrando sesión…" : "Cerrar sesión"}
                </button>
              ) : (
                <>
                  <a
                    href="#registro"
                    aria-current={page === "registro" ? "page" : undefined}
                    className="client-nav-link"
                    onClick={() => setReturnTo("mi-inicio")}
                  >
                    Registrarse
                  </a>
                  <a
                    href="#login"
                    className="inline-flex min-h-[42px] items-center justify-center rounded-full bg-gold px-5 py-2 text-sm font-bold text-graphite no-underline shadow-[0_8px_24px_rgb(26_26_26/22%)] transition hover:-translate-y-0.5 hover:bg-champagne focus-visible:outline-2 focus-visible:outline-gold"
                    onClick={() => setReturnTo("mi-inicio")}
                  >
                    Iniciar sesión
                  </a>
                </>
              )}
            </nav>
            <button
              className="client-header-action rounded-full border border-current/30 px-4 py-2 lg:hidden"
              type="button"
              aria-controls="mobile-menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(!menuOpen)}
            >
              {menuOpen ? "Cerrar" : "Menú"}
            </button>
          </div>
          {menuOpen && (
            <nav
              id="mobile-menu"
              aria-label="Navegación móvil"
              className="flex flex-col gap-3 border-t border-line bg-ivory p-6 text-base text-graphite shadow-card lg:hidden"
            >
              {guestNav.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={page === item.id ? "page" : undefined}
                  className="font-semibold"
                >
                  {item.label}
                </a>
              ))}
              <a
                href="#club"
                aria-current={page === "club" ? "page" : undefined}
                className="inline-flex w-fit items-center gap-2 rounded-full bg-champagne/60 px-4 py-1.5 font-bold text-black no-underline"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-4 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M6 3h12l4 6-10 12L2 9l4-6z" />
                  <path d="M2 9h20" />
                  <path d="M12 21L8.5 9 12 3l3.5 6L12 21z" />
                </svg>
                <span>Club</span>
              </a>
              {session && (
                <a href={appUrl("admin", "#agenda")}>Panel del personal</a>
              )}
              {session ? (
                <button
                  type="button"
                  disabled={loggingOut}
                  className="text-left font-semibold"
                  onClick={() => {
                    void logout();
                  }}
                >
                  Cerrar sesión
                </button>
              ) : (
                <div className="mt-2 flex flex-wrap items-center gap-3 pt-2 border-t border-line">
                  <a href="#registro" className="font-semibold text-graphite">
                    Registrarse
                  </a>
                  <a
                    href="#login"
                    className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-gold px-5 py-2 text-sm font-bold text-graphite no-underline transition hover:bg-champagne"
                    onClick={() => setReturnTo("mi-inicio")}
                  >
                    Iniciar sesión
                  </a>
                </div>
              )}
            </nav>
          )}
        </header>
      )}
      {bodyContent}
    </div>
  );
}
export default App;
