# koko Monorepo

Plataforma de aprendizaje técnico avanzado para **Compiladores, Sistemas Operativos e Inteligencia Artificial**.

## Slogan
> Entiende la máquina. Controla el código.

---

## Arquitectura de un Vistazo

koko es un monorepo diseñado para ser modular y escalable:

- **apps/web**: Frontend principal desarrollado con React, Vite y TypeScript.
- **apps/api**: Backend en Go (Chi) que gestiona autenticación, rutas de aprendizaje, progreso y comunidad.
- **apps/executor**: Motor de ejecución en Go que corre código de usuarios en sandboxes aislados.
- **packages/shared**: Contratos y tipos compartidos entre servicios.
- **infra**: Configuración de infraestructura local con Docker Compose.

Para más detalles sobre cómo interactúan estos componentes, consulta la [Documentación de Infraestructura](infra/README.md).

---

## Levantar el Proyecto en Local

### Requisitos
- Docker y Docker Compose instalados.
- Puertos `3000`, `8080`, `8081`, `5432` y `6379` disponibles.

### Pasos
1. **Configurar Entorno**:
   ```bash
   cp .env.example .env
   ```
2. **Iniciar Servicios**:
   ```bash
   docker compose -f infra/docker-compose.yml --env-file .env.example up --build
   ```

### URLs Locales
- **Web**: [http://localhost:3000](http://localhost:3000)
- **API**: [http://localhost:8080](http://localhost:8080)
- **Executor**: [http://localhost:8081](http://localhost:8081)

---

## Ejecución de Código y Seguridad

La ejecución de código es el corazón de koko. Para garantizar la estabilidad:
- **Sandboxing**: El código corre en contenedores Docker efímeros con límites estrictos de CPU, memoria y PIDs.
- **Asincronía**: Las ejecuciones se encolan en Redis y son procesadas por workers dedicados.
- **Rate Limiting**: Los usuarios tienen límites de envíos por minuto y créditos de laboratorio para evitar abusos.

---

## Credenciales de Desarrollo

El sistema se pre-carga con usuarios de prueba si `ENABLE_DEMO_SEED=true`. Consulta `.env.example` para ver las contraseñas por defecto de los roles:
- **Admin**: `admin@koko.edu`
- **Instructor**: `instructor@koko.edu`
- **User (Base)**: `user@koko.edu`
- **User (Guided)**: `guided@koko.edu`

---

## Contribuir y Mejores Prácticas
- No acoplar lógica de negocio entre servicios.
- Usar siempre contratos explícitos en `packages/shared`.
- Mantener Docker Compose como fuente de verdad para el entorno local.
- Todo nuevo feature debe incluir su respectiva documentación en el README del módulo correspondiente.
