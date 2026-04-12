# Infraestructura Local

Este entorno levanta todos los servicios necesarios para BAJONIVEL en local:

- web (Next.js): http://localhost:3000
- api (Go): http://localhost:8080
- executor (Go + workers): http://localhost:8081
- postgres: localhost:5432
- redis: localhost:6379

## Comando principal

Desde la raiz del repo:

```bash
docker compose -f infra/docker-compose.yml --env-file .env.example up --build
```
