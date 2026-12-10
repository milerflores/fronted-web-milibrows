# MiliBrows Studio — Frontend Web (Portal de Clientes y Panel Interno)

Aplicación web desarrollada con **React 19**, **TypeScript**, **Vite 8** y **Tailwind CSS v4**. Tiene dos aplicaciones independientes que usan la API de MiliBrows Studio:

- **Portal de clientes:** catálogo, reservas, citas, perfil y club de puntos.
- **Panel interno:** agenda, clientes, cobros, inventario, servicios, personal, fidelización y configuración del estudio.

> Proyecto académico (IDAT – EFSRT) basado en el negocio MiliBrows Studio.

## Ver la demo

El sistema completo está publicado y se puede usar sin instalar nada:

- **Portal de clientes:** https://reservas.milibrows.workers.dev
- **Panel interno del estudio:** https://panel.milibrows.workers.dev

Las cuentas para entrar a la demo se entregan por separado.

## Proyectos relacionados

| Proyecto | Repositorio | Qué es |
| --- | --- | --- |
| Backend API | [backend-api-milibrows](https://github.com/milerflores/backend-api-milibrows) | API Laravel + MySQL (**necesario** para este proyecto) |
| **Frontend web** (este) | [fronted-web-milibrows](https://github.com/milerflores/fronted-web-milibrows) | Portal de clientes y panel interno |
| App móvil | [app-movil-milibrows](https://github.com/milerflores/app-movil-milibrows) | App de clientes (Expo / React Native) |

## Requisitos

- **Node.js** 20 o superior y **npm** 10 o superior
- El **backend** funcionando en `http://localhost:8000`, con la base de datos migrada, la cuenta de Administración creada y, de preferencia, los datos de prueba cargados. Sigue las instrucciones de su README.

## Instalación

```bash
git clone https://github.com/milerflores/fronted-web-milibrows.git
cd fronted-web-milibrows
npm install
```

No hace falta configurar variables de entorno: por defecto, el frontend envía las peticiones `/api` al backend en `http://localhost:8000`, conservando la sesión y la protección CSRF.

Si tu backend corre en otro puerto, crea un archivo `.env.local` a partir de `.env.example` y cambia `API_PROXY_TARGET`:

```dotenv
API_PROXY_TARGET=http://localhost:8001
```

## Levantar el proyecto

Con el backend ya corriendo, abre **dos terminales** en la carpeta del proyecto:

```bash
# Terminal 1 — Portal de clientes
npm run dev:client
```

```bash
# Terminal 2 — Panel interno
npm run dev:admin
```

| Aplicación | Dirección |
| --- | --- |
| Portal de clientes | http://localhost:5173 |
| Panel interno | http://localhost:5174 |

En Windows PowerShell, si aparece un error de política de ejecución, usa `npm.cmd run dev:client` y `npm.cmd run dev:admin`.

## Cómo probarlo

- **Panel interno:** entra con la cuenta de Administración que creaste en el backend. La primera vez se pedirá configurar el **doble factor (MFA)**: escanea el código QR con Google Authenticator o Microsoft Authenticator. También puedes entrar con las cuentas de recepción y de estilistas que crea el seeder del backend.
- **Portal de clientes:** entra con una cuenta de cliente del seeder, o regístrate con una cuenta nueva. Una cuenta nueva debe **verificar su correo** antes de reservar. En local el correo no se envía: el enlace de verificación está en `storage/logs/laravel.log` del backend.
- **Recuperar contraseña:** el enlace también queda en el log del backend.

## Qué ve cada rol en el panel

| Sección | Administración | Recepción | Estilista |
| --- | :---: | :---: | :---: |
| Dashboard (resumen e ingresos) | ✅ Página inicial | — | — |
| Agenda | ✅ | ✅ Página inicial | ✅ Solo sus citas (página inicial) |
| Clientes | ✅ | ✅ | — |
| Cobros | ✅ | ✅ | — |
| Exportar Excel de clientes y cobros | ✅ | — | — |
| Inventario | ✅ | — | Solo sus insumos |
| Servicios, Personal, Fidelización y Estudio | ✅ | — | — |

Los permisos también los valida la API: ocultar una opción en el panel no es la única protección.

## Funcionalidades

### Portal de clientes (`src/client`)
- Catálogo de servicios con categorías, imágenes, descripción, duración y precio.
- Registro con documento (`DNI`, `CE`, `PAS`) y verificación de correo, inicio de sesión y recuperación de contraseña.
- Reserva de uno o varios servicios con elección de estilista y horario disponible.
- Consulta, reprogramación y cancelación de citas propias.
- Perfil, club de puntos (Glow / Golden / VIP), historial de atenciones y pagos.

### Panel interno (`src/admin`)
- **Agenda:** vista de calendario semanal o de lista, reservas (también para clientes sin cuenta), inicio y cierre de servicios, notas de tratamiento, descuentos y cobros.
- **Clientes:** búsqueda, fichas, historial y edición.
- **Cobros:** pagos totales o parciales, anulaciones con motivo y resumen de ingresos.
- **Inventario:** insumos, movimientos de stock, entregas a estilistas y alertas de reposición.
- **Servicios:** catálogo, categorías e imágenes (JPG, PNG o WebP de hasta 2 MB).
- **Personal:** cuentas, roles, contraseñas, foto, servicios habilitados, horarios y ausencias.
- **Fidelización:** niveles, motivos de descuento y ajustes de puntos.
- **Estudio y Seguridad:** horario, cierres, avisos, puntos, cambio de contraseña y doble factor.

## Scripts disponibles

```bash
npm run dev:client    # Portal de clientes en http://localhost:5173
npm run dev:admin     # Panel interno en http://localhost:5174
npm run lint          # Revisión con ESLint
npm run build         # Verifica TypeScript y compila ambas aplicaciones (dist/client y dist/admin)
```

## Estructura del proyecto

```text
src/
├── shared/
│   ├── api/         # Cliente HTTP (cookies y CSRF), tipos de la API y hook useApi
│   ├── agenda/      # Sesión, fechas (America/Lima), disponibilidad y adaptadores de citas
│   └── components/  # Formularios, reserva, reprogramación, MFA y recuperación de contraseña
├── client/          # Portal de clientes (páginas y componentes)
└── admin/           # Panel interno (Agenda, Clientes, Cobros, Inventario, Servicios, Personal…)
```
