# BarberShop API

API REST para gestionar disponibilidad y citas de una peluquería. Está desarrollada con Node.js, Express y TypeScript, usa Prisma como ORM y PostgreSQL como base de datos.

El sistema ofrece disponibilidad pública y un panel administrativo protegido mediante JWT. PostgreSQL es la fuente de verdad y evita reservas duplicadas incluso cuando varias solicitudes intentan reservar el mismo horario simultáneamente.

## Tecnologías

- Node.js 20.19 o superior.
- Express 5.
- TypeScript en modo estricto.
- PostgreSQL.
- Prisma ORM.
- Zod.
- bcrypt.
- JSON Web Tokens.
- Helmet, CORS, HPP y rate limiting.
- Pino para logs estructurados.
- Vitest.
- ESLint y Prettier.
- OpenAPI 3 y Swagger UI.

## Reglas de negocio

- La peluquería trabaja de lunes a sábado.
- Los domingos permanece cerrada.
- La primera cita comienza a las 10:00 a. m.
- La última cita comienza a las 8:00 p. m. y termina a las 9:00 p. m.
- Todas las citas duran exactamente una hora.
- Solo puede existir una cita activa por horario.
- Las citas canceladas conservan su historial y liberan el horario.
- Una cita completada no puede cancelarse.
- Todas las fechas se validan en la zona horaria configurada y se almacenan como instantes UTC.

## Arquitectura

```text
.
├── prisma/
│   ├── migrations/             # Migraciones SQL versionadas
│   └── schema.prisma           # Modelos Admin y Appointment
├── src/
│   ├── config/                 # Entorno, Prisma y logger
│   ├── constants/              # Horarios y reglas constantes
│   ├── controllers/            # Adaptadores HTTP
│   ├── docs/                   # Contrato OpenAPI
│   ├── errors/                 # Errores de aplicación
│   ├── middlewares/            # Auth, validación y manejo de errores
│   ├── routes/                 # Rutas REST
│   ├── scripts/                # Seed compilable
│   ├── services/               # Reglas de negocio y acceso a datos
│   ├── types/                  # Tipos globales
│   ├── utils/                  # Fechas, sanitización y helpers
│   ├── validations/            # Esquemas Zod
│   ├── app.ts                  # Aplicación Express
│   └── server.ts               # Servidor y cierre ordenado
├── .env.example
├── Dockerfile
├── eslint.config.js
├── package.json
└── tsconfig.json
```

Los controladores procesan HTTP, los servicios contienen las reglas del dominio y las validaciones Zod protegen la entrada. Los errores se convierten a un formato JSON uniforme mediante un middleware central.

## Requisitos

- Node.js 20.19 o superior. Se recomienda Node.js 22.
- npm 10 o superior.
- PostgreSQL 14 o superior.

## Instalación

Clona el repositorio e instala las dependencias:

```bash
git clone URL_DEL_REPOSITORIO
cd NOMBRE_DEL_REPOSITORIO
npm ci
```

Crea el archivo de entorno:

```bash
cp .env.example .env
```

En PowerShell:

```powershell
Copy-Item .env.example .env
```

Configura `.env`:

```dotenv
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/barbershop?schema=public
JWT_SECRET=change-this-to-a-random-secret-with-at-least-32-characters
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_TTL_DAYS=30
FRONTEND_URL=http://localhost:5173
CORS_ORIGIN=http://localhost:5173
BUSINESS_TIMEZONE=America/Costa_Rica
```

## CORS y conexión con el frontend

`FRONTEND_URL` define el dominio principal autorizado. `CORS_ORIGIN` permite declarar
orígenes adicionales separados por comas. Todos se comparan de forma exacta; no se
aceptan rutas, credenciales en la URL ni comodines de Vercel.

En Render configura producción así:

```dotenv
NODE_ENV=production
FRONTEND_URL=https://barbershop-front-ruby.vercel.app
CORS_ORIGIN=https://barbershop-front-ruby.vercel.app
```

No agregues `/` al final. Los dominios temporales de cada preview de Vercel quedan
bloqueados a menos que se añadan explícitamente a `CORS_ORIGIN`. El frontend usa un
access token JWT Bearer en `Authorization` y una cookie HttpOnly para renovar la
sesión. Por ello, CORS permite credenciales únicamente para los orígenes exactos
configurados.

## Sesiones administrativas

- El access token JWT dura 15 minutos por defecto y nunca se persiste en el navegador.
- El refresh token es opaco, aleatorio y se guarda exclusivamente en una cookie
  `HttpOnly`, `Secure` y `SameSite=None` en producción.
- PostgreSQL conserva solamente el hash SHA-256 del refresh token.
- Cada renovación rota el token. Intentar reutilizar uno anterior revoca toda su
  familia de sesión.
- `POST /auth/logout` revoca la sesión en PostgreSQL y elimina la cookie.
- Login, refresh y logout requieren `X-CSRF-Token: 1`; al ser un encabezado no simple,
  el navegador exige un preflight CORS aprobado antes de enviar la operación.
- Las cookies de producción se marcan `Partitioned` para mejorar compatibilidad con
  el despliegue Vercel → Render. Para máxima compatibilidad se recomienda usar
  dominios propios del mismo sitio, por ejemplo `app.example.com` y `api.example.com`.

Aplica las migraciones antes de iniciar la nueva versión:

```bash
npx prisma migrate deploy
```

Variables adicionales de producción:

```dotenv
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_TTL_DAYS=30
REFRESH_RATE_LIMIT_MAX=60
```

Después de modificar estas variables en Render, realiza un nuevo despliegue. En
Vercel, la URL del API debe incluir el prefijo de versión:

```dotenv
VITE_API_URL=https://barbershop-back-z8g9.onrender.com/api/v1
```

### Alternativa: backend en Vercel

Vercel ejecuta Express como una única Function y usa `src/app.ts` como punto de
entrada. El repositorio incluye `vercel.json` para fijar la región `iad1`, limitar
la ejecución a 30 segundos e incluir el archivo OpenAPI dentro de la función.

Configura en el proyecto de Vercel, como mínimo:

```dotenv
NODE_ENV=production
DATABASE_URL=postgresql://...
JWT_SECRET=...
FRONTEND_URL=https://www.yarosbarber.online
CORS_ORIGIN=https://www.yarosbarber.online
BUSINESS_TIMEZONE=America/Costa_Rica
```

Las migraciones no deben ejecutarse en cada invocación serverless. Ejecútalas una
vez contra la base de producción desde un equipo o flujo seguro:

```bash
npx prisma migrate deploy
```

Después del despliegue, configura el frontend con la URL asignada al backend:

```dotenv
VITE_API_URL=https://NOMBRE-BACKEND.vercel.app/api/v1
```
