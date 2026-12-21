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

## Comportamiento de los clientes

Los tres conservan un stream sano y renuevan al reanudar/buscar si al enlace le quedan **45 segundos o menos**, o intentan recuperar un fallo compatible con vencimiento. Un cambio de fuente restaura la posición local; no debe retroceder al progreso atrasado del servidor.

### Web

`apps/web/src/features/player/hooks/use-player-session.ts`:

- Heartbeat en primer plano, también estando pausado, y comprobación inmediata al volver a una pestaña visible.
- Play/seek comprueban tanto el vencimiento de URL como una sesión sin heartbeat exitoso durante 55 segundos.
- Ante `PLAYBACK_EXPIRED`, intenta una reautorización por operación de recuperación, conservando archivo, perfil, posición y la intención de play/pausa. No fuerza autoplay si está pausado, terminado o la pestaña está oculta.
- Heartbeats y renovaciones concurrentes comparten la solicitud en curso. Si una lectura requiere renovar mientras acaba un heartbeat ordinario, se solicita la fuente después.
- Un rechazo definitivo de acceso o de límite de streams detiene los intentos periódicos hasta una nueva acción. Los fallos transitorios de red, 408, 429 o 5xx permiten reintentar en el siguiente intervalo, con un máximo de **3 fallos consecutivos**, sin un bucle inmediato. Esto también aplica a la reautorización. Si había un error multimedia pendiente, el siguiente intento pide una fuente nueva, no solo extender el lease. Una autorización tardía después de salir se termina sin instalarla; salir también cancela cambios de contenido pendientes.
- Mientras una fuente nueva espera metadata, los guardados usan la posición pendiente de restaurar, no el cero temporal del elemento multimedia.
- Para un error multimedia que haya puesto el tiempo en cero, conserva la última posición válida observada. Un seek intencionado a cero sí se respeta.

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

No hay migración de base de datos, dependencias nuevas ni cambios en el formato de respuestas.

## Verificación

Desde la raíz, con Node 24 y las dependencias instaladas:

```sh
pnpm --filter server test:playback
node --test apps/web/tests/player-session.test.mjs
node --test apps/mobile/tests/player-session.test.mjs
node --test apps/tv/tests/playback-session.test.mjs
```

Se cubren límites y duración inválida, coincidencia entre validez anunciada y ticket local/firma S3, streams sanos tras caducar la URL, recuperación de lease con URL de larga duración, pausa/posición, seek a cero y concurrencia/salida en web. Los tests web usan un arnés de hooks determinista, no el scheduler real de React. Los tests TV usan el propietario real de sesión con un motor simulado; los móviles no cargan Expo Video nativo.

### Resultado de la validación de este cambio

- 29 tests aprobados: servidor (3), web (16, incluyendo 3 de dirección de servidor), mobile (7) y TV (3).
- Lint aprobado en servidor, web, mobile y TV; comprobación de formato y `git diff --check` sin errores.
- Compilación TypeScript del servidor, builds de producción web/TV y typecheck mobile aprobados.
- El build web conserva una advertencia por un chunk de más de 500 kB; no impide compilar y no se abordó en este cambio.
- No se ejecutaron pruebas de navegador, almacenamiento S3 real ni dispositivos físicos para este cambio.

Antes de publicar, verificar además en navegadores y dispositivos reales: reproducción local/S3 prolongada, seek tras caducar, suspensión superior a 75 segundos, pausa larga, pérdida de conexión y rechazo por límite de streams. Las pruebas unitarias no validan decodificación, CORS ni las políticas de suspensión del sistema operativo.
