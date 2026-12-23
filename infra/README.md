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
docker compose -f infra/docker-compose.yml --env-file .env up --build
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

## Despliegue en Producción (AWS EC2)

### Conectarse al servidor

```bash
# La llave SSH está en ~/.ssh/koko-prod.pem
# El usuario es ubuntu (NO ec2-user)
ssh -i ~/.ssh/koko-prod.pem ubuntu@<EC2_PUBLIC_IP>
```

> **Nota para Windows:** Si falla con "Permission denied (publickey)", arregla los permisos de la llave:
> ```powershell
> icacls $env:USERPROFILE\.ssh\koko-prod.pem /inheritance:r /grant:r "$env:USERNAME:R"
> ```

### Actualizar el servidor (después de un git push)

```bash
# 1. Conectarse
ssh -i ~/.ssh/koko-prod.pem ubuntu@<EC2_PUBLIC_IP>

# 2. Actualizar código
cd ~/koko-monorepo
git pull origin master

# 3. Reconstruir y levantar
docker compose -f infra/docker-compose.yml --env-file .env down
docker compose -f infra/docker-compose.yml --env-file .env up --build -d

# 4. Verificar que todo esté corriendo
docker compose -f infra/docker-compose.yml ps
docker compose -f infra/docker-compose.yml logs -f api
```

### Variables de entorno requeridas en el servidor

Asegúrate de que `~/koko-monorepo/.env` en el servidor tenga:

```ini
# Obligatorias
JWT_SECRET=<valor-largo-aleatorio>
DATABASE_URL=postgres://koko:koko@postgres:5432/koko?sslmode=disable
GOOGLE_CLIENT_ID=tu-client-id
ALLOWED_ORIGIN=https://kokoacademy.xyz
COOKIE_SECURE=true

# Wompi (sandbox para pruebas, quitar "test_" en producción)
WOMPI_PUBLIC_KEY=pub_test_xxxxxxxx
WOMPI_INTEGRITY_SECRET=test_integrity_xxxxxxxx
WOMPI_EVENTS_SECRET=test_events_xxxxxxxx
WOMPI_PRIVATE_KEY=prv_test_xxxxxxxx

# SMTP (correos)
SMTP_HOST=tu-smtp
SMTP_PORT=587
SMTP_USER=tu-email
SMTP_PASS=tu-password
SMTP_FROM=Koko <noreply@kokoacademy.xyz>
```

### Servicios y puertos

| Servicio | Puerto interno | Expuesto | Descripción |
| :--- | :--- | :--- | :--- |
| **Web** | 3000 | 3000 | Nginx + React SPA |
| **API** | 8080 | - | Go REST API (solo red interna) |
| **Executor** | 8081 | - | Sandbox de código |
| **Postgres** | 5432 | - | Base de datos |
| **Redis** | 6379 | - | Cola y caché |

### Configurar Amazon SES (SMTP para correos)

Koko usa Amazon SES para enviar correos transaccionales (bienvenida, cambio de contraseña, recordatorios de mentoría).

#### 1. Verificar el dominio en SES

1. Entra a [AWS Console → SES](https://us-east-1.console.aws.amazon.com/ses/home)
2. Ve a **Verified identities** → **Create identity**
3. Elige **Domain** e ingresa `kokoacademy.xyz`
4. Agrega los registros DNS que te muestra (CNAME, TXT, MX, etc.) en tu proveedor de dominio
5. Espera a que aparezca como **Verified**

#### 2. Salir del sandbox

Por defecto, SES está en modo sandbox (solo envía a emails verificados). Para producción:

1. En SES, ve a **Account dashboard**
2. Haz clic en **Request production access**
3. Describe tu caso de uso: "Transactional emails for educational platform - welcome emails, password resets, and mentoring reminders. All recipients are registered users."
4. Se aprueba usualmente en 24-48 horas.

#### 3. Crear credenciales SMTP

1. En SES, ve a **SMTP settings**
2. Haz clic en **Create SMTP credentials**
3. Asigna un nombre al IAM user (ej. `koko-smtp-user`)
4. **Guarda las credenciales** que te muestra (solo se muestran una vez):

```
SMTP Host:     email-smtp.us-east-1.amazonaws.com
SMTP Port:     587 (STARTTLS)
SMTP Username: AKIA... (las credenciales IAM generadas)
SMTP Password: BF... (el secreto SMTP)
```

#### 4. Configurar en el .env del servidor

```ini
SMTP_HOST=email-smtp.us-east-1.amazonaws.com
SMTP_PORT=587
SMTP_USER=AKIAxxxxxxxx
SMTP_PASS=BFxxxxxxxxxxxxxxxx
SMTP_FROM=Koko <noreply@kokoacademy.xyz>
```

#### 5. Recordatorios de mentoría (cron)

Para que los recordatorios de mentoría se envíen automáticamente, configura un cron en el servidor cada 15 minutos:

```bash
# En el servidor EC2, edita el crontab:
crontab -e

# Agrega esta línea:
*/15 * * * * curl -s -X POST http://localhost:8080/admin/send-mentoring-reminders
```

O si prefieres que lo haga un servicio externo, puedes llamar al endpoint:
```
POST /api/admin/send-mentoring-reminders
```
(requiere autenticación de admin)
