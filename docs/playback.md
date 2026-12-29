# Reproducción: enlaces y sesiones

Esta política es compartida por **web, mobile (Android/iOS) y TV (Samsung/LG)**. Se aplica a películas, episodios y cada versión de archivo, tanto en almacenamiento local como en S3 compatible. El servidor calcula la validez; los clientes consumen `expiresIn`, sin asumir un plazo fijo.

## Validez de los enlaces

Antes se emitían enlaces de 300 segundos. Ahora:

```text
expiresIn = min(10 horas, max(2 horas, ceil(duración inspeccionada × 2)))
```

La duración y `expiresIn` se expresan en segundos. Se usa la duración del **archivo elegido**, no la duración editorial del título. Si la inspección no contiene una duración numérica, finita y positiva, se usa el mínimo de 2 horas.

| Duración del archivo     | Validez del enlace |
| ------------------------ | ------------------ |
| Episodio de 45 minutos   | 2 horas            |
| Película de 2 horas      | 4 horas            |
| Película de 3 horas      | 6 horas            |
| Archivo de 6 horas o más | 10 horas           |

El margen permite pausas y reduce los cambios de fuente durante una reproducción normal. No es un enlace permanente: una pausa prolongada o una reproducción que supere el máximo todavía puede requerir renovación.

La política se encuentra en `apps/server/src/modules/playback/utils/source-lifetime.ts`. El mínimo y el máximo son constantes del servidor, no preferencias por dispositivo ni variables de entorno. `PlaybackFileService.createSource` aplica el mismo valor al ticket local, a la firma S3 y a la respuesta `expiresIn`. Se calcula tanto en la autorización inicial como al renovar.

### Seguridad y límites reales

- **Local:** cada nueva solicitud GET/HEAD valida el ticket y la sesión activa, además de comprobar el archivo. Alargar el ticket no elimina la validación de sesión.
- **S3 directo:** el almacenamiento valida la URL firmada; no consulta el estado de la sesión en Zynema. Un enlace copiado puede funcionar hasta su vencimiento aunque se cierre la sesión de reproducción. Las credenciales temporales del proveedor, la eliminación del objeto o sus permisos pueden invalidarlo antes del plazo anunciado.
- No se envían tokens ni cookies de la API a las URLs S3. No se añade proxy, descarga completa en JavaScript ni caché persistente del video.
- El vencimiento puede afectar nuevas solicitudes por rangos; no obliga a cerrar una transferencia ya aceptada. Por eso no se recarga un stream sano solo porque haya pasado la fecha de su URL.

## Sesión de reproducción: independiente del enlace

La sesión conserva un **lease de 75 segundos**. Los clientes envían heartbeats aproximadamente cada **20 segundos** mientras su ciclo de vida lo permite. Esta señal mantiene el control de reproducciones simultáneas; no se amplía a varias horas.

- `POST /playback` devuelve `{sessionId, url, expiresIn, position}`.
- `POST /playback/heartbeat` con `{sessionId, renew: false}` extiende la sesión sin cambiar la fuente.
- Con `renew: true`, también devuelve `{url, expiresIn}` con un enlace nuevo.
- Una sesión vencida no se revive mediante heartbeat: devuelve `PLAYBACK_EXPIRED`. El cliente puede solicitar otra autorización usando `previousId`, sujeto a autenticación, permisos y límite de streams.

Suspender una pestaña, app o televisor puede impedir los heartbeats. Ampliar el enlace **no** evita que venza el lease en ese caso.

## Reproducciones simultáneas por cuenta

El límite de **nuevas autorizaciones** es de 5 reproducciones simultáneas por cuenta para `USER` y `ROOT`. Solo el rol `ADMIN` puede tener reproducciones ilimitadas. El número de perfiles y `maxProfiles` no afectan este límite.

- El cupo se comparte entre perfiles y dispositivos. Los cinco streams pueden pertenecer al mismo perfil o a varios.
- El servidor comprueba el rol actual de la cuenta al autorizar, también al recuperar una sesión vencida.
- Borrar un perfil invalida sus propias sesiones y libera las plazas que ocupaban, pero no cambia el cupo de la cuenta. No se expulsan otras reproducciones ya admitidas: heartbeat no reevalúa ese cupo.
- Solo consumen cupo las sesiones de reproducción no eliminadas, no terminadas y no vencidas, con perfil y sesión de autenticación activos. Un reproductor pausado que siga renovando su lease también ocupa una plaza.
- Al llegar al cupo, la API conserva el error `STREAM_LIMIT`. El reemplazo de un lease propio mediante `previousId` libera su plaza dentro de la misma transacción; un reemplazo rechazado revierte ese cambio.

Autorización, creación y eliminación de perfiles toman primero el mismo bloqueo de fila de usuario. El servidor vuelve a comprobar el perfil dentro del bloqueo, para no admitir una reproducción sobre un perfil eliminado durante la solicitud.

## Comportamiento de los clientes

Los tres conservan un stream sano y renuevan al reanudar/buscar si al enlace le quedan **45 segundos o menos**, o intentan recuperar un fallo compatible con vencimiento. Un cambio de fuente restaura la posición local; no debe retroceder al progreso atrasado del servidor.

### Web

`apps/web/src/features/player/hooks/use-player-session.ts`:

- Heartbeat en primer plano, también estando pausado, y comprobación inmediata al volver a una pestaña visible. En segundo plano continúa mientras el video esté reproduciéndose y el navegador ejecute el temporizador. Si detecta un lease vencido en segundo plano, difiere la recuperación automática hasta que la pestaña sea visible para no interrumpir el video allí.
- Play/seek comprueban tanto el vencimiento de URL como una sesión sin heartbeat exitoso durante 55 segundos.
- Ante `PLAYBACK_EXPIRED`, intenta una reautorización por operación de recuperación, conservando archivo, perfil, posición y la intención de play/pausa. No fuerza autoplay si está pausado, terminado o la pestaña está oculta.
- Heartbeats y renovaciones concurrentes comparten la solicitud en curso. Si una lectura requiere renovar mientras acaba un heartbeat ordinario, se solicita la fuente después.
- Un rechazo definitivo de acceso o de límite de streams detiene los intentos periódicos hasta una nueva acción. Los fallos transitorios de red, 408, 429 o 5xx permiten reintentar en el siguiente intervalo, con un máximo de **3 fallos consecutivos**, sin un bucle inmediato. Esto también aplica a la reautorización. Si había un error multimedia pendiente, el siguiente intento pide una fuente nueva, no solo extender el lease. Una autorización tardía después de salir se termina sin instalarla; salir también cancela cambios de contenido pendientes.
- Mientras una fuente nueva espera metadata, los guardados usan la posición pendiente de restaurar, no el cero temporal del elemento multimedia.
- Para un error multimedia que haya puesto el tiempo en cero, conserva la última posición válida observada. Un seek intencionado a cero sí se respeta.
- Una descarga interrumpida no muestra el indicador mientras el navegador aún pueda reproducir el video. Si el video se queda sin datos durante 8 segundos en primer plano, o el navegador informa un error multimedia de red, intenta renovar la fuente aunque el enlace siga vigente. No vuelve a recargar automáticamente por el mismo bloqueo hasta que el video haya avanzado al menos 5 segundos; si el problema persiste muestra un aviso.

### Mobile

`apps/mobile/src/features/player/services/player-session.ts`:

- Heartbeat en primer plano, también pausado. Al entrar en background pausa y guarda progreso.
- Al volver intenta comprobar la sesión; si venció, reautoriza una vez y conserva la pausa y la posición. No reanuda automáticamente al regresar.
- Mantiene su recuperación de lecturas fallidas cerca del vencimiento y la serialización de heartbeat/recuperación.
- Los errores terminales requieren reintento manual. Un proceso cerrado solo puede restaurar el último progreso guardado.

### TV

`apps/tv/src/features/playback/services/playback-session.ts`:

- Heartbeat periódico sin reemplazo rutinario del video.
- Al ocultarse pausa y guarda. La recuperación tras suspensión es **al interactuar** (play/seek), no una reautorización inmediata al hacerse visible.
- Play/seek/recuperación consideran la URL y el tiempo desde el último heartbeat (55 segundos). Una sesión vencida se reautoriza una vez durante la operación de renovación, conservando posición y pausa.
- Samsung y LG usan esta misma lógica; esto no certifica códecs ni comportamiento de suspensión de cada modelo.

## Despliegue y compatibilidad

1. Desplegar el servidor para que **los nuevos enlaces** de todas las versiones tengan la validez ampliada. Los enlaces ya emitidos no cambian retroactivamente.
2. Publicar/reconstruir la web para obtener también su mejora de recuperación.
3. Mobile y TV ya consumen `expiresIn` y tienen recuperación de sesión; no necesitan un cambio de contrato ni una publicación solo para aprovechar la nueva duración. No se modificaron sus motores de reproducción.

La ampliación de validez de enlaces, por sí sola, no necesita migración ni cambia el formato de sus respuestas.

### Cambio de política de reproducciones

El cupo fijo de 5 con excepción para `ADMIN` no requiere migraciones nuevas: basta publicar el servidor. Publicar también la web para aplicar el heartbeat en segundo plano y actualizar el texto del formulario. La migración siguiente solo se refiere a instalaciones antiguas que aún no retiraron el campo:

La migración `20261222010000_profile_based_stream_limit` elimina únicamente la columna obsoleta `User.maxStreams`. No borra cuentas, perfiles, gradientes, historial ni archivos. Los valores anteriores de ese ajuste dejan de utilizarse; no se copian al número de perfiles.

1. Hacer una copia de seguridad y preparar el servidor y la web actualizados.
2. **Detener las instancias del servidor antiguo antes de eliminar la columna**, o desplegar primero el servidor nuevo, que funciona tanto con la columna sobrante como sin ella. Un binario antiguo sigue consultándola y no es compatible con la migración aplicada.
3. Regenerar Prisma y compilar el servidor con el esquema actualizado; aplicar `prisma migrate deploy` con el procedimiento habitual de la instalación y arrancar/reiniciar el servidor nuevo. No usar `db push` ni resetear la base.
4. Publicar la web actualizada para retirar el campo de los formularios de creación y edición de usuarios y mostrar la explicación correcta. Mobile y TV usan la política del servidor sin necesitar una nueva versión.

El contrato de usuarios ya no exige ni devuelve `maxStreams`; si un cliente antiguo todavía lo envía, Zod lo descarta como cualquier clave desconocida y no modifica el cupo. `maxProfiles` y `maxDevices` siguen siendo configurables.

## Verificación

Desde la raíz, con Node 24 y las dependencias instaladas:

```sh
pnpm --filter server test:playback
node --test apps/web/tests/player-session.test.mjs
node --test apps/mobile/tests/player-session.test.mjs
node --test apps/tv/tests/playback-session.test.mjs
```

Se cubren límites y duración inválida, coincidencia entre validez anunciada y ticket local/firma S3, streams sanos tras caducar la URL, recuperación de lease con URL de larga duración, pausa/posición, seek a cero y concurrencia/salida en web. Los tests web usan un arnés de hooks determinista, no el scheduler real de React. Los tests TV usan el propietario real de sesión con un motor simulado; los móviles no cargan Expo Video nativo.

### Prueba de buffering web en Chromium

Con Vite en ejecución, generar un MP4 sintético y abrir `/connect` en `playwright-cli`:

```sh
ffmpeg -f lavfi -i 'testsrc2=s=160x90:r=10:d=90' -c:v libx264 -pix_fmt yuv420p \
  -movflags +faststart -g 10 -an apps/web/public/player-fixture.mp4
playwright-cli run-code --filename=apps/web/tests/player-buffering.playwright.txt
rm apps/web/public/player-fixture.mp4
```

La prueba reproduce video real desde el segundo 50, simula las señales de interrupción del navegador y verifica el indicador y la recuperación con una sola solicitud de renovación. La API está simulada: no prueba el origen de una interrupción real de red o almacenamiento.

### Pruebas del cupo por cuenta

`pnpm --filter server test:playback` también ejecuta los tests de admisión con dobles de transacción. Para las pruebas reales de PostgreSQL, usar **solo una base desechable con todas las migraciones aplicadas**:

```sh
PLAYBACK_TEST_DATABASE_URL=postgresql://... pnpm --filter server test:playback
```

Cubren el cupo con uno o más de cinco perfiles, la excepción exclusiva de `ADMIN`, la liberación de las plazas de un perfil eliminado, dos autorizaciones concurrentes para la última plaza, reemplazos y rollback, sesiones inactivas y esperas reales por el bloqueo durante la eliminación de perfiles. Se usan los servicios reales con PostgreSQL, pero no se descarga ni decodifica un video.

`apps/web/tests/user-limits.playwright.txt`, ejecutado con `playwright-cli` sobre el servidor Vite, monta los formularios reales de crear/editar usuario. Comprueba 375/1280 px y ES/EN/PT, los dos campos configurables restantes y que los envíos POST/PATCH no incluyan el ajuste eliminado. Todas las peticiones de usuario están interceptadas: no crea ni modifica cuentas reales.

La política anterior por perfiles pasó 20 tests de reproducción del servidor (incluidos los casos PostgreSQL en una base desechable con las siete migraciones), 9 de autenticación, 48 tests de clientes, lint/build de servidor y web y las 12 combinaciones de formulario/idioma/tamaño del navegador. No incluye reproducción en dispositivos físicos.

### Resultado histórico de la validación de validez de enlaces

- 29 tests aprobados: servidor (3), web (16, incluyendo 3 de dirección de servidor), mobile (7) y TV (3).
- Lint aprobado en servidor, web, mobile y TV; comprobación de formato y `git diff --check` sin errores.
- Compilación TypeScript del servidor, builds de producción web/TV y typecheck mobile aprobados.
- El build web conserva una advertencia por un chunk de más de 500 kB; no impide compilar y no se abordó en este cambio.
- No se ejecutaron pruebas de navegador, almacenamiento S3 real ni dispositivos físicos para este cambio.

Antes de publicar, verificar además en navegadores y dispositivos reales: reproducción local/S3 prolongada, seek tras caducar, suspensión superior a 75 segundos, pausa larga, pérdida de conexión y rechazo por límite de streams. Las pruebas unitarias no validan decodificación, CORS ni las políticas de suspensión del sistema operativo.
