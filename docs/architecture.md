# Arquitectura Eventos Alfa

Plataforma SaaS para gestión del ciclo de vida de oficiales de seguridad en eventos masivos.

## Stack

- Monorepo Turborepo + pnpm
- `apps/web` — Next.js 15 + Tailwind + shadcn
- `apps/api` — NestJS + Prisma + PostgreSQL + BullMQ (`main.ts` HTTP, `worker.ts` colas)
- `packages/shared` — contratos Zod, enums, permisos RBAC

## Desarrollo local

```bash
cp .env.example .env
docker compose -f docker/docker-compose.yml up -d
pnpm install
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

- Web: http://localhost:3000
- API / Swagger: http://localhost:4000/api/docs

## Colas (P3)

- Local: `ENABLE_QUEUE_WORKERS` omitido/`true` → consumers en el API.
- Prod: API `ENABLE_QUEUE_WORKERS=false` + proceso `pnpm --filter @eventos-alfa/api start:worker`.
- Storage: Cloudflare R2 (`R2_ACCOUNT_ID` o `R2_ENDPOINT` + keys). Sin keys → mock local.
- Email: settings org (resend/smtp/log); si hay `RESEND_API_KEY` global, envía aunque el provider org sea `log`.

## Principios

Clean Architecture + DDD en el API. El backend es la única fuente de verdad.
Multi-tenant ready vía `organizationId` desde el día 1.
