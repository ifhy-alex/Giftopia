# 🎁 Amigo Secreto (Giftopia)

Aplicación web de **Amigo Secreto** lista para producción, gratuita de alojar (Vercel + Supabase), con interfaz en español, diseño mobile-first, modo claro/oscuro y privacidad real: **ni siquiera el organizador puede ver los resultados del sorteo**.

---

## Arquitectura y seguridad

- **Frontend:** Vite + React 18 + TypeScript (`strict`), React Router y Tailwind CSS.
- **Backend:** Funciones serverless de Vercel en `/api` (TypeScript, Node 20).
- **Base de datos:** Supabase (Postgres) accedida **exclusivamente** desde `/api` con `SUPABASE_SERVICE_ROLE_KEY`. El navegador nunca se comunica con Supabase.
- **Row Level Security (RLS):** Activado en todas las tablas (`participants`, `exclusions`, `settings`, `assignments`) sin políticas públicas.
- **Sesión de administrador:** Contraseña en variable de entorno (`ADMIN_PASSWORD`) + JWT firmado con `jose` (`HS256`, 12 h) en cookie `HttpOnly`, `Secure`, `SameSite=Strict`, con rate limit básico por IP en `/api/admin/login`.
- **Enlaces privados:** Cada participante tiene un token aleatorio de 16 bytes en `base64url` (`/p/<token>`). Nunca se imprimen tokens en logs y se envía `Referrer-Policy: no-referrer`.
- **Algoritmo de sorteo (`lib/draw.ts`):** Backtracking exacto con heurística MRV (*más restringido primero*), *forward checking* dual y orden aleatorio. Siempre encuentra solución si existe; en caso contrario informa `"Exclusiones imposibles"`.

---

## Scripts disponibles

```bash
npm run dev       # Servidor Vite local (frontend)
npm run build     # Verificación de tipos (tsc --noEmit) + build de producción
npm run test      # Pruebas unitarias con Vitest (incluye 1000 sorteos con los datos del seed)
npm run lint      # ESLint
npm run format    # Formateo con Prettier
npm run seed      # Carga idempotente de los 17 participantes, exclusiones y presupuesto
```

> Para probar frontend + funciones `/api` juntos en local, usa Vercel CLI: `npx vercel dev`.

---

## Guía de despliegue paso a paso (100 % gratis)

### 1) Crear proyecto en Supabase y correr migraciones

1. Crea una cuenta gratuita en [supabase.com](https://supabase.com) y haz clic en **New project**.
2. Guarda la contraseña de la base de datos y espera a que el proyecto termine de inicializarse.
3. En **Project Settings → API**, copia:
   - `Project URL` → será tu `SUPABASE_URL`.
   - `service_role` (secret) → será tu `SUPABASE_SERVICE_ROLE_KEY`.
4. Aplica la migración ubicada en `supabase/migrations/20260101000000_init.sql` usando **Supabase CLI**:
   ```bash
   npx supabase login
   npx supabase link --project-ref <TU_PROJECT_REF>
   npx supabase db push
   ```
   *(Alternativa rápida: abre el **SQL Editor** en el panel de Supabase, pega el contenido de `supabase/migrations/20260101000000_init.sql` y ejecuta **Run**).*

---

### 2) Ejecutar el seed (datos precargados)

1. Crea tu archivo `.env` local a partir de `.env.example`:
   ```bash
   cp .env.example .env
   ```
2. Completa `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD` y `JWT_SECRET` (puedes generar un `JWT_SECRET` seguro con `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
3. Instala dependencias y ejecuta el seed idempotente:
   ```bash
   npm install
   npm run seed
   ```
   Esto cargará los **17 participantes**, todas las **exclusiones bidireccionales** (parejas y los 3 grupos familiares; Andrea sin exclusiones) y el presupuesto inicial de **₡10 000 a ₡15 000 (CRC)**. Puedes volver a ejecutarlo sin duplicar datos ni regenerar tokens existentes.

---

### 3) Subir a GitHub

1. Verifica que `.env` **no** esté incluido en Git (ya está listado en `.gitignore`).
2. Inicializa el repositorio y súbelo a GitHub:
   ```bash
   git init
   git add .
   git commit -m "feat: app Amigo Secreto lista para producción"
   git branch -M main
   git remote add origin https://github.com/<tu-usuario>/<tu-repo>.git
   git push -u origin main
   ```

---

### 4) Importar en Vercel y configurar las variables

1. Entra en [vercel.com](https://vercel.com), haz clic en **Add New… → Project** e importa tu repositorio de GitHub.
2. Vercel detectará automáticamente **Vite** (`npm run build`, salida `dist`) y las funciones serverless de `/api`.
3. Antes de desplegar, abre **Environment Variables** y agrega las 4 variables (para *Production* y *Preview*):
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_PASSWORD`
   - `JWT_SECRET`
4. Haz clic en **Deploy** y espera a que termine la publicación.
   *(También puedes desplegar desde la terminal con `npx vercel --prod`).*

---

### 5) Probar el flujo completo (admin → sorteo → enlaces)

1. **Panel de administración (`/admin`):**
   - Abre `https://<tu-dominio>.vercel.app/admin` e inicia sesión con `ADMIN_PASSWORD`.
   - Verifica los 17 participantes precargados, las exclusiones y el presupuesto (`₡10 000 a ₡15 000`).
   - Prueba agregar/eliminar un participante o una exclusión (si ya hay sorteo activo, el panel pedirá confirmación antes de invalidarlo).
2. **Ejecutar el sorteo:**
   - En el panel **4. Sorteo**, haz clic en **Realizar sorteo**.
   - El estado cambiará a **Sorteo activo** con la fecha y hora. Como organizador, **no verás** a quién le tocó quién.
3. **Compartir enlaces personales (`/p/<token>`):**
   - En la sección **Enlaces personales**, usa **Copiar** o **WhatsApp** para enviarle a cada persona su enlace privado.
   - Abre un enlace de prueba en una pestaña nueva: verás el saludo por nombre, el campo **Mi regalo deseado** (hasta 300 caracteres) y la tarjeta **Tu amigo secreto** con la persona asignada, el regalo que desea (o *"Aún no lo ha indicado"*) y el presupuesto.
   - Guarda un deseo y recarga la página para confirmar la persistencia.
