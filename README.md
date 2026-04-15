# BAJONIVEL Monorepo

Plataforma de aprendizaje tecnico avanzado para Compiladores, Sistemas Operativos e Inteligencia Artificial.

## Slogan

Entiende la maquina. Controla el codigo.

## Estructura

- apps/web: Frontend web principal (React + Vite + Tailwind)
- apps/api: Go REST API (auth, rutas, guided courses, progreso, XP, admin, auditoria, comunidad)
- apps/executor: Go execution engine (Redis queue + workers + Docker sandbox)
- packages/shared: contratos compartidos (tipos)
- infra: docker-compose local
- agents.md: estandar operativo del proyecto

## Stack

- Frontend: React + Vite, Tailwind, TypeScript
- API: Go 1.22 + Chi + JWT
- Executor: Go 1.22 + Redis + Docker CLI
- Infra: Docker Compose, Postgres, Redis

## Credenciales locales

No se versionan credenciales en codigo.

Define los seeds de acceso en `.env.example` (o en tu `.env` local) usando:

- `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`
- `SEED_INSTRUCTOR_EMAIL`, `SEED_INSTRUCTOR_PASSWORD`
- `SEED_BASE_EMAIL`, `SEED_BASE_PASSWORD`
- `SEED_GUIDED_EMAIL`, `SEED_GUIDED_PASSWORD`
- `SEED_JUAN_EMAIL`, `SEED_JUAN_PASSWORD`

Si prefieres no usar seed por entorno, puedes insertar cuentas manualmente con psql en la tabla `users` (con `password_hash` en bcrypt).

Nota: si dejas `SEED_*_PASSWORD` vacio, esos usuarios seed no tendran acceso de login por password hasta que definas credenciales o cargues usuarios via psql.

## Levantar en local

1. Desde la raiz del repo:

```bash
docker compose -f infra/docker-compose.yml --env-file .env.example up --build
```

2. URLs locales:

- Web: http://localhost:3000
- API: http://localhost:8080
- Executor: http://localhost:8081
- Postgres: localhost:5432
- Redis: localhost:6379

## Flujo de evaluacion real

1. Usuario envia codigo desde /exercise/[id].
2. API recibe submission y ejecuta por cada caso de prueba.
3. API encola job en executor.
4. Executor procesa con workers desde Redis.
5. Worker corre codigo en contenedor Docker aislado con limites.
6. API compara salida vs esperado y actualiza score + XP + progreso.

## Entidades clave

- Learning paths (core): teoria + ejercicios + examenes + proyectos
- Guided courses (premium): videos + labs + estructura docente sobre rutas
- Roles: admin, instructor, user
- Gamificacion: XP global visible; tracking interno por dominio

## Admin panel (/admin)

Incluye:

- Gestion de learning paths
- Creacion de guided courses
- Gestion de modulos y lecciones
- Gestion de ejercicios, examenes, proyectos y labs
- Configuracion XP
- Gestion de usuarios
- Monitoreo de pagos
- Metricas de plataforma
- Moderacion de comunidad
- Audit logs
