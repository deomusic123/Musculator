# Variables y secretos

La lista completa está en `apps/web/.env.example`.

- Ninguna variable llega al navegador: no hay `NEXT_PUBLIC_*`.
- `MUSCULATOR_PASSWORD`, `MUSCULATOR_SECRET` y `ANTHROPIC_API_KEY` van solo en `.env.local` (PC) o en el servidor. Nunca en git ni en un chat.
- Cambiar `MUSCULATOR_SECRET` o la clave cierra todas las sesiones abiertas.
- La base de datos (`/datos`) tiene información personal y está fuera de git.
