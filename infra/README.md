# Infraestructura Local y Arquitectura

Este directorio contiene la configuración de **Docker Compose** para levantar el entorno de desarrollo completo de koko.

## Arquitectura del Sistema

La plataforma sigue una arquitectura de microservicios desacoplados que se comunican de forma asíncrona para la ejecución de código.

```mermaid
graph TD
    User([Usuario])
    Web[apps/web - React/Vite]
    API[apps/api - Go REST API]
    Executor[apps/executor - Go Engine]
    Redis[(Redis - Queue/Cache)]
    DB[(PostgreSQL - Data)]
    Docker[Docker Sandbox]

    User <--> Web
    Web <--> API
    API <--> DB
    API <--> Redis
    API -- "HTTP (Health/Status)" --> Executor
    Executor <--> Redis
    Executor -- "Runs code" --> Docker
```

### Flujo de Ejecución de Código
1. El usuario envía código desde el **Frontend**.
2. La **API** recibe el envío, valida créditos/cuotas y encola un "job" en **Redis**.
3. El **Executor** (workers) monitorea la cola en **Redis**.
4. Un worker toma el job y lo ejecuta dentro de un contenedor **Docker aislado** (sandbox).
5. El resultado se guarda en **Redis** y la **API** lo recupera para informar al usuario.

## Independencia de Servicios

Cada servicio en koko es independiente:
- **Resiliencia**: Puedes reiniciar la `api` sin afectar al `executor`, y viceversa.
- **Desacoplamiento**: La comunicación principal es a través de **Redis**. La API y el Executor nunca se llaman directamente para lógica de negocio pesada.
- **Contratos**: Los servicios comparten tipos a través de `packages/shared`.
- **Escalabilidad**: Se pueden levantar múltiples instancias del `executor` para procesar más jobs simultáneamente aumentando `WORKER_CONCURRENCY`.

## Requisitos Previos

- **Docker**: Versión 20.10+ (Recomendado Docker Desktop en Windows/Mac).
- **Docker Compose**: Versión 2.0+.
- **Puertos Libres**: 3000 (Web), 8080 (API), 8081 (Executor), 5432 (Postgres), 6379 (Redis).

## Guía de Inicio Rápido

Desde la raíz del repositorio:

```bash
# 1. Copiar variables de entorno (si no lo has hecho)
cp .env.example .env

# 2. Levantar todos los servicios
docker compose -f infra/docker-compose.yml --env-file .env.example up --build
```

### Servicios Disponibles
| Servicio | URL Local | Descripción |
| :--- | :--- | :--- |
| **Web** | http://localhost:3000 | Frontend principal |
| **API** | http://localhost:8080 | Backend RESTful |
| **Executor** | http://localhost:8081 | Motor de ejecución |
| **Postgres** | localhost:5432 | Base de datos principal |
| **Redis** | localhost:6379 | Cola de ejecución y cache |

## Variables de Entorno Críticas

| Variable | Propósito | Default en .env.example |
| :--- | :--- | :--- |
| `JWT_SECRET` | Firma de tokens de sesión | `dev-secret-change-me` |
| `DATABASE_URL` | Conexión a PostgreSQL | `postgres://koko:koko@postgres:5432/koko` |
| `SEED_ADMIN_EMAIL` | Email del admin inicial | (Ver .env.example) |
| `GOOGLE_CLIENT_ID` | OAuth2 Login | (Ver .env.example) |

## Troubleshooting (Solución de Problemas)

### Limpiar volúmenes y reiniciar de cero
Si la base de datos está corrupta o quieres limpiar todo el estado:
```bash
docker compose -f infra/docker-compose.yml down -v
docker compose -f infra/docker-compose.yml up --build
```

### Ver logs de un servicio específico
```bash
docker compose -f infra/docker-compose.yml logs -f api
docker compose -f infra/docker-compose.yml logs -f executor
```

### Reiniciar un solo servicio
```bash
docker compose -f infra/docker-compose.yml restart web
```

### El Executor no conecta a Docker
Asegúrate de que el socket de Docker está expuesto. En Linux/WSL2 suele estar en `/var/run/docker.sock`. Si usas Docker Desktop, verifica que la opción "Expose daemon on tcp://localhost:2375 without TLS" **no** es necesaria, ya que montamos el socket directamente.
