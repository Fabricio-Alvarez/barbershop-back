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
DATABASE_URL=postgresql://USUARIO:CONTRASENA@localhost:5432/barbershop?schema=public
JWT_SECRET=reemplaza-esto-con-un-secreto-aleatorio-de-32-caracteres-o-mas
JWT_EXPIRES_IN=2h
CORS_ORIGIN=http://localhost:5173
BUSINESS_TIMEZONE=America/Costa_Rica
ADMIN_NAME=Administrador
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=UnaContrasenaSegura123!
GLOBAL_RATE_LIMIT_MAX=300
AVAILABILITY_RATE_LIMIT_MAX=120
BOOKING_RATE_LIMIT_MAX=10
LOGIN_RATE_LIMIT_MAX=10
ADMIN_RATE_LIMIT_MAX=300
```

No subas `.env` a GitHub. El archivo está incluido en `.gitignore`.

## Preparar PostgreSQL

Crea una base de datos vacía llamada `barbershop`. Por ejemplo, con `psql`:

```sql
CREATE DATABASE barbershop;
```

Después genera Prisma Client, aplica las migraciones y crea el administrador inicial:

```bash
npm run prisma:generate
npm run prisma:deploy
npm run prisma:seed
```

El seed utiliza `upsert`: si vuelves a ejecutarlo, actualiza el nombre y la contraseña del administrador configurado sin duplicarlo.

Para las pruebas de integración crea otra base, nunca reutilices `barbershop`:

```sql
CREATE DATABASE barbershop_test;
```

Después copia `.env.test.example` como `.env.test` y configura allí la conexión de prueba. Este archivo también está ignorado por Git.

## Ejecutar en desarrollo

```bash
npm run dev
```

La API estará disponible en:

- API: `http://localhost:3000/api/v1`
- Health check: `http://localhost:3000/api/v1/health`
- Swagger UI: `http://localhost:3000/docs`

Si el comando con recarga automática presenta un problema específico de Windows, utiliza la versión compilada:

```bash
npm run build
npm start
```

## Scripts

| Comando                                   | Descripción                                       |
| ----------------------------------------- | ------------------------------------------------- |
| `npm run dev`                             | Ejecuta la API con recarga automática             |
| `npm run build`                           | Genera Prisma Client y compila TypeScript         |
| `npm start`                               | Ejecuta la aplicación compilada                   |
| `npm run lint`                            | Ejecuta ESLint sin permitir advertencias          |
| `npm run format`                          | Formatea el proyecto con Prettier                 |
| `npm run format:check`                    | Comprueba el formato                              |
| `npm run typecheck`                       | Comprueba los tipos TypeScript                    |
| `npm run test`                            | Ejecuta las pruebas                               |
| `npm run test:integration:local`          | Migra la BD de prueba y comprueba su integridad   |
| `npm run test:all`                        | Ejecuta pruebas unitarias, HTTP e integración     |
| `npm run prisma:generate`                 | Genera Prisma Client                              |
| `npm run prisma:migrate -- --name nombre` | Crea y aplica una migración local                 |
| `npm run prisma:deploy`                   | Aplica migraciones existentes                     |
| `npm run prisma:seed`                     | Compila y crea/actualiza el administrador inicial |
| `npm run prisma:studio`                   | Abre Prisma Studio                                |

## Endpoints

Todos los endpoints tienen el prefijo `/api/v1`.

### Públicos

| Método | Endpoint                             | Descripción                           |
| ------ | ------------------------------------ | ------------------------------------- |
| `GET`  | `/health`                            | Comprueba API y PostgreSQL            |
| `GET`  | `/availability?weekStart=YYYY-MM-DD` | Devuelve siete días de disponibilidad |
| `POST` | `/appointments`                      | Crea una cita                         |
| `POST` | `/auth/login`                        | Autentica un administrador            |

### Administración

Requieren el encabezado `Authorization: Bearer TOKEN`.

| Método   | Endpoint                         | Descripción                           |
| -------- | -------------------------------- | ------------------------------------- |
| `GET`    | `/auth/me`                       | Devuelve el administrador autenticado |
| `GET`    | `/admin/appointments`            | Lista, busca, filtra y pagina citas   |
| `GET`    | `/admin/appointments/:id`        | Obtiene una cita                      |
| `PATCH`  | `/admin/appointments/:id`        | Edita datos u horario                 |
| `PATCH`  | `/admin/appointments/:id/status` | Cambia el estado                      |
| `DELETE` | `/admin/appointments/:id`        | Cancela una cita sin borrarla         |

El listado admite `from`, `to`, `status`, `search`, `page` y `limit`.

## Ejemplo de reserva

```bash
curl -X POST http://localhost:3000/api/v1/appointments \
  -H "Content-Type: application/json" \
  -d '{
    "customerName": "Ana Pérez",
    "phone": "+506 8888-7777",
    "email": "ana@example.com",
    "startsAt": "2026-08-18T10:00:00-06:00",
    "confirmed": true
  }'
```

Respuesta de error estándar:

```json
{
  "error": {
    "code": "SLOT_UNAVAILABLE",
    "message": "Ese horario acaba de ser reservado. Elige otro disponible."
  }
}
```

## Protección contra reservas duplicadas

La comprobación de disponibilidad del servicio mejora la experiencia, pero la protección definitiva está en PostgreSQL:

```sql
CREATE UNIQUE INDEX "appointments_active_start_key"
ON "appointments"("starts_at")
WHERE "status" IN ('BOOKED', 'COMPLETED');
```

Si dos clientes intentan reservar el mismo instante, PostgreSQL permite una escritura y rechaza la otra. El backend traduce el conflicto de Prisma a HTTP `409 SLOT_UNAVAILABLE`.

La migración también incluye restricciones para garantizar que cada cita dure una hora y comience exactamente en la hora.

## Zona horaria

- `BUSINESS_TIMEZONE` debe ser una zona IANA válida, como `America/Costa_Rica`.
- La API convierte cada instante a la zona del negocio antes de validar horario y día cerrado.
- PostgreSQL utiliza columnas `timestamptz`.
- Las respuestas utilizan ISO 8601.

## Seguridad

- Contraseñas hasheadas con bcrypt, coste 12.
- JWT con expiración, `issuer`, `audience` y `subject`.
- JWT restringido explícitamente al algoritmo `HS256`.
- Helmet y encabezados seguros.
- CORS restringido a `CORS_ORIGIN`.
- Rate limiting global y límites independientes para disponibilidad, login, reservas y administración.
- HPP y límite de 20 KB por body.
- Validación y normalización mediante Zod.
- Sanitización de texto libre.
- Logs con autorización y contraseñas redactadas.
- Identificador UUID `X-Request-ID` en cada respuesta para rastrear incidentes.
- Timeouts de headers/requests, límite de peticiones por socket y cierre ordenado.
- Respuestas controladas para JSON corrupto y cuerpos demasiado grandes.
- Errores internos ocultos en producción.

Límites predeterminados:

| Ámbito                     | Ventana    | Máximo |
| -------------------------- | ---------- | -----: |
| API global                 | 15 minutos |    300 |
| Disponibilidad             | 1 minuto   |    120 |
| Crear reserva              | 10 minutos |     10 |
| Login                      | 15 minutos |     10 |
| Administración autenticada | 15 minutos |    300 |

Los valores se ajustan mediante las variables `*_RATE_LIMIT_MAX`. El almacén en memoria protege cada instancia de Node. Si escalas a varias instancias, utiliza un store compartido compatible con `express-rate-limit` (por ejemplo Redis) y conserva el rate limiting/WAF del proveedor en el borde. Un limitador dentro de Express mitiga abuso, pero no sustituye Cloudflare o la protección DDoS de la plataforma ante tráfico volumétrico.

## Pruebas y calidad

Antes de publicar cambios ejecuta:

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run test:integration:local
npm run build
```

Las pruebas unitarias y HTTP cubren horarios, domingos cerrados, disponibilidad, validación, CORS, autorización, encabezados, JSON inválido, límite de body y rate limiting. La suite de integración abre ocho reservas simultáneas contra PostgreSQL y exige exactamente un éxito y siete conflictos `409`; también comprueba que cancelar libera el horario y que el `CHECK` de duración rechaza datos inválidos.

`npm run test:integration:local` aplica las migraciones únicamente sobre la URL de `.env.test`. El workflow de GitHub Actions crea su propio PostgreSQL efímero y ejecuta la misma prueba en cada push o pull request.

## Docker

Construye la imagen desde la raíz de este repositorio:

```bash
docker build -t barbershop-api .
```

Ejemplo de ejecución:

```bash
docker run --rm -p 3000:3000 --env-file .env barbershop-api
```

El contenedor ejecuta `prisma migrate deploy` antes de iniciar la API.

## Despliegue en Render

1. Crea una base PostgreSQL gestionada.
2. Crea un Web Service conectado a este repositorio.
3. Selecciona Docker como runtime.
4. Usa `./Dockerfile` como Dockerfile y `.` como contexto.
5. Configura `/api/v1/health` como Health Check Path.
6. Agrega todas las variables de `.env.example` en el panel.
7. Usa la URL interna de PostgreSQL para `DATABASE_URL`.
8. Configura `CORS_ORIGIN` con el dominio HTTPS del frontend.
9. Ejecuta una sola vez `node dist/scripts/seed.js` con las variables del administrador.

También puede desplegarse en Railway, Fly.io, un VPS o cualquier proveedor compatible con Node.js/Docker y PostgreSQL.

## Documentación

El contrato OpenAPI se encuentra en `src/docs/openapi.yaml` y se sirve visualmente en `/docs`.

## Licencia

Este proyecto puede distribuirse bajo la licencia que definas para tu repositorio.
