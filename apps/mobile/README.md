# Zynema Mobile

Cliente nativo Android/iOS del monorepo Zynema. Conserva el proyecto Expo inicializado y consume el mismo backend que `apps/web`, sin modificar contratos ni incorporar el dashboard administrativo.

Los avatares usan los tres colores `avatarGradient` guardados por el servidor, idénticos a web y TV, incluso como respaldo de una foto fallida. [Contrato de perfiles, migración y pruebas](../../docs/profiles.md).

## Entorno

- Node y pnpm según el `package.json` raíz (pnpm 12.26.0).
- Expo SDK 58, React Native 0.88.2, React 19.3.0; TypeScript estricto.
- No hay una URL de backend fija: se elige un servidor desde la aplicación.
- Usa una cuenta ya existente en un servidor Zynema configurado. No hay registro público.

## Comandos

Desde la raíz del monorepo:

```sh
pnpm install
pnpm --filter mobile dev
pnpm --filter mobile android
pnpm --filter mobile ios
pnpm --filter mobile lint
pnpm --filter mobile format
pnpm --filter mobile format:check
pnpm --filter mobile typecheck
```

`dev`, `android` e `ios` inician Metro para un development client **ya instalado**. Los comandos `android`/`ios` pueden abrir un dispositivo disponible; no se ejecutaron durante esta implementación. Para obtener ese cliente por primera vez, el propietario puede ejecutar, con las herramientas de Android/Xcode instaladas:

```sh
cd apps/mobile
pnpm exec expo run:android --device
pnpm exec expo run:ios --device
```

Estos comandos **sí generan/compilan proyectos nativos** y se proporcionan exclusivamente para ejecución posterior por el propietario. También están disponibles los scripts `development:android` y `development:ios`. No se generaron credenciales, artefactos ni proyectos `android/` o `ios/` durante la implementación. No se ha configurado un proyecto EAS ni una identidad de publicación.

`pnpm --filter mobile dev:go` ofrece una vía de exploración en Expo Go si el SDK del cliente es compatible. No sustituye a un development build para validar plugins nativos, splash, iconos, seguridad de red u orientación.

## Superficies y paleta

La [guía visual](DESIGN.md) documenta las superficies grafito: degradados lineales oscuros para pantallas, paneles, formularios y controles, sin fondos azules. Las selecciones usan un grafito ligeramente más claro, sin depender solo del color.

Verificación desde la raíz:

```sh
node --test apps/mobile/tests/*.test.mjs
pnpm --filter mobile lint
pnpm --filter mobile typecheck
pnpm --filter mobile exec expo export --platform android --output-dir /tmp/zynema-android-surfaces
```

El export valida el bundle Android y sus assets; no genera un APK ni valida el renderizado nativo. Las pruebas de tema comprueban tokens/contraste y contratos básicos de los componentes desde su código, no gestos o layout en un dispositivo.

## Probar en un dispositivo físico

1. Instala un development build compatible con SDK 58 en el teléfono. En iOS, configura firma/dispositivo con tu cuenta desde Xcode; en Android, habilita depuración USB si usas compilación local.
2. Conecta ordenador y teléfono a una red accesible y ejecuta `pnpm --filter mobile dev` (puedes añadir `--tunnel` al comando Expo para Metro; eso no publica tu API).
3. Abre el enlace/QR en el development client. Introduce la URL **HTTPS** del servidor; no utilices `localhost` para referirte al ordenador desde el teléfono.
4. Comprueba discovery, inicio de sesión, creación/selección de perfil, catálogos paginados y detalle de una película y una serie.
5. Prueba MP4/HLS y URLs firmadas reales, pausa/reanudación, progreso entre dispositivos, siguiente episodio, cambios de pistas y recuperación de errores.
6. Verifica segundo plano, botón Atrás, orientación, cierre de sesión y cambio entre dos servidores. La caché y la sesión anterior no deben reaparecer.
7. Repite en Android e iOS; revisa también texto grande, VoiceOver/TalkBack, red desconectada y expiración de sesión.

No se afirma validación física: para la actualización de superficies se ejecutaron comprobaciones estáticas, pruebas Node y un export Android, sin ejecutar la app en un dispositivo.

### Servidores personales con HTTP local

HTTPS es el valor predeterminado y la opción recomendada. La autorización HTTP de la interfaz y la política nativa de red son capas independientes: ambas deben permitir el destino. No se admiten credenciales embebidas en la URL.

Para compilar posteriormente un development build con excepciones **por host**, establece una lista explícita de nombres locales o IPv4 privadas, sin protocolo ni puerto:

```sh
ZYNEMA_LOCAL_HTTP_HOSTS=zynema.local,192.168.1.25 pnpm exec expo run:android --device
ZYNEMA_LOCAL_HTTP_HOSTS=zynema.local pnpm exec expo run:ios --device
```

`app.config.js` permite únicamente localhost, nombres `.local` e IPv4 privadas/loopback. Android genera una configuración de seguridad con HTTPS obligatorio como base y excepciones solo para los hosts listados. iOS agrega excepciones ATS únicamente para nombres, **no IP literales**: usa un nombre `.local` resoluble o HTTPS. Cambiar la lista requiere reconstruir el cliente; Expo Go no incorpora esa configuración. Usa el consentimiento HTTP explícito de la pantalla de conexión cuando corresponda. No existe una desactivación global de TLS/ATS ni un almacén de certificados de confianza personalizado.

En producción es preferible un dominio HTTPS con un certificado válido. El teléfono debe poder resolver y alcanzar el servidor y los dominios de las URLs multimedia firmadas.

## Arquitectura

```text
src/app/                 Rutas y layouts pequeños de Expo Router
src/features/            auth, servers, catalog, home, movies, shows, search,
                         player, profile y settings
src/components/          UI nativa, layout y estados compartidos
src/lib/                 Axios, sesión, QueryClient, keys e interop NativeWind
src/providers/           Bootstrap, tema, Query, localización
src/stores/              Estado cliente: auth, servidor y preferencias
src/i18n/                Recursos español/inglés/portugués
src/constants/           Design tokens heredados de apps/web
```

Flujo de datos: **pantalla → hook de React Query → servicio → Axios → backend**. Las rutas no implementan lógica de negocio. React Query administra catálogo, detalles, perfiles y preferencias remotas; Zustand no almacena el catálogo. Las keys incluyen identidad de servidor y perfil según el recurso. Las credenciales se almacenan con SecureStore, no con AsyncStorage. Este último conserva solo preferencias, historial de búsqueda y servidores no sensibles.

NativeWind 4 usa Tailwind 3 y los tokens compartidos. `tailwind-merge` se mantiene en la línea 2 compatible con Tailwind 3; no se usa la línea 3 orientada a Tailwind 4. Los componentes Text/Button se adaptan de React Native Reusables (distribución de fuentes, no paquete monolítico): ver `THIRD_PARTY_NOTICES.md`. No se agregó ESLint ni Prettier: se usan Oxlint/Oxfmt del monorepo.

## Contratos del backend

La URL introducida identifica el servidor; los servicios añaden el prefijo `/api`. Las respuestas JSON usan `HttpResponse<T> = { message, status, data }`; las listas paginadas usan `{ items, total, page, limit, totalPages }`. No se envía una cookie de navegador como mecanismo de autenticación móvil.

| Área         | Endpoints reales                                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Discovery    | `GET /health`, `GET /server/info`, `GET /setup/status`                                                                  |
| Sesión       | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/change-password`                             |
| Perfiles     | `GET /profiles`, `POST /profiles`                                                                                       |
| Preferencias | `GET /account/preferences`, `PUT /account/preferences`                                                                  |
| Inicio       | `GET /home`                                                                                                             |
| Catálogo     | `GET /movies`, `GET /series`, `GET /genres`, `GET /search`                                                              |
| Detalles     | `GET /movies/:id`, `GET /series/:id`                                                                                    |
| Favoritos    | `GET /favorites`, `PUT /favorites`                                                                                      |
| Reproducción | `GET /playback/versions`, `POST /playback`, `POST /playback/heartbeat`, `POST /playback/progress`, `POST /playback/end` |

Las temporadas y episodios vienen dentro del detalle de serie: no se inventaron endpoints específicos. Cast, estudio y duración se muestran solo cuando existen en la metadata recibida. No se consulta TMDB desde móvil.

El login incluye la identidad de instalación/dispositivo `MOBILE` exigida por el servidor. El access token viaja como Bearer y el refresh token rotativo se envía en JSON. No se requieren cambios en el backend para autenticación móvil.

## Límites de plataforma y reproducción

- Expo Video usa los decodificadores de Android/iOS: H.264 y HEVC dependen del contenedor, perfil, dispositivo y versión del SO; no hay transcodificación móvil ni garantía de HEVC universal.
- Las URLs multimedia se reproducen directamente; no se descargan completas antes de empezar ni se exponen claves de almacenamiento.
- Las pistas disponibles dependen del archivo/manifiesto y de lo que Expo Video exponga en cada plataforma. No se inventan pistas ni resoluciones.
- Seleccionar una versión de archivo del backend no equivale a forzar una variante de calidad HLS adaptativa. El ABR nativo elige esa calidad.
- PiP y reproducción de audio en segundo plano están desactivados en la configuración actual. No se solicitan permisos de micrófono/cámara.
- La sincronización al salir/a segundo plano es best effort: el SO puede suspender o terminar el proceso sin conceder tiempo de red. El progreso periódico reduce esa pérdida.
- La orientación se controla mediante Expo Screen Orientation y navegación. iPad/iOS puede imponer restricciones de ventana/multitarea; se requiere comprobar en hardware.
- No incluye descargas offline, casting, DRM añadido, registro, ni administración del servidor.

## Documentación consultada

Context7 y documentación oficial del SDK 58 de Expo (Video, SecureStore, Router, Localization, Image, Screen Orientation), NativeWind 4, React Native Reusables, TanStack Query, Axios, React Hook Form, Zod e i18next. Se conservaron las versiones compatibles recomendadas por `expo install`; no se actualizó el SDK ni se reinicializó el proyecto.

Los resultados finales de validación y el inventario de implementación se documentan en `IMPLEMENTATION.md`.
