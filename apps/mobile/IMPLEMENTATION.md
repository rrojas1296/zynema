# Informe de implementación — Zynema Mobile

## Resultado y alcance

Cliente nativo implementado sobre el proyecto Expo existente para Android e iOS. Se trabajó en `apps/mobile` y se actualizó `pnpm-lock.yaml` mediante pnpm; no se modificaron `apps/web`, `apps/server` ni sus contratos. El checkout ya contenía cambios en el lockfile y el proyecto móvil sin seguimiento antes de este trabajo. No se hizo commit ni publicación.

**La validación es estática.** No se ejecutaron la aplicación, servidores de desarrollo, emuladores, tests, builds nativos, generación de APK/AAB/IPA ni firma. La reproducción, apariencia, gestos y conectividad reales requieren comprobarse después en dispositivos físicos. Los scripts para hacerlo se entregan sin haberlos ejecutado.

## Análisis de las aplicaciones existentes

Fuentes de referencia principales:

- `apps/web/src/styles/theme.css`, páginas de autenticación y recursos de `apps/web/public` / `apps/web/src/assets/images`.
- `apps/web/src/features/catalog`, `apps/web/src/features/player`, contratos HTTP, preferencias y autenticación web.
- `apps/server/src/main.ts`, interceptor de respuestas, módulos `auth`, `profiles`, `account`, `catalog`, `home`, `playback` y `streaming`, schemas y proyecciones.

Hallazgos que determinan la implementación:

1. La API usa `/api` y `HttpResponse<T> = { message, status, data }`; respuestas 204 no llevan ese cuerpo. Las páginas contienen `items`, `total`, `page`, `limit`, `totalPages`.
2. La autenticación real es Bearer JWT y refresh rotativo en JSON, **no cookies del navegador**. El login exige identidad de instalación/dispositivo `MOBILE`. El access token dura 10 minutos. Se valida la sesión al arrancar renovando el refresh token, por lo que no hace falta una llamada adicional a `/auth/session`.
3. `/health`, `/server/info` y `/setup/status` permiten verificar producto, versión API, identidad y configuración antes de enviar credenciales. También se revalida la identidad antes del login.
4. Los perfiles son necesarios para progreso, catálogo personalizado y reproducción. Se incluyen selección y creación de perfil, incluso cuando la cuenta todavía no tiene ninguno.
5. Las temporadas y episodios vienen embebidos en el detalle de serie. No se inventaron rutas de temporadas/episodios ni un endpoint de historial.
6. El servidor administra TMDB y devuelve metadata proyectada; móvil no consulta TMDB directamente. No se inventan duración, certificación o calidad cuando el DTO de detalle no las contiene. Las versiones reproducibles sí ofrecen información técnica en el reproductor.
7. La autorización de reproducción devuelve una URL directa/remota firmada o una ruta local con ticket. Las URLs duran 300 segundos; el lease de reproducción expira a los 75 segundos sin heartbeat. Posiciones y duración usan **segundos**, con límite de posición 86400. El servidor determina completado desde 97%, o desde 90% con marca explícita.
8. `metadataLocale` es independiente del idioma de interfaz. Las preferencias remotas se envían completas con los campos requeridos por el backend.

El inventario exacto de endpoints integrados está en `README.md`. **No se necesita una adaptación del backend para autenticación móvil.**

## Arquitectura

- Expo Router en `src/app`, rutas pequeñas que delegan en pantallas de feature.
- Features: `auth`, `servers`, `catalog`, `home`, `movies`, `shows`, `search`, `player`, `profile`, `settings`.
- Flujo: pantalla → hook React Query → servicio → cliente Axios → backend.
- `src/lib/api.ts`: baseURL dinámica, rutas relativas, bearer, timeouts, señales de cancelación, interceptores, refresh singleflight y protección frente a respuestas de sesiones anteriores.
- `src/lib/session.ts`: bootstrap y transiciones serializadas de login/logout/cambio de servidor; cancelación y limpieza de caché antes de publicar el contexto siguiente.
- Zustand separado para auth, servidores y preferencias locales. Catálogo, perfiles y preferencias remotas pertenecen a React Query.
- Cache keys por URL + UUID de servidor, perfil, locale y parámetros según el recurso. Mutaciones y consultas verifican el contexto al ejecutarse; el player incluye también cuenta y perfil en sus guards.
- Solo el refresh token se persiste en SecureStore, en una clave acotada por identidad de servidor; el access token permanece en memoria. No se guardan contraseñas. AsyncStorage conserva únicamente preferencias, servidores/consentimiento HTTP e historial de búsqueda.
- Componentes nativos reutilizables; Text/Button adaptados de React Native Reusables con atribución MIT. Alias `@/` → `src/`, TypeScript estricto, sin `any` explícito.

## Pantallas y funcionalidades

| Área             | Implementado                                                                                                                                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Conexión         | URL validada, HTTPS predeterminado, discovery real, errores, servidores recientes, consentimiento explícito HTTP local y cambio de servidor                                                                       |
| Autenticación    | Login RHF/Zod, visibilidad de contraseña, sesión persistente, renovación, cierre, cambio obligatorio de contraseña y protección de rutas                                                                          |
| Perfiles         | Selección, creación y perfil activo; información de cuenta/avatar disponible                                                                                                                                      |
| Inicio           | Hero real, reproducción/información, continuar viendo y carruseles devueltos por el backend, pull-to-refresh y skeletons                                                                                          |
| Películas/series | Grids FlashList, paginación infinita, géneros, año, orden y errores/reintento de páginas                                                                                                                          |
| Búsqueda         | Películas/series, debounce 400 ms, cancelación de consultas obsoletas, historial local aislado y borrado                                                                                                          |
| Detalles         | Backdrop/poster, metadata real, reparto con fotos, favoritos, relacionados, progreso, temporadas y episodios virtualizados                                                                                        |
| Reproductor      | Expo Video, controles propios, pausa/play, seek, ±10 s, buffering, tiempos, velocidad, versiones reales, pistas disponibles, reintento, fullscreen/orientación, episodio anterior/siguiente y autoplay cancelable |
| Progreso         | Intervalo de 20 s, pausa, salida, final y segundo plano best effort; invalidación de home/detalles al volver                                                                                                      |
| Configuración    | Tema oscuro/claro/sistema, español/inglés/portugués, preferencias remotas de metadata/audio/subtítulos/calidad/autoplay e información de app                                                                      |

## Decisiones de reproducción

- Un único propietario del VideoPlayer por foco, con release explícito tras retirar listeners/timers. Generaciones y contexto evitan efectos de respuestas tardías.
- Streaming directo en el player nativo, sin descargar/blobs del archivo en JavaScript ni reenviar bearer a almacenamiento. HTTP multimedia solo hereda consentimiento del mismo origen local del servidor; no se aceptan downgrades remotos silenciosos.
- Heartbeat/progreso cada 20 s; renovación de URL dentro de los 45 s previos al vencimiento. Se recuperan posición, pausa/play, velocidad y pistas elegidas tras reemplazar la fuente.
- Cambio de episodio retira primero el lease actual para no consumir otra plaza. El cupo de reproducciones de la cuenta es el número de perfiles existentes, no un límite fijo de una reproducción por cuenta.
- Fullscreen se implementa dentro de la pantalla con controles propios y landscape, no con el fullscreen nativo que puede alterar el ciclo de JS/controles. La vista normal es vertical y se restaura el bloqueo de orientación al salir.
- Las preferencias seleccionan una versión real hasta la altura preferida (o la menor disponible) y pistas por idioma disponible. Auto conserva el orden del backend. Los cambios manuales de pistas se conservan durante la renovación de fuente.
- Calidad de archivo no equivale a forzar niveles ABR de HLS. No se inventan pistas, variantes ni capacidades de decodificación.

## Identidad visual y compatibilidad

Acento `#7407f0`, tema oscuro predeterminado, fondos cinematográficos y tokens heredados del web. Logo, fondo de autenticación e icono reutilizan recursos existentes de Zynema; se retiraron recursos y código del tutorial Expo. NativeWind es el sistema principal; estilos nativos directos quedan para APIs nativas/dimensiones dinámicas. Skeletons animados respetan movimiento reducido.

Configuración: nombre Zynema, esquema `zynema`, IDs `app.zynema.mobile`, icono/splash, safe areas, plugins Video/SecureStore/Localization/ScreenOrientation. Sin permisos de cámara/micrófono ni credenciales de publicación. Desarrollo mediante development client; Expo Go no valida configuración nativa.

## Validación estática

Resultado de la pasada global sobre el cliente integrado:

| Comprobación                                                 | Resultado                                                |
| ------------------------------------------------------------ | -------------------------------------------------------- |
| `pnpm --filter mobile lint`                                  | Exit 0, sin errores ni advertencias                      |
| `pnpm --filter mobile format`                                | Exit 0                                                   |
| `pnpm --filter mobile format:check`                          | Exit 0                                                   |
| `pnpm --filter mobile typecheck`                             | Exit 0                                                   |
| `pnpm --filter mobile exec expo install --check`             | Exit 0, dependencias actualizadas y compatibles          |
| `pnpm peers check`                                           | Exit 0, sin conflictos de peers                          |
| `pnpm --filter mobile exec expo config --type public --json` | Exit 0; SDK 58, Zynema y ambos identificadores correctos |
| `git diff --check`                                           | Exit 0; limitado a archivos ya seguidos por Git          |

Logs finales en `docs/verification/final-*.log`. Los archivos nuevos del cliente están cubiertos por formatter/lint/typecheck; `git diff --check` por sí solo no cubre los nuevos sin seguimiento. Las incidencias iniciales corregidas se conservaron en `docs/verification/integration-*-initial.log` y los registros históricos de features en `docs/verification/catalog` y `docs/verification/player`; no sustituyen a esta pasada global. No hay directorios nativos `android/` ni `ios/` generados.

Se conservaron el SDK 58 y React Native del proyecto inicial; Expo se alineó a 58.1.3, Router a 58.1.0 y dev-client a 58.0.23 mediante `expo install` tras detectar nuevos parches compatibles en la comprobación final.

Se corrigieron durante la integración: opción i18next `initImmediate` → `initAsync`, recuperación de servidor inaccesible durante bootstrap, conservación de formularios de preferencias sin guardar, contraste de botones en tema claro, traducciones de autenticación, aplicación de preferencias de reproducción y orientación del player.

## Límites y pendientes reales

- Pendiente **validación física**, no implementación simulada: codecs/contenedores H.264/HEVC, MP4/HLS, URLs firmadas durante más de cinco minutos, rangos locales, pistas, orientación, TalkBack/VoiceOver, gesto/back, paginación, cambios rápidos de servidor/perfil y recuperación de red/sesión.
- HEVC, pistas embebidas y subtítulos dependen del dispositivo/SO/manifiesto. No se añade transcodificación, DRM, casting ni descargas offline.
- PiP y audio en background están desactivados deliberadamente. No se simula una función no soportada.
- Tras suspensión superior al lease puede ser necesario reintentar la reproducción; cierre forzado/sin red conserva solo el último progreso confirmado. La sincronización final no está garantizada por el SO.
- iPad/ventanas redimensionables y versiones de iOS pueden limitar el bloqueo de orientación.
- HTTP requiere consentimiento UI y excepción nativa por host compilada explícitamente. iOS no admite la excepción ATS por IP literal configurada aquí: usar `.local` resoluble o HTTPS. No se desactiva globalmente la seguridad.
- Las sugerencias de búsqueda, categorías y recomendaciones aparecen solo si existen en los datos/API actuales. No hay dashboard administrativo ni registro público.
- Una revisión independiente de fundamentos detectó tres defectos corregidos; la revisión independiente de catálogo no encontró problemas altos/medios. Los agentes de auth/player y la revisión de sesión se interrumpieron por cuota del proveedor: sus fuentes fueron integradas, revisadas y completadas directamente en la sesión principal; no se presenta esa revisión independiente de sesión como terminada.

## Archivos, dependencias y ejecución

- `DEPENDENCIES.md`: inventario de versiones resueltas y decisiones de compatibilidad.
- `DESIGN.md`: tokens, composición e identidad visual.
- `THIRD_PARTY_NOTICES.md`: atribución de componentes/recursos.
- `docs/FILES.txt`: inventario de archivos del cliente entregado (incluye configuración preexistente conservada, no afirma autoría de cada archivo).
- `README.md`: comandos y pasos para development build/dispositivo físico, endpoints y política de HTTP local.

No hay cambios de backend pendientes para iniciar el cliente con un servidor compatible. El siguiente paso del propietario es instalar un development build y ejecutar la lista de comprobación física del README.
