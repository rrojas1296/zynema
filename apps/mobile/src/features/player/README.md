# Reproductor móvil — implementación

## Alcance

El núcleo está en `apps/mobile/src/features/player/**`, con integración en las rutas y configuración compartidas. No se modificó el backend ni se hicieron commits, pushes u operaciones de publicación. Las notas y logs originales son evidencia histórica; la validación global vigente se documenta en `apps/mobile/IMPLEMENTATION.md`.

Entrada pública: export nombrado `PlayerScreen` en `screens/player-screen.tsx`.
La ruta delegada debe proporcionar `/player/[id]?kind=movie|episode&mediaId=<padre>&title=<opcional>`.
`id` es UUID de película o episodio; `mediaId` es la misma película o la serie padre.
Los parámetros inválidos no autorizan reproducción. Se requieren servidor, cuenta
autenticada y perfil activo de los stores acordados.

## Contratos comprobados en código existente

Se leyeron los servicios, tipos, página, hooks, controles, progreso y utilidades de
`apps/web/src/features/player/**`; los servicios/tipos de catálogo web; los schemas,
controller y servicios de playback, controller de streaming y parser de rangos del
backend; y schemas, detalles y proyecciones de temporadas de catálogo backend.

Todas las llamadas de control pasan por `@/lib/api` usando rutas relativas. El prefijo
`/api`, bearer y refresh pertenecen exclusivamente a esa instancia compartida.

| Operación                  | Contrato real usado                                                                                                                                                                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /playback/versions`   | Query `{profileId, kind, id}`; `HttpResponse<VideoVersion[]>`, con ID del archivo, MIME, duración en segundos, dimensiones, códec y bitrate. Solo archivos disponibles e inspección válida; hasta 50.                                                     |
| `POST /playback`           | Body target + `fileId`, `previousId?`; `HttpResponse<{sessionId,url,expiresIn,position}>`. Autoriza perfil/archivo y limita streams por cuenta en transacción. `previousId` retira la sesión previa del mismo perfil/sesión auth sin consumir otra plaza. |
| `POST /playback/heartbeat` | `{sessionId, renew}`; `HttpResponse<null>` sin renovación o `HttpResponse<{url,expiresIn}>` renovando. Extiende el lease a 75 s, no crea otra sesión.                                                                                                     |
| `POST /playback/progress`  | `{sessionId,position,completed}`; 204. Posición en **segundos**, finita y dentro de `[0,86400]`, no porcentaje ni milisegundos. El servidor limita a duración inspeccionada; considera completo desde 97%, o desde 90% si se indica `completed`.          |
| `POST /playback/end`       | `{sessionId}`; 204. Retirada idempotente restringida a sesión auth.                                                                                                                                                                                       |
| `GET /series/{mediaId}`    | Query `{locale,profileId}`; `HttpResponse` con temporadas/episodios disponibles, ordenados por número ascendente. Se usa un subconjunto local de tipos, sin cambiar catálogo.                                                                             |

Autorización devuelve posición 0 si el progreso estaba completado; en otro caso devuelve
la posición guardada. Cambiar versión del mismo contenido conserva la posición local,
no relee una posición atrasada de la respuesta de autorización.

### Streaming y expiración

Política vigente para todas las versiones: [reproducción, enlaces y sesiones](../../../../../docs/playback.md).

- Local: URL relativa `/api/streaming/local?ticket=...`, JWT firmado para archivo + sesión,
  audiencia propia y validez del doble de la duración inspeccionada, entre 2 y 10 horas.
  Si la duración no es válida se usan 2 horas. Cada GET/HEAD valida ticket, sesión viva y archivo.
  Responde `Accept-Ranges: bytes`, 206/416, Content-Type y `private, no-store`.
- S3/externo: URL directa presignada con la misma validez adaptativa, tras comprobar el tamaño del archivo.
  El cliente respeta `expiresIn`; no asume una duración fija. Credenciales temporales o permisos del proveedor pueden acortar su validez efectiva.
  No se envían Authorization, cookies de la API, accessToken ni refreshToken a esa URL.
  Las credenciales propias de la firma de la URL sí forman parte del contrato de streaming.
  Revocar una sesión no revoca instantáneamente una URL S3 ya emitida: su caducidad es del backend.
- La URL se entrega directamente a Expo Video, sin axios/fetch del archivo, blobs,
  descargas completas en JS ni caché persistente. Buffer nativo preferido de 20 s;
  máximo de buffer de 32 MiB en Android, según la API SDK 58.
- Heartbeat cada ~20 s en primer plano, también pausado. No reemplaza un stream sano por
  rutina: play/seek renuevan la URL si le quedan 45 s o menos y un fallo de lectura cerca de
  la caducidad intenta obtener una fuente nueva. Se restaura la posición local al recibir la
  metadata de esa URI, junto al estado play/pausa, velocidad y pistas compatibles.

## Decisiones de implementación

- Servicios HTTP, hooks React Query, propietario de sesión y pantalla separados.
  Las consultas consumen AbortSignal; todas las mutaciones y consultas player tienen
  `retry: false`. La autorización no se reintenta automáticamente porque no es idempotente.
- La caché usa el mismo scope de catálogo: `queryKeys.scope(JSON.stringify([server.id,
  server.url]), profileId)`. Salir/pérdida de foco guarda progreso, intenta terminar la
  sesión e invalida ese scope, incluyendo home/detalles. Cambiar contexto impide emitir
  cleanup/heartbeat con credenciales del servidor o perfil nuevo; si ya no es posible
  cerrar en el contexto anterior, el lease viejo expira a los 75 s.
- Progreso serializado cada ~20 s y al pausar, terminar, salir o entrar en background.
  El último snapshot se obtiene antes de liberar el player. `completed` se conserva en
  el fin hasta un seek/replay explícito. Los fallos de progreso se muestran aparte y no
  se confunden con errores de autorización o reproducción.
- Generaciones invalidan respuestas de autorización/heartbeat tardías y acciones de
  seek/play que quedaron esperando durante una salida/cambio. Una autorización que llega
  tras salir se termina, si su contexto sigue vigente. Cada foco es dueño de un player,
  listeners y timers; se desmontan antes de `release()`. El botón volver no navega dos
  veces si un gesto nativo ya retiró la pantalla durante el cleanup de red.
- Ante `PLAYBACK_EXPIRED`, el reproductor intenta una sola reautorización automática con
  `previousId`, conservando posición y estado play/pausa. Si falla, muestra el error y ofrece
  reintento manual; no reautoriza en bucle ni omite el límite de streams. La carga de metadata
  tiene timeout de 30 s y permite reintentar si falla.
- La ruta del reproductor abre directamente a pantalla completa, con orientación horizontal
  y sin barras del sistema. Atrás regresa a la pantalla anterior, cuya orientación gestiona
  el stack. No se usa el fullscreen nativo de Expo Video: conserva los controles propios,
  el diálogo de episodios, el heartbeat y autoplay en la misma pantalla.
- Controles propios accesibles de al menos 44 px: play/pause, slider con preview y seek al
  soltar, ±10 s, tiempos, buffering, ocultación a los 4 s, opciones, retry, replay y siblings.
  Fondo y texto del overlay mantienen contraste incluso con el tema claro de la app.
- Audio y subtítulos proceden **solo** de `availableAudioTracks` /
  `availableSubtitleTracks` y eventos reales de Expo. Se asignan objetos de esas listas.
  SDK 58 permite IDs de pista ausentes en iOS: se identifica también por idioma/etiqueta/nombre.
  No se muestran selectores falsos cuando no hay pistas; web no ofrece esos selectores nativos.
- Calidad significa elegir un `fileId` real del backend, con resolución/códec/bitrate
  inspeccionados. No hay niveles HLS inventados, transcodificación ni controles ABR simulados.
  La preferencia de calidad selecciona una versión real hasta la altura solicitada (o la menor disponible); auto respeta el orden del backend. No se promete compatibilidad
  de códecs por adivinar a partir de MIME. Si el dispositivo no puede decodificarla,
  se muestra el error y se puede seleccionar otra versión real.
- Anterior y siguiente cruzan temporadas. El diálogo muestra una temporada a la vez y abre
  en la del episodio actual, que distingue con una miniatura y un indicador de reproducción.
  Autoplay respeta `settings.autoplay`, cuenta 10 s y se puede cancelar. No navega en
  background; la reproducción en background está desactivada y no se reanuda sola al volver.
- `i18n.ts` contiene recursos ES/EN/PT e instancia propia de i18next, sin modificar ni
  depender del orden de inicialización de la instancia compartida.

## Documentación de APIs usada

Documentos SDK 58 proporcionados: `/tmp/zynema-video-doc.md` y
`/tmp/zynema-orientation-doc.md`; se contrastaron con los tipos instalados de
`expo-video` ~58.0.14 y `expo-screen-orientation` ~58.0.4, incluyendo eventos, IDs opcionales,
`replaceAsync`, `bufferOptions`, fullscreen y restauración del bloqueo por plataforma.
También se consultaron docs actuales de TanStack Query v5, React Native 0.88,
react-i18next/i18next, Slider instalado y Expo Router (parámetros, navegación y stack).

- https://docs.expo.dev/versions/v58.0.0/sdk/video/
- https://docs.expo.dev/versions/v58.0.0/sdk/screen-orientation/
- https://docs.expo.dev/versions/v58.0.0/sdk/router/
- https://docs.expo.dev/router/reference/url-parameters/
- https://docs.expo.dev/router/advanced/stack/

## Verificación y limitaciones

Ver `../../../../docs/verification/player/RESULTS.md` para los checks históricos de la feature y `apps/mobile/IMPLEMENTATION.md` para la validación global posterior a la integración.
Desde la raíz, `node --test apps/mobile/tests/player-session.test.mjs` verifica la renovación
bajo demanda y la recuperación de sesión con un reproductor simulado. No sustituye una prueba
real de reproducción nativa.

Queda para validación de integración autorizada por el coordinador: reproducción de un
archivo local con rangos y otro S3 durante más de 5 minutos, renovación pausada/en play,
seek durante renovación, límite concurrente, cambio de versión, progreso/replay, salida
por gesto/back, tracks múltiples en iOS/Android, autoplay cancelable y restore de orientación.
No son bloqueos de implementación ni se iniciaron esperas externas.

Limitaciones nativas conocidas: los códecs y pistas embebidas dependen del SO/dispositivo;
no se generan subtítulos ni fuentes que el backend no entregue. El SO puede ignorar el
bloqueo de orientación en ventanas redimensionables; el reproductor se adapta al área
visible en ese caso. Web usa la vista de pantalla completa de la app, no
fullscreen del navegador. Si una suspensión caduca la sesión, la app intenta recuperarla al
volver y conserva la pausa, sin pedir un reintento si la recuperación tiene éxito. Cierre
forzado del proceso/sin red solo permite el último progreso confirmado y cierre best-effort
(o caducidad del lease).
