# Carpeta `sql/` — Schema de Supabase por dominios

El schema está dividido en archivos numerados por dominio, en lugar de un
único `supabase-schema.sql` gigante. Así cada cambio es pequeño, revisable y
se puede subir solo el archivo afectado desde el SQL Editor de Supabase.

Todos los archivos son **idempotentes**: se pueden re-ejecutar sin romper nada
(`IF NOT EXISTS`, `CREATE OR REPLACE`, `DROP ... IF EXISTS` antes de cada
`CREATE POLICY`, `DO $$ ... EXCEPTION`).

---

## Orden de ejecución

Los archivos **dependen entre sí** — ejecútalos en orden numérico.

| # | Archivo | Contenido | Efecto |
|---|---------|-----------|---------|
| 000 | `000_Reglas.sql` | Permisos base, helper `is_admin()`, limpieza de `user_profiles` | ⚠️ borra `user_profiles` **solo si está vacía** |
| 001 | `001_Usuarios.sql` | Tabla `profiles`, triggers de perfil y anti-escalación | crea tabla |
| 002 | `002_Contenido.sql` | Tabla `content` + datos iniciales | crea tabla + 12 filas base |
| 003 | `003_Moods.sql` | Estados de ánimo diarios (Sentimientos) | crea tabla |
| 004 | `004_Actividad.sql` | `activity_log`, `analytics_visits`, `analytics_events`, `admin_actions` | crea tablas |
| 005 | `005_Progreso.sql` | Progreso por usuario (`user_progress`) | crea tabla |
| 006 | `006_Storage.sql` | Buckets públicos + políticas de Storage | crea buckets |
| 007 | `007_Juegos.sql` | Multijugador: salas, invitaciones, RPCs | crea tablas + funciones |
| 008 | `008_Playlists.sql` | Playlists de música | crea tabla |
| 009 | `009_avatares_invitaciones.sql` | Avatares e invitaciones por token | migraciones |
| 010 | `010_revanchas.sql` | Solicitudes de revancha | migraciones |
| 011 | `011_limpieza_partidas.sql` | Limpieza de partidas caducadas | migraciones |
| 012 | `012_juegos_online.sql` | Estado online de los juegos | migraciones |
| 013 | `013_escuchar_juntos.sql` | Sesiones de escuchar juntos | migraciones |
| 014 | `014_carrera_online.sql` | Carrera online | migraciones |
| 015 | `015_borrado_usuarios.sql` | Policies de borrado (admin) | policies |
| 016 | `016_aislamiento_playlists.sql` | Aislamiento real de playlists entre usuarios | policies |
| **017** | `017_enabled_autoritativo.sql` | **`enabled` como fuente de verdad en servidor** | 🔴 seguridad |
| **018** | `018_push_subscriptions.sql` | **Suscripciones de push en tabla propia con RLS** | 🔴 seguridad |
| **019** | `019_aislamiento_verificado.sql` | **Aislamiento comprobado con las dos cuentas reales** | 🔴 seguridad |
| **020** | `020_policies_permisivas.sql` | **Cierra las políticas `USING (true)` que dejó 016 sin aplicarse** | 🔴 seguridad |
| 021 | `021_moods_realtime.sql` | `moods` entra en la publicación de Realtime | migración |
| 022 | `022_push_reminders.sql` | Recordatorios programados (`push_reminders`) y su historial de envíos (`push_logs`) | crea tablas |
| 023 | `023_notification_prefs.sql` | Preferencias de avisos por persona: qué tipos quiere y su horario de silencio | crea tabla |
| 024 | `024_admin_alerts.sql` | Avisos del admin (ánimo, cambios, notas de Mal Día, técnicos) en columnas propias de `notification_prefs` | añade columnas |
| 025 | `025_push_log_delivery.sql` | Acuse de entrega por dispositivo: `delivery_id` y `delivered_at` en `push_logs`, con `CHECK` del estado | añade columnas |
| **026** | `026_rls_hardening.sql` | **Cierra la escalada por INSERT en `profiles`, el listado anónimo de Storage y los privilegios sobrantes** | 🔴 seguridad |
| **027** | `027_ciclo_menstrual.sql` | **Seguimiento menstrual: `cycle_settings`, `cycle_periods`, `cycle_daily_logs`, `cycle_sharing` + vista de pareja filtrada por campo** | 🔴 seguridad / tablas nuevas |
| 028 | `028_avisos_ciclo.sql` | Interruptor `admin_cycle`: avisos del ciclo hacia el admin (menstruación, día con síntomas, permiso de compartir) | añade columna |
| 031 | `031_pareja_portada.sql` | Fotos compartidas de «días juntos»: columna `data` en `couples` y permiso de actualización para la pareja | añade columna + policy |
| 033 | `033_datos_compartidos_de_pareja.sql` | Lectura compartida de ánimos y ciclo, conservando escritura y borrado propios y limitando la lectura a dos perfiles activos | funciones + policies; requiere prueba con ambas cuentas |
| **034** | `034_agenda_tamp.sql` | **Calendario compartido, sorpresas privadas y registro de Mal Día en `tamp_entries`: RLS por pareja y sorpresas visibles solo para su autor** | 🔴 privacidad / tabla nueva |
| 035 | `035_sorpresas_regalos.sql` | Presupuesto, enlace de compra y foto en las sorpresas: tres columnas, sus GRANT y un CHECK que las limita a `kind='surprise'` | añade columnas |
| **036** | `036_tamp_media.sql` | Metadatos de archivos de Tamp y RLS por pareja; los binarios se entregan desde Cloudinary autenticado | tabla nueva |
| **040** | `040_lugares_compartidos.sql` | Lugares compartidos, estado de geocerca por persona y cola de avisos de entrada y salida | tablas + RPC segura |
| **041** | `041_notification_prefs_delete_owner.sql` | Limita el borrado de preferencias al dueño de la cuenta | corrige policy |
| **042** | `042_tmdb_rate_limit.sql` | Contador atómico por usuario para limitar TMDB entre instancias serverless | tabla + RPC privada |
| **043** | `043_geofence_radius_accuracy.sql` | Respeta el radio elegido al llegar a un sitio y conserva tolerancia GPS solo al salir | reemplaza RPC |
| **044** | `044_scope_place_events_to_current_couple.sql` | Evita que eventos de geocerca pendientes crucen un cambio de pareja | actualiza RPCs privadas |
| **045** | `045_reliable_geofence_accuracy.sql` | Descarta lecturas imprecisas y exige certeza GPS al entrar en un sitio | actualiza RPC privada |
| **046** | `046_sorpresas_organizador_privado.sql` | **Organizador de Mis sorpresas: personas privadas por usuario, regalos ligados a personas propias, campos de ocasión/tienda/precio real/archivo y presupuesto mensual por cuenta** | 🔴 privacidad / columnas + tabla nueva |
| 048 | `048_checkin_sueno.sql` | Check-in diario de sueño en `cycle_daily_logs`; el RPC de pareja lo devuelve solo cuando Princesa autoriza `sleep_quality` | añade marcador + actualiza RPC |
| **049** | `049_cycle_partner_minimized_snapshot.sql` | Reduce la respuesta del resumen de pareja a datos derivados y campos autorizados; las fechas originales solo salen con permiso `period`. Añade consentimiento independiente para avisos del ciclo, apagado por defecto | actualiza RPC + añade columna |
| **053** | `053_planes.sql` | Colección compartida de Planes y categorías personalizables, con estados, programación, enlaces y referencias de recuerdos | crea tablas + RLS; pendiente de aplicar |
| **054** | `054_calendario_horarios.sql` | Horarios personales/compartidos, temporadas, excepciones y disponibilidad con RPC de detalle seguro | crea tablas + RLS; pendiente de aplicar |
| **050** | `050_location_fix_order.sql` | Evita que un latido con GPS antiguo sobrescriba una posición más reciente en `couple_locations`; conserva batería, red y hora de envío | trigger BEFORE UPDATE |
| **052** | `052_recorridos_compartidos.sql` | Recorridos automáticos compartidos, puntos precisos, cola de publicación y control de notificaciones duplicadas | tabla + RLS; pendiente de aplicar |

---

## Aplicar sobre una base que YA tiene datos

**No ejecutes `000` a ciegas sobre producción.** Es el único archivo con
efecto destructivo (`DROP TABLE … CASCADE`), y solo actúa si `user_profiles`
existe **y está vacía**: si tiene filas, avisa con un `WARNING` y no hace
nada. Aun así, en una base viva lo razonable es **omitir 000–016** (ya están
aplicados) y subir solo lo nuevo:

Para activar los lugares y las alertas de llegada y salida, aplica también
`040_lugares_compartidos.sql` después de `029_pareja_ubicacion.sql` y
`030_inicializar_pareja_actual.sql`.

Aplica también `041_notification_prefs_delete_owner.sql` para cerrar el permiso
de borrado de preferencias que la 023 había dejado a los administradores.

Aplica `042_tmdb_rate_limit.sql` antes de publicar la nueva versión de la API
TMDB; la función usa `service_role` y guarda solo un contador temporal por usuario.

Aplica `043_geofence_radius_accuracy.sql` si ya activaste los lugares de la
040. Corrige los radios de entrada: antes se sumaba un margen GPS al llegar, lo
que podía avisar fuera del radio configurado. La tolerancia se mantiene solo al
salir para evitar duplicados por oscilaciones pequeñas de la ubicación.

Aplica `044_scope_place_events_to_current_couple.sql` antes de publicar la API
actualizada. La llamada de la API ahora incluye el id de la pareja y la función
rechaza eventos pendientes que no pertenezcan a la membresía actual; la función
de finalización también limita los cambios a ese id de pareja.

Aplica `050_location_fix_order.sql` después de `029_pareja_ubicacion.sql`. Protege la fila compartida cuando web y Android escriben a la vez y un latido nativo llega con un GPS anterior al ya guardado; no recupera posiciones retiradas ni cambia RLS, permisos o preferencias.

Aplica `045_reliable_geofence_accuracy.sql` después de la 044. Las geocercas
ignoran lecturas sin precisión o con error superior a 100 m; para avisar de una
llegada, el margen de precisión completo debe quedar dentro del radio elegido.
La tolerancia existente al salir mantiene la estabilidad frente a pequeños
saltos del GPS.

1. `017_enabled_autoritativo.sql` — no toca datos, solo funciones,
   políticas y un `UPDATE` que marca `enabled = false` donde el admin ya
   lo había puesto a `false` en el panel. Es reversible con
   `UPDATE public.profiles SET enabled = true`.
2. `018_push_subscriptions.sql` — **copia antes de borrar**: hace una copia
   del JSON original en `push_subscriptions_legacy_backup` y solo elimina la
   fila de `content` si el número de suscripciones copiadas coincide con el
   original. Si algo no cuadra, deja la fila antigua intacta.
3. `019_aislamiento_verificado.sql` — corrige lo que se detectó al entrar de
   verdad con las dos cuentas. No toca datos: borra las políticas sobrantes
   de `moods` (había una permisiva que anulaba el aislamiento), recrea las
   cuatro correctas y devuelve a `service_role` el permiso sobre
   `push_subscriptions`, sin el cual `api/push.js` no podía funcionar. Al
   final trae una consulta de auditoría de solo lectura: **pégale el
   resultado** para revisar el resto de políticas a mano.
4. `020_policies_permisivas.sql` — resultado de esa auditoría. `playlists`
   seguía con `read_all`, `write_all`, `update_all` y `delete_all`
   permisivas (`USING (true)`), heredadas de `sql/016`, **que nunca se
   aplicó a esta base de datos**. Cualquier cuenta autenticada podía
   leer, modificar y borrar playlists ajenas. También elimina las
   políticas `*_insert_all` de telemetría, que anulaban las `*_insert_own`.
   **No apliques 016**: es anterior a 017/018 y revertiría el
   endurecimiento de `role` y `enabled`. 020 es quirúrgica, solo toca
   políticas.
5. `021_moods_realtime.sql` y `022_push_reminders.sql` — ninguna toca datos
   existentes: la primera mete `moods` en la publicación de Realtime (sin
   ella la app sigue avisando, con 25 s de retraso) y la segunda crea las
   dos tablas nuevas de recordatorios. `022` **no** programa nada por sí
   sola: el disparador periódico (Supabase pg_cron) se activa a mano
   porque necesita la URL de producción y el `CRON_SECRET`, y está
   explicado en [`../SUPABASE-SETUP.md`](../SUPABASE-SETUP.md) §4.
6. `023_notification_prefs.sql` — crea la tabla de preferencias. Tampoco
   toca datos: la app funciona antes y después (el cliente cae a
   localStorage y el servidor, sin fila, entrega como antes). Lo que cambia
   cuando está aplicada es que un aviso del servidor respeta el tipo apagado
   y el horario de silencio de cada persona.
7. `024_admin_alerts.sql` — añade cuatro columnas a `notification_prefs`, con
   `TRUE` por defecto. Tampoco toca datos: sin ellas la API entrega igual
   (la lectura falla y el reparto asume que todo el mundo quiere recibir),
   pero el admin no puede apagar los avisos de ánimo, cambios, notas ni los
   técnicos. No reescribe políticas: las de 023 son por fila y ya lo cubren.
8. `025_push_log_delivery.sql` — añade `delivery_id` y `delivered_at` a
   `push_logs` más un `CHECK` (NOT VALID) de los estados. Tampoco toca datos:
   sin ella el envío funciona igual y el acuse responde **503** con la
   instrucción, así que el historial se queda en «enviado» — que es la verdad
   hasta que el dispositivo confirme.
9. `026_rls_hardening.sql` — sale de auditar las RLS contra la base real.
   No toca datos ni tablas: redefine el trigger de perfiles para que cubra
   también `INSERT`, fija el `search_path` de `handle_new_user()`, cambia las
   cuatro políticas SELECT de Storage de `TO public` a `TO authenticated`, y
   retira privilegios que nadie usa (`EXECUTE` de funciones de trigger,
   `TRUNCATE`/`REFERENCES`/`TRIGGER` de `anon` y `authenticated`). El bucket
   sigue siendo público: las imágenes se sirven por URL directa, como antes.
10. `028_avisos_ciclo.sql` — añade `admin_cycle` a `notification_prefs`, con
   `TRUE` por defecto. No toca datos: sin ella los avisos del ciclo llegan
   igual (el servidor entrega cuando no encuentra la preferencia), pero el
   admin no puede apagarlos; con ella los enciende y apaga desde Perfil →
   Notificaciones, como el resto de avisos suyos.
11. `034_agenda_tamp.sql` — crea `tamp_entries`, la tabla de los tres módulos
   nuevos de Sentimientos en `tamp/`: calendario compartido (`kind='event'`),
   sorpresas y regalos privados (`kind='surprise'`) y registro de Mal Día
   (`kind='feeling'`). No toca datos existentes y es idempotente. La
   privacidad no depende de la interfaz: la política de lectura devuelve las
   sorpresas **solo a su autor** y el resto a la pareja; los eventos solo los
   crea y edita el admin, y la papelera de 30 días también se filtra en SQL.
   Las pantallas `/agenda`, `/sorpresas` y `/maldia` de `tamp/` no funcionan
   hasta aplicarla.
12. `035_sorpresas_regalos.sql` — añade `price`, `link` y `photo` a
   `tamp_entries` para el presupuesto, el enlace de compra y la foto de una
   sorpresa. La foto se guarda en la propia fila (data URL redimensionada),
   no en un bucket: así la privacidad de la sorpresa sigue dependiendo solo
   de la RLS de 034. No crea ni cambia políticas, no toca datos y es
   idempotente. **Sin ella la pantalla funciona igual**: detecta que las
   columnas no existen y esconde esos tres campos en la ficha. Con ella, el
   `CHECK` impide que un evento compartido o un registro de Mal Día los use.

### Orden recomendado para producción

```
017  →  despliegar el código (api/, public/sw.js, src/)
     →  018
```

El código nuevo funciona **antes y después** de 018: `api/push.js` usa la
tabla nueva si existe y, si no, cae al almacenamiento anterior. Por eso el
orden del código y el del SQL es intercambiable sin dejar a nadie sin
notificaciones.

### Verificar después de aplicar

```sql
-- 022/023: las tablas existen, tienen RLS y permisos para la API
SELECT relname, relrowsecurity FROM pg_class
 WHERE relname IN ('push_reminders', 'push_logs', 'notification_prefs');

-- 025: los estados quedan separados de la confirmación del dispositivo
SELECT status, count(*), count(delivered_at) AS confirmados
  FROM public.push_logs GROUP BY status;

-- 024: las columnas del admin existen y vienen activas
SELECT column_name, column_default, is_nullable
  FROM information_schema.columns
 WHERE table_name = 'notification_prefs' AND column_name LIKE 'admin\_%';

-- 023: cada persona solo ve su fila (entrar con la otra cuenta debe dar 0)
SELECT user_id, reminders, quiet_from, quiet_to FROM public.notification_prefs;

-- 017: no debe devolver filas (metadata y profiles ya coinciden)
SELECT p.email, p.enabled
  FROM public.profiles p
  JOIN auth.users u ON u.id = p.id
 WHERE u.raw_user_meta_data ->> 'enabled' = 'false'
   AND COALESCE(p.enabled, true);

-- 018: la fuga está cerrada si no devuelve nada
SELECT id FROM public.content WHERE id = 'push_subscriptions';

-- 018: sin suscripciones huérfanas
SELECT p.id, p.user_id
  FROM public.push_subscriptions p
  LEFT JOIN auth.users u ON u.id = p.user_id
 WHERE u.id IS NULL;

-- 026: ninguna tabla del esquema public sin RLS (debe devolver 0)
SELECT count(*) AS sin_rls
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity;

-- 026: las funciones de trigger no se pueden invocar como RPC
SELECT p.proname,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public'
   AND p.proname IN ('handle_new_user', 'prevent_role_escalation',
                     'protect_user_metadata', 'sync_profile_from_auth',
                     'prune_game_history', 'backfill_inviter_avatars')
 ORDER BY p.proname;  -- todas deben salir en false

-- 034: la tabla existe, tiene RLS y conserva el aislamiento por pareja
SELECT relname, relrowsecurity FROM pg_class WHERE relname = 'tamp_entries';
SELECT policyname, cmd FROM pg_policies
 WHERE tablename = 'tamp_entries' ORDER BY policyname;

-- 034: las sorpresas no se filtran entre los dos miembros
-- (entrar con la otra cuenta debe devolver 0 aquí y en la pantalla)
SELECT count(*) FROM public.tamp_entries WHERE kind = 'surprise';

-- 035: las tres columnas existen, con sus GRANT por columna
SELECT column_name FROM information_schema.columns
 WHERE table_schema = 'public' AND table_name = 'tamp_entries'
   AND column_name IN ('price', 'link', 'photo')
 ORDER BY column_name;  -- deben salir las tres
SELECT privilege_type, column_name FROM information_schema.column_privileges
 WHERE table_name = 'tamp_entries' AND grantee = 'authenticated'
   AND column_name IN ('price', 'link', 'photo')
 ORDER BY column_name, privilege_type;  -- INSERT y UPDATE en cada una
```

---

## Comprobación adicional de Tamp

```sql
SELECT relname, relrowsecurity FROM pg_class WHERE relname IN ('tamp_entries', 'tamp_media');
SELECT policyname, tablename, cmd FROM pg_policies
 WHERE tablename IN ('tamp_entries', 'tamp_media') ORDER BY tablename, policyname;
```

`tamp_media` guarda los permisos y metadatos. Los binarios se suben mediante `api/tamp-media.js` con entrega autenticada de Cloudinary y enlaces de corta duración.

## Cómo usar

- **Base de datos nueva (vacía):** ejecutar 000 → 018 en orden.
- **Base existente:** subir solo los archivos desde el último aplicado.
- **Cambio puntual:** subir solo el archivo del dominio afectado.
- **Cambio nuevo:** añadirlo como `NNN_Nombre.sql` en su dominio, o extender
  el archivo de ese dominio si no necesita un orden nuevo.

---

## Dónde vive cada fuente de verdad

| Dato | Fuente de verdad | Por qué |
|------|------------------|---------|
| Rol (`admin`/`user`) | `profiles.role` | `user_metadata.role` lo edita el usuario; `prevent_role_escalation` bloquea el cambio desde el cliente |
| Cuenta habilitada | `profiles.enabled` | `user_metadata.enabled` es autoeditable; `is_enabled()` es lo que consultan las RLS |
| Emails de admin | `auth.users.email` verificado | Inmutable en el JWT; espejo en `ADMIN_EMAILS` (api/_admin.js, auth.service.js) y en `is_admin()` |
| Contenido de la app | `content` (JSONB por `id`) | Admin escribe, autenticados leen |
| Datos por usuario | Tablas con `user_id` + RLS | `moods`, `user_progress`, `playlists`, `push_subscriptions` |
| Suscripciones push | `push_subscriptions` | Antes en `content` (legible por cualquier autenticado) |
| Recordatorios programados | `push_reminders` | Los escribe la API con `service_role`; el cliente solo lee (y solo el admin) |
| Preferencias de avisos | `notification_prefs` | Por persona y atada a `auth.uid()`; el envío del servidor las lee antes de mandar. Las columnas `admin_*` (024) gobiernan lo que recibe él |
| Calendario compartido, sorpresas y Mal Día | `tamp_entries` | Una fila por registro, con `kind` y autor; la RLS limita a la pareja y deja las sorpresas solo para su autor |
| Horarios y disponibilidad | `schedule_*` | Actividades, temporadas, excepciones y disponibilidad con RLS por propietario; la RPC `visible_schedule_items()` enmascara los detalles compartidos como «Ocupado» |
| Lugares compartidos y entradas | `couple_places`, `couple_place_presence`, `couple_place_events` | RLS limita los sitios a la pareja; la API valida entradas por ubicación y entrega avisos solo al otro miembro |

---

## `supabase-schema.sql` (raíz)

Es el **monolítico histórico**. Se conserva como referencia de qué tenía el
esquema en la migración inicial, pero **no es la fuente**: cualquier cambio
nuevo va en `sql/`. Si lo aplicas después de haber aplicado `sql/`, revierte
policies que las migraciones posteriores ya habían corregido (por ejemplo
`content_read_all USING (true)` sin `is_enabled()`, o la policy de borrado
de `user_progress` sin `USING`).
