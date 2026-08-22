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
...
```
