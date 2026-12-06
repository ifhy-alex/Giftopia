# 🎄 Christmas Mystery — Amigo Secreto Familiar

Aplicación web de **Amigo Secreto familiar** con **un único enlace universal**, árbol genealógico interactivo en SVG, reclamo atómico de identidad con código de recuperación, actualización automática cada 30 segundos y privacidad total (**ni siquiera el organizador puede ver los resultados del sorteo**).

---

## Arquitectura y seguridad

- **Frontend:** Vite + React 18 + TypeScript (`strict`), React Router, Tailwind CSS y **TanStack Query** (`refetchInterval: 30s`, `refetchOnWindowFocus`, actualizaciones optimistas y resaltado `"Actualizado"` cuando cambia el deseo del amigo secreto).
- **Árbol genealógico (`FamilyTreeSvg`):** Dibujado con SVG propio vertical y con scroll cómodo en móvil + vista panorámica en escritorio, cada rama familiar con su propio color y línea punteada tenue simbólica desde Álvaro hacia las hijas de Elida.
- **Backend:** Funciones serverless de Vercel en `/api` (TypeScript, Node 20), consolidadas en 6 funciones para operar holgadamente en el plan gratuito Hobby de Vercel.
- **Base de datos:** Supabase (Postgres) accedida **exclusivamente** desde `/api` con `SUPABASE_SERVICE_ROLE_KEY`. **RLS activado en todas las tablas sin políticas públicas**.
- **Reclamo y recuperación:**
  - `POST /api/claim` inserta atómicamente en `claims` (clave primaria `participant_id` evita condiciones de carrera devolviendo `409`).
  - Genera token de sesión de **32 bytes** en cookie `HttpOnly`, `Secure`, `SameSite=Strict` (90 días) y código de recuperación de **6 caracteres** sin ambiguos (`sin 0/O/1/I/L`), guardando **únicamente hashes SHA-256**.
  - `POST /api/recover` valida el código con **rate limit estricto** (máximo 5 intentos por persona cada 15 min) y emite una nueva cookie manteniendo activas las sesiones anteriores.
  - Enlace opcional `/r/:participantId#CODE`: prellena el código desde el fragmento `#` para que jamás llegue a los logs del servidor.
  - `/api/me` y `/api/me/wish` identifican a la persona **únicamente por su cookie de sesión** (jamás aceptan `participantId` del cliente).

---

## Scripts disponibles

```bash
npm run dev       # Servidor Vite local (frontend)
npm run build     # Verificación estricta de tipos (tsc --noEmit) + build de producción
npm run test      # Suite Vitest (1000 sorteos del seed, colisiones 409, recuperación, rate limit y /me)
npm run lint      # ESLint
npm run format    # Prettier
npm run seed      # Carga idempotente de los 17 familiares, árbol, parejas, exclusiones y presupuesto
```

---

## Guía exacta de despliegue (100 % gratis)

### 1) Crear proyecto en Supabase y correr migraciones

1. Entra en [supabase.com](https://supabase.com) y crea un proyecto gratuito.
2. En **Project Settings → API Keys / Data API**, copia tu `Project URL` (`SUPABASE_URL`) y tu clave secreta `service_role` / `sb_secret_...` (`SUPABASE_SERVICE_ROLE_KEY`).
3. Ejecuta la migración [20260101000000_init.sql](supabase/migrations/20260101000000_init.sql):
   - **Con Supabase CLI:**
     ```bash
     npx supabase login
     npx supabase link --project-ref <TU_PROJECT_REF>
     npx supabase db push
     ```
   - **O desde el SQL Editor de Supabase:** pega el contenido completo de `supabase/migrations/20260101000000_init.sql` y pulsa **Run**.

---

### 2) Ejecutar el seed

1. Crea tu archivo `.env` local a partir de `.env.example`:
   ```bash
   cp .env.example .env
   ```
2. Rellena `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD` y `JWT_SECRET` (mínimo 32 caracteres aleatorios).
3. Instala dependencias y ejecuta el seed idempotente:
   ```bash
   npm install
   npm run seed
   ```
   Esto carga los **17 integrantes**, el **árbol genealógico** (Elida + Álvaro y las 5 ramas en orden de mayor a menor: Kattia, Ericka, Karen+Leo, Andrea y Natalie+Rodrigo), las **42 exclusiones dirigidas** y el presupuesto de **₡10 000 a ₡15 000 (CRC)**.

---

### 3) Subir a GitHub

1. Confirma que `.env` esté ignorado (incluido en `.gitignore`).
2. Sube el proyecto a tu repositorio en GitHub:
   ```bash
   git init
   git add .
   git commit -m "feat: Christmas Mystery app completa"
   git branch -M main
   git remote add origin https://github.com/<tu-usuario>/<tu-repo>.git
   git push -u origin main
   ```

---

### 4) Importar en Vercel y configurar variables

1. En [vercel.com/new](https://vercel.com/new), importa tu repositorio de GitHub (deja *Root Directory* en `./`).
2. En **Environment Variables**, agrega las 4 variables para *Production* y *Preview*:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_PASSWORD`
   - `JWT_SECRET`
3. Haz clic en **Deploy**.

---

### 5) Probar el flujo completo

1. **Reclamo de identidad (`claim`):**
   - Abre la URL principal `/` (el enlace universal familiar).
   - Toca un nombre libre en el árbol genealógico, confirma en *"¿Eres [nombre]?"* y **guarda el código de 6 caracteres** que aparece una única vez.
2. **Guardar deseo (`deseo`):**
   - Pulsa *"Ya lo guardé · Ir a mi sobre"* (`/yo`), escribe un regalo en **Mi regalo deseado** y guárdalo (verás la actualización optimista inmediata y confirmación).
3. **Ejecutar el sorteo (`sorteo`):**
   - Abre `/admin`, inicia sesión con `ADMIN_PASSWORD` y haz clic en **¡Realizar sorteo!** (el organizador nunca ve las asignaciones).
4. **Ver resultado y actualización en vivo (`ver resultado`):**
   - Vuelve a `/yo` (se refresca solo cada 30 s o al enfocar la pestaña). Toca el sello del sobre 3D para descubrir a tu amigo secreto y el regalo que desea (con etiqueta **Actualizado** cuando esa persona edite su deseo).
5. **Recuperar sesión desde otro navegador (`recuperar`):**
   - Abre `/` en una ventana privada u otro navegador: verás tu nombre en gris con candado.
   - Toca **"Ya soy yo: ingresar mi código"** (o abre `/r/<participantId>#<CÓDIGO>`), ingresa tu código de 6 caracteres y verificarás que accedes a `/yo` mientras tu navegador original sigue con sesión válida.
