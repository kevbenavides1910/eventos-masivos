# ADR 0003 — Cupos con transacciones y lista de espera

## Status
Accepted

## Context
Eventos con cupos limitados y concurrencia alta al aplicar.

## Decision
Usar transacciones Prisma con `SELECT … FOR UPDATE` sobre el evento; auto-approve o pending según configuración; waitlist ordenada; promoción al cancelar.

## Consequences
Consistencia fuerte de cupos a costa de contención por evento. Escala horizontal del API sigue siendo viable.
