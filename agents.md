# BAJONIVEL Agent Standard

## Mission
Build and maintain an academically rigorous technical learning platform for Compilers, Operating Systems, and AI.

## Non-Negotiables
- Learning paths are the core product entity.
- Guided courses are a premium layer that extends learning paths.
- No passive learning: every path includes theory, exercises, exams, and projects.
- UI language is Spanish; source code is English.
- All features must run locally using Docker Compose.

## Architecture Rules
- Monorepo structure:
  - apps/web (React + Vite frontend, current active web app)
  - apps/api (Go REST API)
  - apps/executor (Go execution engine)
  - packages/shared (shared contracts)
  - infra (local infrastructure)
- API and executor must be independent services.
- Execution must go through Redis queue and worker pipeline.

## Landing Product Alignment
- Landing copy must communicate: serious technical learning, autodidactic progress with feedback, and non-generic academic support.
- "Por qué es diferente" must include explicit sandbox-based execution messaging and a skill-tracking value proposition (perfil adaptativo).
- "Cómo funciona" is a 4-step flow: elegir ruta, aprender teoría/práctica, ejecutar código, evaluar conocimientos (quizes y laboratorios).
- Pricing distinction must remain explicit:
  - Plan Base: teoría, ejercicios/exámenes/proyectos, ejecución real, comunidad.
  - Plan Guiado: everything in Base plus videos, sesiones en vivo, monitorias academicas y laboratorios guiados.
- Community preview should reflect practical peer help with monitor validation signals.

## Security and Quality
- Role-based authorization: Admin, Instructor, User.
- Admin endpoints must be protected and audited.
- Rate and resource limits must exist for code execution.
- Prefer deterministic tests for exercises, exams, and projects.

## UX Principles
- Serious technical interface inspired by structured academic platforms.
- Dark theme with restrained gamification.
- XP is visible but secondary to learning depth.
- Learning paths and guided courses must remain visually and conceptually distinct.

## Delivery Expectations
- Provide real seeded content for at least two learning paths.
- Include executable test cases for coding activities.
- Keep APIs explicit, typed, and documented in shared contracts.
