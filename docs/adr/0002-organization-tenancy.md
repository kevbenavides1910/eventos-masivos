# ADR 0002 — Multi-tenant ready con organizationId

## Status
Accepted

## Context
El producto inicia con una organización (Eventos Alfa) pero debe evolucionar a SaaS multiempresa.

## Decision
Incluir `organizationId` en todas las entidades de dominio desde el día 1. UI multi-tenant aplazada.

## Consequences
Queries siempre filtradas por organización. Migración futura a multi-tenant es principalmente de producto, no de schema.
