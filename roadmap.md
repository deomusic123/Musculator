# Musculator Roadmap Vivo (Estado Real del Repositorio)

Documento de contexto operativo para continuar el proyecto en cualquier PC sin perder decisiones del chat.

## 1) Estado Actual

- Proyecto monorepo en npm workspaces con foco actual en musculacion (auth no bloqueante para el flujo principal).
- Frontend principal en Next.js App Router con TypeScript estricto y Tailwind CSS 4.
- Persistencia real en Supabase para clientes y sesiones de entrenamiento.
- Dashboard evolucionado a experiencia tipo app:
    - SPA por paneles internos (sin recarga para cambiar vista).
    - Navegacion tipo tabs (Perfil, Lab, Nutricion, Live).
    - Modo live inmersivo.
    - Base PWA configurada (manifest + service worker).
- Git configurado y sincronizado con:
    - origin: https://github.com/deomusic123/Musculator.git
    - rama principal: main

## 2) Arquitectura de Código

### Monorepo

- apps/web: aplicación Next.js.
- packages/contracts: esquemas y tipos compartidos (Zod + tipos runtime-safe).
- packages/domain: lógica de negocio de entrenamiento/readiness.
- supabase: SQL de bootstrap, migraciones y seed.
- n8n: prompts/base para orquestación NLP.

### Capas

- contracts: validación de payloads y contratos API.
- domain: cálculo de readiness, analítica de sesiones, catálogos.
- web/lib: adaptadores de entorno y persistencia.
- app/api: endpoints para clientes, sesiones e ingesta.

## 3) UX y Navegación (rework iOS, dic 2026)

### Principios

- PWA estilo iOS: tokens HIG (colores semánticos claro/oscuro, escala Dynamic Type, materiales translúcidos), SF Pro en Apple con fallback Inter.
- Una sola fuente de verdad: `lib/store/training-store.tsx` (atletas, historial, plan, entrenamiento en curso). Persiste plan y sesión live en localStorage.
- Cada dato se muestra en un solo lugar (antes readiness, recomendaciones y balance de vectores se repetían en 3-4 vistas).

### Navegación

- Tab bar inferior (rutas reales, back del navegador funciona): Hoy `/`, Entrenar `/train`, Progreso `/progress`, Nutrición `/nutrition`.
- Atletas, cuenta y diagnóstico de integraciones: hoja que se abre desde el avatar (arriba a la derecha) en cualquier tab.
- Live `/live`: pantalla completa, siempre oscura. Minimizable: queda una barra "Entrenamiento en curso" sobre la tab bar.
- Una sola entrada para entrenar: botón "Empezar entrenamiento" → check-in (sueño/carbos/hidratación) → Live. Si ya hay uno en curso, el botón pasa a "Continuar".

### Qué vive dónde

- Hoy: anillos (readiness, entrenos/semana, energía), plan del día, sugerencia, constancia semanal, recientes.
- Entrenar: Plan (ejercicios editables, impacto muscular del plan, balance de estímulos, "Ya lo hice", "Por texto" = ingesta NLP) · Rutinas (templates + protocolos reales del dominio) · Ejercicios (catálogo con ficha biomecánica).
- Progreso: todo lo basado en historial (constancia 12 semanas, radar 30 días, músculos más trabajados, historial con detalle).
- Nutrición: energía proyectada vs objetivo, inputs de recuperación, desglose del cálculo.

### Live

- Series con check táctil, editor peso/reps/RPE desplegable, descanso con cuenta regresiva (±15 s, saltar), wake lock de pantalla.
- Al terminar se guardan solo las series marcadas. En modo preview (sin Supabase) se puede entrenar igual; con Supabase se pide atleta al guardar.

### Rutas legacy

- `/dashboard` → `/`, `/lab/*` → `/train`, `/session/:id` → `/live` (redirects en next.config.ts).

## 4) PWA

- Manifest con íconos PNG 192/512 (+ maskable) generados con `next/og`, apple-touch-icon 180, shortcuts.
- Service worker (`public/sw.js`): cache-first para assets con hash, network-first con fallback offline para páginas, nunca cachea `/api`. Se registra solo en producción.
- `viewport-fit=cover` + safe areas; theme-color claro/oscuro.

## 5) Supabase y Persistencia

### Variables de entorno clave (NO commitear secretos)

- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY
- SUPABASE_SERVICE_ROLE_KEY
- SUPABASE_DEV_EMAIL
- SUPABASE_DEV_DISPLAY_NAME

Notas:

- Usar apps/web/.env.example como plantilla.
- .env.local debe permanecer local.

### Entidades principales

- clients: propietario lógico de historial y decisiones por persona.
- workout_sessions / workout_entries / workout_sets.
- estructuras extendidas de templates/protocolos/catalogo biomecánico.

### SQL relevante

- supabase/bootstrap_musculacion.sql
- supabase/migrations/0001_initial_schema.sql
- supabase/seed.sql

## 6) Rutas y Superficies

- `/` Hoy · `/train` Entrenar · `/progress` Progreso · `/nutrition` Nutrición · `/live` Entrenamiento en curso · `/sign-in`.

## 7) Archivos Clave

- Store: apps/web/src/lib/store/training-store.tsx
- Métricas puras: apps/web/src/lib/training/metrics.ts
- UI kit iOS: apps/web/src/components/ui/ (list, sheet, controls, button, toast, icons)
- Shell: apps/web/src/components/shell/ (screen con large title, tab-bar)
- Pantallas: apps/web/src/components/screens/
- Hojas de flujo: apps/web/src/components/sheets/
- Gráficos: apps/web/src/components/charts/
- Tokens de diseño: apps/web/src/app/globals.css
- Dominio/contratos: packages/domain, packages/contracts
- Persistencia/API: apps/web/src/lib/training/persistence.ts, apps/web/src/lib/client/persistence.ts, apps/web/src/app/api/*

## 8) Flujo de Trabajo Git (Estable para rollback)

### Convención usada

- Commits por etapa funcional para rollback quirúrgico.
- Push frecuente a main para backup remoto continuo.

### Commits de referencia recientes

- 7611ad5 feat: bootstrap musculator training workspace
- 8acd5ef feat(web): add mobile spa training shell
- 98ec71d feat(web): add animated panel transitions and mobile sheets
- 1d51621 feat(web): configure pwa manifest and service worker

## 9) Setup en Nueva PC

1. Clonar el repo.
2. Instalar Node >= 22.
3. Ejecutar npm install en la raíz.
4. Copiar apps/web/.env.example a apps/web/.env.local y completar variables.
5. Ejecutar:
     - npm run typecheck
     - npm run dev --workspace @musculator/web
6. Abrir http://localhost:3000 o puerto disponible.

## 10) Comandos Útiles

- npm run dev
- npm run build
- npm run lint
- npm run typecheck

Solo web:

- npm run dev --workspace @musculator/web
- npm run typecheck --workspace @musculator/web

## 11) Riesgos Conocidos y Decisiones

- El modo live intenta fullscreen, pero depende de soporte/permisos del navegador.
- El SW actual es base: sirve para instalación, no para offline robusto.
- Biometría (edad/altura/peso) se infiere de las notas del atleta hasta tener tabla propia.
- El historial que devuelve la API está limitado a 8 sesiones: constancia y radar ven solo ese recorte.
- Registro de comidas: no implementado (Nutrición muestra solo la estimación).

## 12) Próximas Etapas Prioritarias

Hecho en el rework iOS: caché offline + íconos PNG (ex Etapa A, parcial), modularización del workspace (ex Etapa B), catálogo/rutinas/protocolos visibles con datos reales (ex Etapa C, solo lectura), Live unificado con estado persistido (ex Etapa D).

### Etapa A: PWA

- Prompt de instalación propio y aviso de actualización del service worker.
- Splash screens iOS (apple-touch-startup-image).

### Etapa B: Datos

- Ficha de atleta persistida (edad, altura, peso) en lugar de parsear notas.
- Paginación del historial (hoy la API corta en 8 sesiones).
- ABM de rutinas/protocolos propios (hoy son los del dominio, solo lectura).

### Etapa C: Nutrición

- Registro de comidas real que alimente la energía consumida.

## 13) Principios de Producto Vigentes

- Mobile-first real, sensación de app instalada.
- Cero recarga en navegación diaria.
- Datos primero (persistencia + contratos), visual después.
- Cambios por etapas y commits pequeños para estabilidad.