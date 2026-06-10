# Plan de implementación — Frontend SNAP

Stack elegido: **React + Vite + TypeScript + Tailwind CSS**

---

## Estado del backend (punto de partida)

### Endpoints disponibles

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| POST | `/auth/register` | No | Registro de usuario |
| POST | `/auth/login` | No | Login |
| POST | `/auth/refresh` | No | Obtener nuevo access token |
| POST | `/auth/logout` | No | Revocar refresh token |
| GET | `/urls` | No | Listar todas las URLs |
| GET | `/urls/mine` | Sí | Listar URLs del usuario autenticado |
| POST | `/urls` | Sí | Crear URL corta |
| DELETE | `/urls/:slug` | Sí | Eliminar URL propia |
| GET | `/dashboard` | Sí | Analytics del usuario (`?days=1-90`, default 30) |
| GET | `/:slug` | No | Redirigir a URL destino (registra click) |
| GET | `/health` | No | Health check |

### Autenticación

- **Access token:** JWT HS256, expira en **15 minutos**
- **Refresh token:** Token opaco (32 bytes base64url), expira en **7 días**, guardado en DB
- Header requerido: `Authorization: Bearer <accessToken>`
- Payload del JWT: `{ userId: number, email: string }`

### Formatos de respuesta clave

**AuthResult** — login y register:
```json
{
  "token": "<jwt-15min>",
  "refreshToken": "<opaque-7days>",
  "userId": 1,
  "email": "user@example.com",
  "name": "Alice",
  "createdAt": "2026-06-09T10:30:00"
}
```

**POST /auth/refresh:**
```json
{ "token": "<nuevo-jwt-15min>" }
```

**Url:**
```json
{
  "id": 1,
  "slug": "0yV6_w",
  "target": "https://example.com/long-path",
  "userId": 1,
  "createdAt": "2026-06-09T10:30:00"
}
```

**DashboardData:**
```json
{
  "totals": {
    "urls": 5,
    "clicks": 142,
    "urlsThisMonth": 2,
    "clicksThisMonth": 38
  },
  "clicksPerDay": [
    { "date": "2026-05-10", "clicks": 0 },
    { "date": "2026-06-09", "clicks": 12 }
  ],
  "period": { "days": 30, "from": "2026-05-10", "to": "2026-06-09" }
}
```

**Error uniforme:**
```json
{
  "error": "Unauthorized | Bad Request | Forbidden | Not Found | Conflict",
  "message": "descripción del problema"
}
```

---

## Estructura de carpetas del frontend

```
frontend/
├── src/
│   ├── api/
│   │   ├── client.ts              ← fetch wrapper, interceptor de refresh, todas las funciones de API
│   │   └── client.test.ts
│   ├── context/
│   │   ├── AuthContext.tsx        ← estado global de sesión
│   │   └── AuthContext.test.tsx
│   ├── pages/
│   │   ├── LoginPage.tsx
│   │   ├── RegisterPage.tsx
│   │   ├── DashboardPage.tsx      ← analytics: totales, selector período, gráfico Recharts
│   │   ├── DashboardPage.test.tsx
│   │   ├── UrlCreatePage.tsx      ← wrapper de /urls/new
│   │   └── UrlListPage.tsx        ← wrapper de /urls/mine
│   ├── components/
│   │   ├── auth/
│   │   │   ├── LoginForm.tsx
│   │   │   ├── LoginForm.test.tsx
│   │   │   ├── RegisterForm.tsx
│   │   │   └── RegisterForm.test.tsx
│   │   └── urls/
│   │       ├── UrlCreateForm.tsx
│   │       ├── UrlCreateForm.test.tsx
│   │       ├── UrlList.tsx
│   │       ├── UrlList.test.tsx
│   │       ├── DeleteModal.tsx
│   │       └── DeleteModal.test.tsx
│   ├── router/
│   │   ├── index.tsx              ← React Router + ProtectedRoute
│   │   └── index.test.tsx
│   ├── test/
│   │   └── setup.ts              ← jest-dom + clipboard polyfill para jsdom
│   ├── App.tsx
│   └── main.tsx
├── index.html
├── vite.config.ts
├── tailwind.config.ts
└── package.json
```

---

## Dependencias a instalar

```bash
# Proyecto
npm create vite@latest frontend -- --template react-ts
cd frontend

# Routing
npm install react-router-dom

# Estilos
npm install -D tailwindcss @tailwindcss/vite
```

---

## Parte 1 — Login y Registro ✅ IMPLEMENTADA

### Objetivo
Login y registro funcionales de punta a punta: formularios con validación, tokens gestionados en localStorage, silent refresh al recargar la página, y un `/dashboard` placeholder protegido que confirma que la sesión funciona.

### Almacenamiento de tokens

**Estrategia elegida: localStorage**

```
localStorage['snap_access_token']   ← JWT (se reemplaza cada 15 min)
localStorage['snap_refresh_token']  ← Token opaco (dura 7 días)
localStorage['snap_user']           ← { userId, email, name, createdAt } (JSON)
```

**Flujo al arrancar la app:**
1. Leer `snap_refresh_token` de localStorage
2. Si existe → llamar `POST /auth/refresh` silenciosamente para obtener un nuevo access token
3. Si el refresh falla → limpiar localStorage y mostrar login
4. Si no hay refresh token → mostrar login directamente

### `api/client.ts` — fetch wrapper con interceptor

Responsabilidades:
- Agregar `Authorization: Bearer <token>` a cada request automáticamente
- Si recibe **401**: intentar `POST /auth/refresh` una vez
  - Si el refresh funciona → guardar nuevo access token → reintentar el request original
  - Si el refresh falla → limpiar localStorage + redirigir a `/login` (forced logout)
- Exportar funciones tipadas para cada endpoint: `loginUser()`, `registerUser()`, `refreshToken()`, `logoutUser()`

### `AuthContext.tsx` — estado global

Expone a toda la app:

```typescript
interface AuthContextValue {
  user: { userId: number; email: string; name: string; createdAt: string } | null
  isAuthenticated: boolean
  isLoading: boolean          // true mientras se hace el silent refresh inicial
  login(email: string, password: string): Promise<void>
  register(email: string, password: string, name: string): Promise<void>
  logout(): Promise<void>
}
```

**`isLoading`** es necesario para no mostrar el login brevemente mientras se hace el silent refresh al arrancar.

### `ProtectedRoute`

Componente wrapper que:
- Si `isLoading === true` → muestra spinner (evita flash de login)
- Si `isAuthenticated === false` → redirige a `/login`
- Si `isAuthenticated === true` → renderiza el componente hijo

### Rutas

| Ruta | Componente | Protegida |
|------|-----------|-----------|
| `/login` | `LoginPage` | No (redirige a `/dashboard` si ya está logueado) |
| `/register` | `RegisterPage` | No (redirige a `/dashboard` si ya está logueado) |
| `/dashboard` | `DashboardPage` (placeholder) | Sí |

### Formulario de Login

Campos:
- Email (type email, requerido)
- Password (type password, requerido)

Validaciones del lado cliente (antes de enviar):
- Email con formato válido
- Password no vacío

Estados del formulario:
- `idle` → formulario habilitado
- `loading` → botón deshabilitado + spinner
- `error` → mensaje de error visible (ej. "Credenciales inválidas")

Flujo de éxito:
1. Llamar `POST /auth/login`
2. Guardar `token`, `refreshToken` y datos del usuario en localStorage
3. Actualizar `AuthContext`
4. Redirigir a `/dashboard`

Errores a manejar:
- `400` → error de validación del servidor
- `401` → "Email o contraseña incorrectos"

### Formulario de Registro

Campos:
- Name (requerido)
- Email (type email, requerido)
- Password (type password, mínimo 8 caracteres)
- Confirm Password (type password, debe coincidir con Password)

Validaciones del lado cliente:
- Name no vacío
- Email con formato válido
- Password mínimo 8 caracteres
- Confirm Password igual a Password

`Confirm Password` es exclusivo del frontend — el backend no lo recibe.

Estados del formulario: igual que Login (`idle`, `loading`, `error`)

Flujo de éxito:
1. Llamar `POST /auth/register`
2. Guardar tokens y datos del usuario en localStorage
3. Actualizar `AuthContext`
4. Redirigir a `/dashboard`

Errores a manejar:
- `400` → mostrar mensaje del servidor (campo inválido)
- `409` → "Este email ya está registrado"

### Links de navegación entre formularios

- En LoginPage → "¿No tenés cuenta? Registrate" → `/register`
- En RegisterPage → "¿Ya tenés cuenta? Iniciá sesión" → `/login`

### DashboardPage (placeholder para Parte 1)

Muestra únicamente:
- "Bienvenido, {name}" con los datos del usuario del contexto
- Botón de logout que llama `POST /auth/logout` y redirige a `/login`

Esto confirma que la sesión funciona de punta a punta sin implementar el dashboard real.

### Configuración de CORS en Express

Para que el frontend (puerto 5173 de Vite) pueda hablar con el backend (puerto 3000), hay que agregar CORS al servidor Express:

```bash
npm install cors
npm install -D @types/cors
```

```typescript
// src/app.ts
import cors from 'cors'
app.use(cors({ origin: 'http://localhost:5173', credentials: true }))
```

### Criterios de completitud de la Parte 1

- [x] Proyecto Vite + React + TS + Tailwind inicializado en `frontend/`
- [x] `api/client.ts` con interceptor de refresh automático
- [x] `AuthContext` con silent refresh al arrancar
- [x] `ProtectedRoute` funcional
- [x] Formulario de login con validación y manejo de errores
- [x] Formulario de registro con validación y manejo de errores
- [x] Redirección correcta login↔register↔dashboard
- [x] DashboardPage placeholder con logout funcional
- [x] CORS configurado en Express

---

## Nota sobre el orden de partes 2, 3 y 4

El orden original (Dashboard → Listado → Creación) fue reordenado porque las partes 2 y 3
originales dependen de tener URLs en el sistema. Sin la funcionalidad de crear URLs primero,
el dashboard y el listado estarían vacíos sin datos reales para mostrar.

**Nuevo orden:**
- Parte 2 → Creación de URL (antes Parte 4)
- Parte 3 → Listado y gestión de URLs (antes Parte 3)
- Parte 4 → Dashboard analytics (antes Parte 2)

---

## Parte 2 — Creación de URL ✅ IMPLEMENTADA

### Objetivo

Formulario de creación de URL corta en una página dedicada (`/urls/new`). Al crear
exitosamente, la misma página muestra la URL corta generada con botón de copiar al
portapapeles y opción de crear otra.

### Opción elegida: Página dedicada `/urls/new`

Se eligió esta opción por sobre modal e inline dashboard por su menor complejidad,
fácil integración con Parte 3, y facilidad de testing. El usuario navega a `/urls/new`,
crea la URL, ve el resultado, y puede volver al dashboard o crear otra.

### Endpoint involucrado

- `POST /urls` — requiere `Authorization: Bearer <token>`, body `{ target: string }`

**Respuesta exitosa:**
```json
{
  "id": 1,
  "slug": "0yV6_w",
  "target": "https://example.com/long-path",
  "userId": 1,
  "createdAt": "2026-06-09T10:30:00"
}
```

### Interfaz `Url`

```typescript
interface Url {
  id: number
  slug: string
  target: string
  userId: number
  createdAt: string
}
```

### Estructura de archivos nuevos

```
frontend/src/
├── api/
│   └── client.ts          ← agregar createUrl()
├── components/
│   └── urls/
│       └── UrlCreateForm.tsx   ← formulario + pantalla de éxito
└── pages/
    └── UrlCreatePage.tsx       ← wrapper de la ruta
```

### Paso a paso de implementación

**Paso 1 — `api/client.ts`**
Agregar la interfaz `Url` y la función `createUrl(target: string): Promise<Url>` que
llama `POST /urls` via `apiFetch`.

**Paso 2 — `router/index.tsx`**
Agregar la ruta `/urls/new` como ruta protegida con `ProtectedRoute`.

**Paso 3 — `UrlCreateForm.tsx`**
Componente con:
- Campo `target` (URL destino) con validación de protocolo http/https
- `maxLength={2048}` en el input
- Estados: `idle` → `loading` → `success` | `error`
- En estado `success`: muestra la URL corta, botón copiar, botón "Crear otra"
- En estado `error`: muestra mensaje de error del servidor

**Paso 4 — `UrlCreatePage.tsx`**
Wrapper simple que renderiza `UrlCreateForm` con el layout consistente.

**Paso 5 — `DashboardPage.tsx`**
Agregar link de navegación "Crear URL" en el header para que el usuario pueda
llegar a `/urls/new`.

**Paso 6 — Tests**
- `client.test.ts` — agregar test de `createUrl()`: request correcto, manejo de errores
- `UrlCreateForm.test.tsx` — validaciones, estado loading, éxito con URL corta, errores del servidor

### Validaciones del formulario

**Lado cliente (antes de enviar):**
- URL no vacía
- URL debe comenzar con `http://` o `https://` (regex: `/^https?:\/\//i`)

**Errores del servidor a manejar:**
| Código | Mensaje mostrado |
|--------|-----------------|
| `400` | Mensaje literal del servidor |
| `401` | No debería ocurrir (ruta protegida), pero si pasa → redirect a `/login` via interceptor |
| `500` | "Error del servidor. Intentá más tarde" |

### Pantalla de éxito

Muestra:
- Mensaje "¡URL creada exitosamente!"
- La URL corta completa: `http://localhost:3000/{slug}` (clickeable con `target="_blank"` y `rel="noopener noreferrer"`)
- Botón "Copiar" que usa `navigator.clipboard.writeText()` con fallback si la API no está disponible
- Link "Crear otra URL" que resetea el estado del formulario a `idle`
- Link "Ir al Dashboard" para volver

### Seguridad contemplada

**1. XSS via `href` — CRÍTICO**
Antes de renderizar cualquier URL como atributo `href`, verificar que comience con
`http://` o `https://`. Si no cumple, usar `'#'` como fallback. El backend hoy no
valida protocolos, por lo que esta validación es necesaria en el frontend.
```
const safeHref = /^https?:\/\//i.test(url.target) ? url.target : '#'
```

**2. Validación de protocolo en el form**
El campo de entrada valida protocolo antes de enviar. Mejora UX (feedback inmediato)
y evita almacenar URLs con protocolos peligrosos (`javascript:`, `file://`, `ftp://`).

**3. Límite de longitud en input**
`maxLength={2048}` en el campo target. Evita el envío de URLs de tamaño excesivo.

**4. Clipboard API — fallback para HTTP**
`navigator.clipboard` solo funciona en HTTPS o localhost. En producción con HTTP puro
fallaría. Implementar detección: si la API no está disponible, mostrar la URL
seleccionada para que el usuario la copie manualmente.

**5. Links externos con `rel="noopener noreferrer"`**
Todo `<a target="_blank">` debe incluir este atributo para evitar tabnapping
(la página destino podría manipular `window.opener`).

### Notas de implementación (Parte 2)

**Decisión de clipboard:** `navigator.clipboard` en jsdom v29 es un getter no-configurable
en `Window.prototype`, por lo que `Object.defineProperty` y `vi.stubGlobal('navigator', ...)`
son ignorados silenciosamente. La solución correcta en tests es `vi.spyOn(navigator.clipboard, 'writeText')`.
Para testear el caso de fallo se mockea `writeText` para que rechace, lo que activa el `catch`
block del componente y muestra el texto de copia manual.

**Corrección de `??` vs `||`:** El mensaje de error del servidor usa `||` en lugar de `??`
porque `new Error()` genera `message = ''` (string vacío), y el operador nullish coalescing
`??` no trata `''` como falsy, retornando el string vacío en lugar del fallback.

### Criterios de completitud de la Parte 2

- [x] `createUrl()` agregado en `api/client.ts` con interfaz `Url`
- [x] Ruta `/urls/new` protegida en el router
- [x] `UrlCreateForm` con validación de protocolo
- [x] Estado de éxito con URL corta, botón copiar y "Crear otra"
- [x] Fallback de clipboard implementado (muestra texto para copia manual)
- [x] Links externos con `rel="noopener noreferrer"`
- [x] Link de navegación a `/urls/new` en el Dashboard
- [x] Tests de `createUrl()` en `client.test.ts`
- [x] Tests de `UrlCreateForm` (15 tests: rendering, validación, submission, éxito, clipboard)

---

## Parte 3 — Listado y gestión de URLs ✅ IMPLEMENTADA

### Objetivo

Página dedicada `/urls/mine` que muestra en una tabla todas las URLs creadas por el usuario
autenticado, con acciones de copiar el link corto y eliminar con confirmación modal.

### Endpoints involucrados

- `GET /urls/mine` — lista las URLs del usuario autenticado
- `DELETE /urls/:slug` — elimina una URL propia (requiere auth)

### Decisiones de diseño

| Decisión | Opción elegida | Alternativas descartadas |
|----------|---------------|--------------------------|
| Ubicación de la lista | Página separada `/urls/mine` | Lista embebida en Dashboard, redirección post-creación |
| Formato visual | Tabla | Cards, tabla con tooltip |
| Confirmación de borrado | Modal de confirmación | Confirm inline, `window.confirm()` |
| Navegación post-creación | Botón "Ver mis URLs" en pantalla de éxito | Redirección automática |

**Por qué página separada:** mantiene el Dashboard limpio para los gráficos analytics de
la Parte 4, y la tabla tiene sentido como vista independiente con su propia URL navigable.

**Por qué modal:** UX estándar para acciones destructivas irreversibles. El confirm inline
puede pasar desapercibido; `window.confirm()` bloquea el browser y es difícil de testear.

**Por qué "Ver mis URLs" en éxito:** el usuario ya construyó el hábito de ver la confirmación
de la Parte 2. Agregar un link es suficiente sin forzar una redirección que quita control.

### Estructura de archivos nuevos y modificados

```
frontend/src/
├── api/
│   └── client.ts                      ← agregar getUserUrls() y deleteUrl()
├── components/
│   └── urls/
│       ├── UrlCreateForm.tsx           ← agregar botón "Ver mis URLs" en pantalla de éxito
│       ├── UrlList.tsx                 ← tabla de URLs con botones de acción (NUEVO)
│       └── DeleteModal.tsx             ← modal de confirmación de borrado (NUEVO)
├── pages/
│   └── UrlListPage.tsx                 ← wrapper de la ruta /urls/mine (NUEVO)
└── router/
    └── index.tsx                       ← registrar ruta /urls/mine protegida
```

### Paso a paso de implementación

**Paso 1 — `api/client.ts`**

Agregar dos funciones:
- `getUserUrls(): Promise<Url[]>` → `GET /urls/mine` via `apiFetch`
- `deleteUrl(slug: string): Promise<void>` → `DELETE /urls/:slug` via `apiFetch`

**Paso 2 — `router/index.tsx`**

Registrar `/urls/mine` como ruta protegida con `ProtectedRoute` apuntando a `UrlListPage`.

**Paso 3 — `DeleteModal.tsx`**

Modal reutilizable que recibe:
```typescript
interface DeleteModalProps {
  slug: string           // para mostrar la URL corta en el mensaje
  onConfirm(): void      // callback al confirmar
  onCancel(): void       // callback al cancelar
  isDeleting: boolean    // deshabilita botones mientras el request está en vuelo
}
```

Estructura visual:
```
┌─────────────────────────────────┐
│  Eliminar URL                   │
│                                 │
│  ¿Seguro que querés eliminar    │
│  esta URL?                      │
│                                 │
│  localhost:3000/{slug}          │  ← slug en texto, no link
│                                 │
│       [Cancelar]  [Eliminar]    │  ← Eliminar en rojo, se deshabilita al confirmar
└─────────────────────────────────┘
```

El modal debe estar montado sobre el contenido principal (overlay con fondo semi-transparente).
No usa librerías externas — se implementa con un `<div>` absoluto sobre el layout.

**Paso 4 — `UrlList.tsx`**

Componente que recibe `urls: Url[]` y renderiza la tabla:

```typescript
interface UrlListProps {
  urls: Url[]
  onDelete(slug: string): void   // notifica al padre cuando se confirma un borrado
}
```

Columnas de la tabla:
| URL corta | Destino | Fecha | Acciones |
|-----------|---------|-------|----------|
| `localhost:3000/abc123` (link) | `https://...` (truncado a ~40 chars) | `09/06/2026` | [Copiar] [Eliminar] |

Comportamiento del botón **Copiar**: idéntico al de la Parte 2 — `vi.spyOn` en tests,
misma lógica de fallback si `writeText` falla.

Comportamiento del botón **Eliminar**: abre el `DeleteModal` para esa fila específica.
Solo un modal puede estar abierto a la vez — se controla con el slug de la URL seleccionada
(`selectedSlug: string | null`).

Estado cuando la lista está vacía: mostrar mensaje "Todavía no creaste ninguna URL" con
link a `/urls/new`.

**Paso 5 — `UrlListPage.tsx`**

Wrapper de la ruta con el mismo header que `UrlCreatePage` (consistencia visual). Responsable de:
1. Llamar `getUserUrls()` al montar la página
2. Manejar los estados: `loading` (spinner) / `error` (mensaje) / `loaded` (renderiza `UrlList`)
3. Recibir el callback `onDelete` y ejecutar `deleteUrl(slug)`, luego actualizar la lista local

El estado de la lista se gestiona localmente en `UrlListPage` con `useState<Url[]>`.
Tras un borrado exitoso se filtra el item eliminado del array local sin re-fetchar.

**Paso 6 — `UrlCreateForm.tsx` (modificación)**

En la pantalla de éxito (estado `success`), agregar debajo del botón "Crear otra URL":

```tsx
<Link to="/urls/mine" className="...">
  Ver mis URLs
</Link>
```

**Paso 7 — Tests**

- `client.test.ts` — tests de `getUserUrls()` y `deleteUrl()`
- `DeleteModal.test.tsx` — rendering, callback onConfirm, callback onCancel, estado isDeleting
- `UrlList.test.tsx` — rendering con datos, rendering vacío, botón copiar, apertura del modal, confirmación de borrado

### Flujo completo del usuario (Parte 3)

```
/urls/new  →  [crear URL]  →  pantalla de éxito
                                  ↓
                          [Ver mis URLs]
                                  ↓
                            /urls/mine
                          ┌─────────────────────────────┐
                          │ URL corta │ Destino │ Acciones│
                          │ snap/abc  │ https://│ 📋 🗑️   │
                          │ snap/xyz  │ https://│ 📋 🗑️   │
                          └─────────────────────────────┘
                                  ↓ [🗑️]
                          ┌──────────────────┐
                          │ ¿Eliminar URL?   │
                          │ [Cancelar][🗑️OK] │
                          └──────────────────┘
                                  ↓ [confirmar]
                          fila desaparece de la tabla
```

### Seguridad contemplada

**URL corta como link:** aplicar el mismo `safeHref` de la Parte 2 — verificar que
comience con `http://` o `https://` antes de usar como `href`.

**Destino truncado:** mostrar los primeros ~40 caracteres del target en la tabla.
No renderizar como HTML — solo como texto dentro de `<td>`.

**Botón Eliminar deshabilitado durante el request:** evita doble-borrado si el usuario
hace clic dos veces antes de que el servidor responda.

### Criterios de completitud de la Parte 3

- [x] `getUserUrls()` y `deleteUrl()` en `api/client.ts`
- [x] Ruta `/urls/mine` protegida en el router
- [x] `DeleteModal` con overlay, mensaje con slug, botones cancelar/confirmar, estado isDeleting
- [x] `UrlList` con tabla, botón copiar, botón eliminar que abre modal
- [x] Estado vacío en `UrlList` con link a `/urls/new`
- [x] `UrlListPage` con carga inicial, spinner, manejo de errores y actualización local post-borrado
- [x] Botón "Ver mis URLs" en pantalla de éxito de `UrlCreateForm`
- [x] Tests de `getUserUrls()` y `deleteUrl()` en `client.test.ts`
- [x] Tests de `DeleteModal`
- [x] Tests de `UrlList`

---

## Parte 4 — Dashboard analytics ✅ IMPLEMENTADA

### Objetivo

Dashboard analítico completo en `/dashboard` con 4 tarjetas de totales, selector de período y gráfico de barras de clicks por día usando **Recharts**.

### Librería elegida: Recharts

Se eligió Recharts sobre alternativas (Chart.js, implementación nativa SVG) por su API declarativa basada en componentes React, integración natural con TypeScript y tamaño razonable (~90kb gzip). Se instala en `frontend/` con:

```bash
npm install recharts
```

### Endpoint involucrado

- `GET /dashboard?days=N` — requiere `Authorization: Bearer <token>`, acepta `days` entre 1 y 90 (default 30)

### Tipos nuevos en `api/client.ts`

```typescript
interface DashboardTotals {
  urls: number
  clicks: number
  urlsThisMonth: number
  clicksThisMonth: number
}

interface ClicksPerDay {
  date: string   // "YYYY-MM-DD"
  clicks: number
}

interface DashboardData {
  totals: DashboardTotals
  clicksPerDay: ClicksPerDay[]
  period: { days: number; from: string; to: string }
}
```

Función agregada:
```typescript
getDashboardData(days: number): Promise<DashboardData>
// → GET /dashboard?days={days}
```

### Estructura de archivos modificados

```
frontend/src/
├── api/
│   └── client.ts              ← agregar DashboardData, DashboardTotals, ClicksPerDay, getDashboardData()
└── pages/
    └── DashboardPage.tsx      ← reescritura completa (reemplaza el placeholder)
```

### Componentes del DashboardPage

**Header:**
- Link "Acortar URL" → `/urls/new`
- Link "Mis URLs" → `/urls/mine`
- Botón "Cerrar sesión"

**Cuerpo (cuando `status === 'loaded'`):**

1. **4 tarjetas de totales** en grid 2×2 (sm: 4×1):
   - Total URLs
   - Total clicks
   - URLs este mes
   - Clicks este mes

2. **Selector de período** — 3 botones con `aria-pressed`:
   - 7 días / 30 días (activo por defecto) / 90 días
   - Al cambiar el período se vuelve a hacer fetch con el nuevo valor

3. **Gráfico de barras (Recharts):**
   - `<ResponsiveContainer width="100%" height={240}>`
   - `<BarChart data={clicksPerDay}>`
   - Eje X con fechas formateadas como `dd/mm` (función `formatDate`)
   - Eje Y sin decimales
   - `<CartesianGrid>` horizontal, `<Tooltip>` con label "Fecha:"
   - `<Bar dataKey="clicks" fill="#2563eb">`

**Estados de la página:**
- `loading` → spinner (`role="status" aria-label="Cargando"`)
- `error` → alerta (`role="alert"`) con el mensaje del servidor o fallback "Error al cargar el dashboard"
- `loaded` → tarjetas + selector + gráfico

### Testing — estrategia para Recharts

Recharts renderiza SVG complejo que jsdom no maneja correctamente. Se usa un mock de módulo completo:

```typescript
vi.mock('recharts', () => ({
  BarChart: ({ children }) => <div data-testid="bar-chart">{children}</div>,
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  ResponsiveContainer: ({ children }) => <div>{children}</div>,
}))
```

Esto permite testear la lógica de la página (fetching, estados, selector de período, logout) sin depender del renderizado SVG.

### Navegación completa entre páginas (post Parte 4)

Todos los headers tienen navegación cruzada — el usuario nunca queda atrapado en una página:

| Página | Header: links disponibles |
|--------|--------------------------|
| `/dashboard` | Acortar URL · Mis URLs · Cerrar sesión |
| `/urls/new` | Dashboard · Mis URLs · Cerrar sesión |
| `/urls/mine` | Dashboard · Acortar URL · Cerrar sesión |

### Criterios de completitud de la Parte 4

- [x] `recharts` instalado en `frontend/`
- [x] Interfaces `DashboardData`, `DashboardTotals`, `ClicksPerDay` en `api/client.ts`
- [x] `getDashboardData(days)` en `api/client.ts`
- [x] `DashboardPage` reescrito con header de navegación, 4 tarjetas, selector de período y gráfico de barras
- [x] Estados loading / error / loaded con roles ARIA correctos
- [x] Selector de período con `aria-pressed` y re-fetch al cambiar
- [x] Links de navegación agregados en `UrlCreatePage` y `UrlListPage`
- [x] Tests de `getDashboardData()` en `client.test.ts` (4 tests)
- [x] Tests de `DashboardPage` en `DashboardPage.test.tsx` (14 tests: loading, error, tarjetas, gráfico, período, header, logout)

### Totales de tests al finalizar la Parte 4

| Suite | Tests |
|-------|-------|
| `api/client.test.ts` | 27 |
| `context/AuthContext.test.tsx` | 8 |
| `components/auth/LoginForm.test.tsx` | 8 |
| `components/auth/RegisterForm.test.tsx` | 8 |
| `components/urls/UrlCreateForm.test.tsx` | 15 |
| `components/urls/DeleteModal.test.tsx` | 6 |
| `components/urls/UrlList.test.tsx` | 13 |
| `pages/DashboardPage.test.tsx` | 14 |
| `router/index.test.tsx` | 3 |
| **Total** | **110** |
