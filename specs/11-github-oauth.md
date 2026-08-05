# SPEC 11 — GitHub OAuth para login/registro

> **Estado:** Approved
> **Depende de:** [[03-supabase-backend]] — reutiliza `signInWithGoogle` como patrón (`app/auth/actions.ts`), el mismo `/auth/callback` (`app/auth/callback/route.ts`), y el trigger `handle_new_user()` (`supabase/migrations/0002_functions.sql`).
> **Fecha:** 2026-08-05
> **Objetivo:** Cablear el botón "▣ GITHUB" (hoy decorativo en `app/auth/page.tsx`) a un flujo real de OAuth con GitHub, calcando el patrón ya existente de `signInWithGoogle`, y usar el username real de GitHub en vez del local-part del email.

## Por qué existe esta spec

Spec 03 dejó explícitamente "OAuth GitHub" fuera de alcance ("el botón `▣ GITHUB` queda decorativo"). El botón ya existe en la UI desde entonces, sin acción. Esta spec cierra esa deuda cableándolo con el mismo patrón que Google, sin reabrir el resto de las cosas que spec 03 dejó pendientes (recuperación de contraseña, perfil, modo invitado — cada una en su propia spec).

## Alcance

**Dentro:**

- Server Action `signInWithGithub` en `app/auth/actions.ts`, calcando `signInWithGoogle` línea por línea salvo `provider: "github"` (mismo `redirectTo` a `/auth/callback`, mismo manejo de error con `redirect("/auth")`).
- Botón "▣ GITHUB" en `app/auth/page.tsx` envuelto en su propio `<form action={signInWithGithubAction}>`, mismo patrón visual que el botón de Google — deja de ser `<button type="button">` decorativo.
- Migración `supabase/migrations/0010_github_username.sql`: actualiza `handle_new_user()` para revisar también `raw_user_meta_data->>'user_name'` (el campo que puebla el provider de GitHub de Supabase) antes de caer al local-part del email. Orden de prioridad: `username` (signup por email) → `user_name` (GitHub) → local-part del email.
- Reutiliza `/auth/callback` (`app/auth/callback/route.ts`) sin cambios: ya intercambia `code` por sesión y redirige a `/juegos`, sin importar el provider.
- Vinculación automática de cuentas por email coincidente: comportamiento nativo de Supabase Auth, sin código adicional. Se documenta como decisión, no se implementa lógica de detección de conflicto.

**Fuera de alcance (para specs futuras):**

- Crear la GitHub OAuth App y configurar Client ID/Secret en el dashboard de Supabase — trabajo manual fuera del código, igual que Google en spec 03.
- Recuperación de contraseña, página de perfil (`/perfil`), modo invitado funcional — cada uno en su propia spec.
- Mostrar el avatar de GitHub en la UI (Nav, HUD). Spec 03 no expone avatar hoy; agregarlo es una decisión de diseño nueva.
- Mensajes de error específicos por provider (ej. distinguir "email ya registrado con Google" de "GitHub OAuth falló"). Se mantiene el mismo redirect silencioso a `/auth` que ya usa Google.
- Pantalla de "cuentas conectadas" para ver o desvincular identidades.

## Modelo de datos

No se agregan tablas. Se modifica una función existente:

```sql
-- reemplaza el cuerpo de handle_new_user(): agrega 'user_name' (GitHub) como
-- segunda prioridad, entre el username de signup por email y el fallback de email.
insert into public.profiles (id, username)
values (
  new.id,
  coalesce(
    new.raw_user_meta_data ->> 'username',
    new.raw_user_meta_data ->> 'user_name',
    split_part(new.email, '@', 1)
  )
);
```

Sin cambios a `profiles`, `games`, `scores`, RLS ni vistas.

## Plan de implementación

1. Migración `0010_github_username.sql`: `create or replace function public.handle_new_user()` con la nueva prioridad de `coalesce`. Prueba: revisar la función con `execute_sql` confirma el nuevo orden; `get_advisors` de tipo `security` no reporta hallazgos nuevos.
2. Prerrequisito manual (fuera de código): crear GitHub OAuth App (GitHub Developer Settings) con callback URL `<supabase-project>.supabase.co/auth/v1/callback`, y cargar Client ID/Secret en el dashboard de Supabase (Authentication → Providers → GitHub). Prueba: el provider aparece habilitado en el dashboard.
3. `signInWithGithub` en `app/auth/actions.ts`, calcando `signInWithGoogle`. Prueba: `npx tsc --noEmit` sin errores.
4. Envolver el botón "▣ GITHUB" de `app/auth/page.tsx` en `<form action={signInWithGithubAction}>`, mismo patrón que el botón de Google. Prueba: `npm run build` y `npm run lint` sin errores; el botón no cambia de layout.
5. Verificación de punta a punta: click en GITHUB → autorizar en GitHub → redirige a `/juegos` con sesión iniciada; `profiles.username` de la fila nueva coincide con el username real de GitHub (no con el local-part del email si difieren). Repetir con un email que ya tenga cuenta por password, para confirmar que Supabase vincula la identidad al mismo `auth.users` en vez de duplicar la fila.

## Criterios de aceptación

- [ ] `npm run build`, `npm run lint` y `npx tsc --noEmit` pasan sin errores.
- [ ] `get_advisors` de tipo `security` no reporta hallazgos nuevos tras la migración.
- [ ] El botón "▣ GITHUB" en `/auth` ya no es decorativo: al hacer click redirige al flujo de autorización de GitHub.
- [ ] Autorizar la app en GitHub redirige a `/auth/callback` y luego a `/juegos` con sesión iniciada.
- [ ] Una cuenta nueva creada vía GitHub obtiene una fila en `profiles` cuyo `username` es el username real de GitHub, no el local-part del email, cuando ambos difieren.
- [ ] Si el usuario cancela/deniega la autorización en GitHub, la app redirige de vuelta a `/auth` sin sesión iniciada y sin error no controlado.
- [ ] Iniciar sesión con GitHub usando un email que ya tiene cuenta por password no crea una segunda fila en `profiles`; ambas identidades quedan vinculadas al mismo `auth.users.id`.
- [ ] El login por email/contraseña y por Google (spec 03) siguen funcionando exactamente igual que antes.

## Decisiones tomadas y descartadas

- **Sí:** calcar `signInWithGoogle` línea por línea salvo el provider. Razón: cero divergencia de comportamiento entre providers OAuth; ya validado en producción por spec 03.
- **Sí:** usar el `user_name` real de GitHub como username, con prioridad entre el username de signup por email y el fallback de local-part de email. Razón: decisión explícita del usuario — da usernames más reconocibles que un local-part de email potencialmente genérico.
- **Sí:** dejar la vinculación de cuentas por email coincidente en el comportamiento default de Supabase Auth, sin lógica custom de detección/bloqueo. Razón: decisión explícita del usuario — evita trabajo adicional sin valor claro sobre el comportamiento nativo.
- **Sí:** mismo manejo de error que Google — redirect silencioso a `/auth` sin mensaje específico por provider. Razón: decisión explícita del usuario — calcar el patrón existente en vez de rediseñar la sección social.
- **No:** pantalla de "cuentas conectadas" para desvincular identidades. Razón: no fue pedido; decisión de producto nueva, fuera de esta spec.
- **No:** mostrar avatar de GitHub en Nav/HUD. Razón: spec 03 no expone avatar hoy; decisión de diseño nueva, no de auth.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| GitHub OAuth no funciona hasta crear la OAuth App en GitHub y cargar Client ID/Secret en el dashboard de Supabase — trabajo manual fuera del código. | Declarado como prerrequisito explícito en el paso 2 del plan. Si no está configurado, el botón devuelve un error de Supabase; el resto de la spec (email/password, Google) se verifica igual. |
| Si Supabase no puebla `user_name` en `raw_user_meta_data` para alguna cuenta de GitHub (poco común pero posible), el `coalesce` cae al local-part del email sin romper nada. | El orden del `coalesce` ya contempla ese caso: `username` → `user_name` → local-part del email. No requiere manejo de excepción adicional. |
| Vincular automáticamente identidades por email coincidente (comportamiento default de Supabase) podría sorprender a un usuario que no esperaba que su cuenta de password y su cuenta de GitHub fueran "la misma". | Aceptado como decisión explícita del usuario. Si llega a importar, se resuelve con una pantalla de gestión de identidades en una spec posterior. |

## Qué **no** está en esta spec

- Crear/configurar la GitHub OAuth App (trabajo manual).
- Recuperación de contraseña, página de perfil, modo invitado funcional.
- Avatar de GitHub en la UI.
- Mensajes de error específicos por provider.
- Pantalla de "cuentas conectadas".

Cada uno, si se implementa, va en su propia spec.
