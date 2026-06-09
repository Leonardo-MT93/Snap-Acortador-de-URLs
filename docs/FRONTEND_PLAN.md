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
│   │   └── client.ts          ← fetch wrapper + interceptor de refresh automático
│   ├── context/
│   │   └── AuthContext.tsx    ← estado global de sesión
│   ├── pages/
│   │   ├── LoginPage.tsx
│   │   ├── RegisterPage.tsx
│   │   └── DashboardPage.tsx  ← placeholder hasta Parte 2
│   ├── components/
│   │   └── auth/
│   │       ├── LoginForm.tsx
│   │       └── RegisterForm.tsx
│   ├── router/
│   │   └── index.tsx          ← React Router + ProtectedRoute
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

## Parte 1 — Login y Registro ✅ PLANIFICADA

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

- [ ] Proyecto Vite + React + TS + Tailwind inicializado en `frontend/`
- [ ] `api/client.ts` con interceptor de refresh automático
- [ ] `AuthContext` con silent refresh al arrancar
- [ ] `ProtectedRoute` funcional
- [ ] Formulario de login con validación y manejo de errores
- [ ] Formulario de registro con validación y manejo de errores
- [ ] Redirección correcta login↔register↔dashboard
- [ ] DashboardPage placeholder con logout funcional
- [ ] CORS configurado en Express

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

## Parte 2 — Creación de URL ✅ PLANIFICADA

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

### Criterios de completitud de la Parte 2

- [ ] `createUrl()` agregado en `api/client.ts` con interfaz `Url`
- [ ] Ruta `/urls/new` protegida en el router
- [ ] `UrlCreateForm` con validación de protocolo y `maxLength`
- [ ] Estado de éxito con URL corta, botón copiar y "Crear otra"
- [ ] Fallback de clipboard implementado
- [ ] Links externos con `rel="noopener noreferrer"`
- [ ] Link de navegación a `/urls/new` en el Dashboard
- [ ] Tests de `createUrl()` en `client.test.ts`
- [ ] Tests de `UrlCreateForm`

---

## Parte 3 — Listado y gestión de URLs ⏳ PENDIENTE DE PLANIFICACIÓN

Endpoints involucrados:
- `GET /urls/mine`
- `DELETE /urls/:slug`

Pendiente definir: componentes, acciones de copia del link corto, confirmación de borrado.

---

## Parte 4 — Dashboard analytics ⏳ PENDIENTE DE PLANIFICACIÓN

Endpoints involucrados:
- `GET /dashboard?days=30`

Pendiente definir: componentes, librería de gráficos, selector de período.
