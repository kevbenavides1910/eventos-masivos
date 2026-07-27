# Eventos Alfa

Plataforma SaaS profesional para la gestión de oficiales de seguridad en eventos masivos.

## Inicio rápido (PowerShell)

Ejecuta siempre desde la carpeta del proyecto:

```powershell
cd "C:\Users\proyectosace\Documents\Eventos Alfa"
Copy-Item .env.example .env -ErrorAction SilentlyContinue
Copy-Item .env apps\api\.env -Force
docker compose -f docker/docker-compose.yml up -d
pnpm install
pnpm --filter @eventos-alfa/shared build
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

En PowerShell antiguo no uses `&&`; escribe cada comando en su línea (o separa con `;`).

- Web: http://localhost:3000  
- API Swagger: http://localhost:4000/api/docs  

Localmente el API también consume las colas BullMQ. Para separarlas:

```powershell
$env:ENABLE_QUEUE_WORKERS="false"; pnpm --filter @eventos-alfa/api dev
pnpm --filter @eventos-alfa/api dev:worker
```

Producción (Render): API con `ENABLE_QUEUE_WORKERS=false` + servicio worker `start:worker`. Configura R2 (`R2_ACCOUNT_ID` + keys) y `RESEND_API_KEY` / `RESEND_FROM`.

### Usuarios seed

| Correo | Contraseña | Rol |
|--------|------------|-----|
| admin@eventosalfa.local | Admin123! | Admin |
| reclutador@eventosalfa.local | Recruiter123! | Reclutador |
| supervisor@eventosalfa.local | Supervisor123! | Supervisor |
| oficial@eventosalfa.local | Officer123! | Oficial aprobado |

Documentación: [architecture](docs/architecture.md) · [API](docs/api.md) · [ADRs](docs/adr)
