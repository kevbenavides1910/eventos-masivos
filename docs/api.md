# API documentation

Swagger UI: `http://localhost:4000/api/docs`

Base path: `/api/v1`

## Auth

| Method | Path | Auth |
|--------|------|------|
| POST | /auth/register | public |
| POST | /auth/login | public |
| POST | /auth/refresh | public (cookie or body) |
| POST | /auth/logout | public |
| POST | /auth/logout-all | bearer |
| POST | /auth/forgot-password | public |
| POST | /auth/reset-password | public |
| POST | /auth/change-password | bearer |
| POST | /auth/verify-email | public |
| POST | /auth/resend-verification | bearer |
| GET | /auth/me | bearer |

## Seed users

| Email | Password | Role |
|-------|----------|------|
| admin@eventosalfa.local | Admin123! | ADMIN |
| reclutador@eventosalfa.local | Recruiter123! | RECRUITER |
| supervisor@eventosalfa.local | Supervisor123! | SUPERVISOR |
| oficial@eventosalfa.local | Officer123! | OFFICER (APPROVED) |
