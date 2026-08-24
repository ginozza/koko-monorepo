# Koko Agent Standard

## Mission
Build and maintain an academically rigorous technical learning platform for Compilers, Operating Systems, and AI, scaling the university-level experience to Latin America.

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
- Mentoring sessions are handled externally (Skype, Meet, Teams). The platform only manages scheduling, links, and metadata (no real-time WebRTC infrastructure).

## Landing Product Alignment
- Landing copy must communicate: serious technical learning, autodidactic progress with feedback, and non-generic academic support.
- "Por qué es diferente" must include explicit sandbox-based execution messaging and a skill-tracking value proposition (perfil adaptativo).
- "Cómo funciona" is a 4-step flow: elegir ruta, aprender teoría/práctica, ejecutar código, evaluar conocimientos (quizes y laboratorios).
- Pricing distinction must remain explicit:
  - Plan Base: teoría, ejercicios/exámenes/proyectos, ejecución real, comunidad. 1 reto de Koko Lab (parcial) cada 24 horas.
  - Plan Guiado: everything in Base plus videos, instructores en vivo, monitorías académicas y laboratorios guiados. Acceso ilimitado a Koko Lab.
- Community preview should reflect practical peer help with monitor validation signals.

## Security and Quality
- Role-based authorization: Admin, Instructor, User.
- Admin endpoints must be protected and audited.
- Rate and resource limits must exist for code execution.
- Prefer deterministic tests for exercises, exams, and projects.

## UX Principles
- Serious technical interface inspired by structured academic platforms (Claude/Anthropic editorial style).
- Light theme based on Parchment (#f5f4ed), Ivory (#fcfbf9), and Purple (#8f43cb).
- Elegant typography mixing sans-serif (Inter) for UI and serif (Playfair Display) for headings.
- XP is visible but secondary to learning depth.
- Learning paths and guided courses must remain visually and conceptually distinct.

## Delivery Expectations
- Provide real seeded content for at least two learning paths.
- Include executable test cases for coding activities.
- Keep APIs explicit, typed, and documented in shared contracts.

## Current Auth and Access State (Apr 2026)
- Authentication supports:
  - Email + password registration (`/auth/register`)
  - Email + password login (`/auth/login`)
  - Google OAuth login/registration via ID token (`/auth/google`)
  - Forgot-password request (`/auth/forgot-password`)
  - Password reset (`/auth/reset-password`)
- Registration and password reset enforce strong passwords:
  - Minimum 12 characters
  - Must include uppercase, lowercase, digit, and symbol
- Session handling uses secure HTTP-only cookies with role and plan in JWT claims.
- Login and registration currently redirect to `/dashboard` for validation of auth flows.
- `/dashboard` is a temporary minimal page to confirm successful authenticated access.
- Billing flow is intentionally temporary:
  - New registrations can be sent to `/billing`
  - Billing currently only allows plan selection (Base/Guiado)
  - No checkout UI is shown yet
- Payment gateway integration is pending and should prioritize Colombia-compatible providers (e.g., Wompi/PayU/ePayco/Mercado Pago) before final rollout.

## Local OAuth Requirements
- Google Cloud OAuth client must include exact Authorized JavaScript Origins for local development:
  - `http://localhost:3000`
  - `http://127.0.0.1:3000`
  - Optional Vite dev origin: `http://localhost:5173`
