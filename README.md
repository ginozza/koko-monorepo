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

## Credenciales demo

- Admin: admin@bajonivel.dev / admin123
- Instructor: instructor@bajonivel.dev / instructor123
- Usuario Base: user@bajonivel.dev / user123
- Usuario Guided: guided@bajonivel.dev / guided123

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
