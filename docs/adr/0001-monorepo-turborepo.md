# ADR 0001 — Monorepo Turborepo

## Status
Accepted

## Context
Necesitamos compartir contratos (Zod, enums, permisos) entre web, API y futuras apps React Native.

## Decision
Usar monorepo pnpm + Turborepo con `apps/web`, `apps/api` y `packages/shared`.

## Consequences
Un solo CI, versiones alineadas y tipos compartidos. El costo es mayor disciplina en boundaries de paquetes.
