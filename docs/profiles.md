# Identidad visual de perfiles

## Un único degradado guardado por perfil

`Profile.avatarGradient` es un `text[]` no nulo de PostgreSQL con **tres colores hexadecimales concretos**, en orden. No guarda CSS, un índice de paleta ni un color calculado por cada cliente.

Ejemplo de respuesta de `GET /profiles`, creación o edición:

```json
{
  "id": "00000000-0000-4000-8000-000000000001",
  "name": "Administrador",
  "avatar": null,
  "avatarGradient": ["#134e4a", "#0f766e", "#155e75"]
}
```

El servidor asigna la identidad una sola vez al crear el perfil. Esto incluye el perfil inicial de ROOT durante el onboarding, el perfil inicial de una cuenta creada por un administrador y los perfiles adicionales de cualquier cuenta. Todas las rutas usan `profileIdentity()`.

Cambiar el nombre, subir/cambiar/quitar una foto o eliminar lógicamente el perfil no reasigna los colores. La API de edición no permite escribir `avatarGradient`. La foto se dibuja encima; sin foto, con URL inválida o cuando la descarga falla se muestran las iniciales y el degradado guardado. No se añade un selector de colores.

## Mismo resultado en web, Android y TV

- Web y TV: `linear-gradient(135deg, color1, color2, color3)`.
- Android/Expo: `LinearGradient` con esos mismos tres colores, de `{ x: 0, y: 0 }` a `{ x: 1, y: 1 }`.
- Los puntos intermedios son 0 %, 50 % y 100 %. Los avatares cuadrados mantienen la misma dirección diagonal.
- Los clientes priorizan los valores recibidos, aunque no coincidan con el antiguo cálculo por UUID. Cambiar una futura paleta no recolorea los perfiles existentes.
- Los perfiles se consultan al servidor. No se duplica esta identidad en almacenamiento de credenciales ni se cambia la persistencia del perfil seleccionado.

Los clientes conservan un fallback compatible con el antiguo cálculo web/Android para respuestas de servidores anteriores, datos de caché sin el campo o colores inválidos. Las tres implementaciones de este fallback se verifican contra el servidor; no son la fuente de verdad de un perfil actualizado. TV deja de usar su antigua paleta local diferente.

La vista previa de **un perfil nuevo todavía no guardado** es provisional: su UUID y sus colores definitivos se asignan al crear. Al editar un perfil existente, la vista previa sí usa sus colores persistidos.

## Migración y despliegue

Migración: `20261222000000_profile_avatar_gradient`.

1. Hacer respaldo de la base de datos.
2. Aplicar las migraciones antes de servir el servidor actualizado:

   ```bash
   docker compose -f compose.dev.yaml exec server pnpm exec prisma migrate deploy
   docker compose -f compose.dev.yaml exec server pnpm exec prisma migrate status
   ```

   En una instalación sin Compose, desde `apps/server`: `pnpm exec prisma migrate deploy`.

3. Regenerar Prisma (`pnpm --filter server db:generate`), reconstruir y desplegar el servidor según la instalación.
4. Actualizar web, Android y TV. Los clientes antiguos ignoran el campo y no se pueden obligar a usarlo desde el servidor.

La migración es transaccional y rellena **todos** los perfiles existentes, incluidos ROOT, perfiles con fotos y eliminados lógicamente. Conserva los colores anteriores de web/Android a partir del UUID; TV pasa a esa identidad compartida. No elimina perfiles ni cambia nombres, fotos, favoritos o progreso.

La DB exige exactamente tres colores `#rrggbb`, sin elementos nulos. Incluye un valor por defecto válido para escritores antiguos durante la actualización; el servidor actualizado asigna explícitamente los colores en todas las rutas de creación. No usar `db push` ni resetear la base de datos para aplicar esta transición.

## Verificación

Desde la raíz, con Node 24:

```bash
pnpm --filter server test:profiles
node --test apps/web/tests/profile-gradient.test.mjs apps/mobile/tests/profile-gradient.test.mjs
```

`test:profiles` cubre creación, proyección de campos, edición sin recolorear y perfiles iniciales de ROOT/cuentas nuevas. Para ejecutar también la prueba SQL, usar exclusivamente una DB PostgreSQL desechable:

```bash
PROFILE_TEST_DATABASE_URL=postgresql://... pnpm --filter server test:profiles
```

La prueba SQL crea y elimina un esquema aislado en esa DB: verifica 32 UUID y las ocho paletas, perfiles con foto/eliminados, conservación tras renombrar y restricciones/default de DB. Sin la variable se omite explícitamente. Nunca apuntarla a producción.

Pruebas de navegador, solo mediante `playwright-cli`:

- `apps/web/tests/profile-gradient.playwright.txt`, contra un Vite **dev** de web: componente real, colores persistidos, foto fallida, nombre cambiado y fallback antiguo a 375/1280 px.
- `apps/tv/tests/cinematic.playwright.txt`, contra un preview de producción estándar o `--mode tizen6`, en contexto nuevo: selector y avatar de cabecera con los mismos colores recibidos, también cuando falla la foto, además del flujo cinematográfico existente.

Los fixtures no modifican cuentas reales. El parser móvil se verifica con respuestas nuevas y antiguas, y la exportación Android valida el empaquetado; esto no sustituye una revisión visual en un dispositivo Android o televisor físico.
