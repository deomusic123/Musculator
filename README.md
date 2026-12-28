# Musculator

Entrenador personal en el teléfono, para una sola persona: entrenos, comidas, recuperación e informe para el entrenador.

## Cómo está hecho

- `apps/web`: Next.js instalable en el iPhone (PWA). Funciona sin señal: guarda en el teléfono y envía cuando vuelve la conexión.
- `packages/contracts`: formas de los datos (Zod).
- `packages/domain`: catálogo de ejercicios y todas las cuentas (progresión, 1RM, recuperación, calorías).
- Datos: un archivo SQLite en el servidor. No hace falta ningún otro servicio.
- IA: API de Claude. **La IA mira y el código calcula**: solo puede elegir ejercicios del catálogo, los pesos salen del historial y las calorías de la tabla USDA SR Legacy (dominio público). Lo que es estimación se muestra como estimación.

`supabase/`, `n8n/`, `roadmap.md` y `arquitectura_base.md` son de la versión anterior y ya no se usan.

## Usarla en la PC

Requiere Node 22.13 o más nuevo.

1. `npm install`
2. Copiar `apps/web/.env.example` como `apps/web/.env.local` y completarlo.
3. `npm run dev`

## Verificar

- `npm run lint`, `npm run typecheck`, `npm run build`
- `npm test`: pruebas de las cuentas y de los dibujos

## Imágenes

`apps/web/public/gear`: objetos propios hechos en Blender (webp, unos 5 MB en total). `lista.json` es lo que se guarda para usar sin señal: al sumar una imagen, agregarla ahí. Algunas frutas y verduras parten de modelos de Poly Haven (CC0).

Qué dibujo lleva cada alimento y cada ejercicio se define en `apps/web/src/lib/ui/objects.ts`. `npm test` avisa si a alguno le falta el suyo. `cuerpo-frente` y `cuerpo-espalda` son el relieve del mapa muscular: salen de las mismas formas de `anatomy-map.tsx`.

`apps/web/public/como`: la figura de cada ejercicio en movimiento, 25 cuadros en una grilla de 5×5. El cuerpo parte de MakeHuman (CC0). Los textos están en `apps/web/src/lib/training/tutorials.ts`. Al cambiar una figura, subir el número de versión en `how-to.tsx`.

## Respaldo

Todo está en `MUSCULATOR_DATA_DIR/musculator.db`. Para copiarlo con la app prendida: `sqlite3 musculator.db ".backup copia.db"`. Desde la app: Perfil > Descargar todos mis datos.
