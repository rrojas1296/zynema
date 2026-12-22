# Zynema

Cliente multimedia web y servidor REST independientes. El servidor administra un catálogo unificado de películas y series con PostgreSQL. El navegador reproduce los archivos originales: **no hay transcodificación, HLS, remux ni generación de versiones**.

Esta entrega se ha comprobado de forma estática, no en ejecución. Consulta [PROGRESS.md](PROGRESS.md) para conocer la cobertura y los pendientes, y [PLAN.md](PLAN.md) para el plan maestro.

## Arquitectura

```text
apps/
  server/
    prisma/         Esquema Prisma 7 y migraciones PostgreSQL
    src/common/    Validación, paginación, respuestas y errores
    src/config/    Contrato de entorno
    src/prisma/    Adaptador PostgreSQL y ciclo de vida
    src/modules/   Auth, setup, cuenta, administración, almacenamiento,
                   catálogo, TMDB, importaciones, subidas y Direct Play
                   Cada módulo separa controllers/, services/, schemas/,
                   guards/, providers/ y utilidades según su responsabilidad.
  web/
    src/components/  Primitivas UI y componentes compartidos
    src/features/    Conexión, auth, setup, admin, catálogo, cuenta y reproductor
    src/locales/     Español, inglés y portugués
    src/stores/      Selección de servidor, sesión por pestaña y estado UI
```

Monorepo con un solo `pnpm-lock.yaml`. REST bajo `/api`; Swagger en `/api/docs`. Las respuestas JSON incluyen `{ message, status, data }`. Los tamaños `BigInt` se serializan como cadenas. El cliente no puede acceder a las credenciales S3/B2 ni a las rutas de disco usadas para reproducir.

## Componentes de interfaz

Los controles interactivos reutilizan `apps/web/src/components/ui/` con el estilo shadcn y primitivas Radix: Select, DropdownMenu, AlertDialog, Checkbox, Slider, Progress, Collapsible y Tabs. No se usan selects HTML ni confirmaciones del navegador. Los formularios con React Hook Form conectan sus valores mediante `ControlledSelect` y `ControlledCheckbox`; los demás selectores usan `SelectField`. Los portales respetan el contenedor de pantalla completa del reproductor.

El catálogo y el administrador comparten superficies gris oscuro neutras. El color de marca se cambia en `apps/web/src/styles/theme.css`, mediante `--brand-accent`; botones, indicadores y anillos de foco lo reutilizan sin teñir los fondos. Si eliges un acento muy claro, ajusta también `--brand-accent-foreground` para conservar el contraste del texto. `--accent` es el fondo neutro de hover/selección de shadcn, no el color de marca.

## Administración y catálogo

- `/admin/media` reúne películas, series e importaciones: pestañas Todo/Películas/Series, búsqueda por título/género, filtro de disponibilidad y tabla paginada. Disponibilidad e habilitación son estados diferentes; un archivo `READY` no garantiza compatibilidad con todos los navegadores.
- **Subir desde mi computador:** selecciona o arrastra videos antes de elegir el título. Se revisan archivos, metadata y destino antes de transferir bytes. Hasta 20 archivos por lote y 64 GiB por archivo; MP4/M4V/MOV/WebM/MKV, sujetos a inspección real. Para películas nuevas, cada archivo tiene identidad propia; para versiones, selecciona un título existente. Los episodios comparten una serie y tienen temporada/número editables, sugeridos por nombres como `S01E03`.
- **Importar desde almacenamiento:** registra hasta cinco archivos ya presentes en una ubicación guardada, sin subirlos ni moverlos. Admite títulos nuevos por archivo o un destino existente; los episodios usan una serie común. Historial en `/admin/media/imports`.
- Las rutas antiguas `/admin/movies`, `/admin/series` y `/admin/imports`, incluidos sus detalles, redirigen a Media conservando identificadores y consultas.
- Las subidas muestran progreso individual/total, inspección, cancelación y reintento de pendientes. El cliente elige el ID de sesión antes de crearla; una cancelación espera la creación en curso. Si la limpieza falla, conserva el ID y permite reintentar antes de reemplazar esa sesión. Una respuesta perdida se reconcilia con el estado real para no volver a subir un archivo ya `READY`. La cola no se recupera automáticamente tras cerrar la pestaña; configura también el ciclo de vida multipart del proveedor.
- El cupo de reproducciones simultáneas por cuenta es el número de perfiles existentes (no eliminados), sin ajuste independiente. `maxProfiles` solo limita cuántos perfiles se pueden crear; ver [regla y despliegue de reproducción](docs/playback.md).
- Cada cuenta nueva recibe un perfil con el nombre del usuario en la misma transacción, también ROOT. Se conserva el selector de perfiles y la edición posterior. Su degradado se guarda en DB y es compartido por web, Android y TV; ver [identidad visual de perfiles y migración](docs/profiles.md).
- Home y detalles comparten hero cinematográfico, imágenes reales con fallback, carruseles accesibles y acciones por perfil. El dashboard usa métricas reales. Las referencias aportadas están en `docs/design-references/`; no son recursos de la aplicación ni se reproduce su marca.

## Sesión del cliente web

Para conservar la sesión al cerrar el navegador, abre Zynema por HTTPS (o `http://localhost` en desarrollo) y selecciona como servidor el mismo origen donde se sirve la web. Vite y la imagen web de Nginx reenvían `/api/` a un único backend configurado mediante `ZYNEMA_API_UPSTREAM` (solo origen, sin `/api` ni barra final). Vite usa `http://127.0.0.1:8000` por defecto; Docker Compose y la imagen de producción usan `http://server:8000`, con ambos contenedores en la misma red de Docker. En Railway, configura `ZYNEMA_API_UPSTREAM` en el servicio `web` con el destino privado del backend (por ejemplo, `http://server.railway.internal:8000`). Nginx toma el DNS del entorno de ejecución. Conserva la cabecera `Host` pública si colocas otro proxy delante.

Si la web ya tenía guardada la URL directa del mismo servidor, cambia al origen de la web al comprobar su identidad. Vuelve a iniciar sesión una vez para crear la cookie; no se migran tokens antiguos. Las conexiones web directas a otro servidor siguen funcionando solo durante la vida de la pestaña, sin depender de cookies de terceros. Para que una de esas conexiones sea persistente, sirve la web y su API desde el mismo origen, configurando el proxy de ese despliegue.

## Configurar el servidor

Requisitos: Node.js 24, pnpm 12.26, PostgreSQL compatible y FFprobe en `PATH` del servidor. El contenedor de desarrollo incluye FFprobe. Para una instalación nueva, copia [`apps/server/.env.development.example`](apps/server/.env.development.example) a `apps/server/.env.development` para Compose, sin sobrescribir credenciales existentes. Si ejecutas el servidor fuera de Docker, usa `apps/server/.env` o exporta las variables en el proceso, y usa el host PostgreSQL del entorno en lugar de `database`.

| Variable                                            | Descripción                                                                                                                                                                                                       |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                      | URI PostgreSQL. Usa el mismo usuario, contraseña y base creados en PostgreSQL. Escapa caracteres especiales según las reglas de URLs.                                                                             |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Variables de inicialización para el contenedor. Cambiarlas no vuelve a inicializar un volumen existente.                                                                                                          |
| `PORT`, `NODE_ENV`                                  | Puerto `8000` por defecto. En producción se requieren orígenes HTTPS.                                                                                                                                             |
| `CORS_ORIGINS`                                      | Lista separada por comas de orígenes exactos del cliente web, sin rutas ni barra final.                                                                                                                           |
| `JWT_SECRET`                                        | 32 bytes aleatorios codificados en 64 dígitos hexadecimales.                                                                                                                                                      |
| `STORAGE_ENCRYPTION_KEY`                            | Otros 32 bytes aleatorios, en hexadecimal. No reutilices el secreto JWT. Haz respaldo seguro: cambiar la clave sin migrar deja las credenciales cifradas inaccesibles.                                            |
| `INSTALLATION_TOKEN`                                | Secreto de 32–256 caracteres exigido para el onboarding inicial.                                                                                                                                                  |
| `LOCAL_STORAGE_ROOTS`                               | Rutas absolutas permitidas, separadas por comas. En Docker se propone `/media`. Usa volúmenes de medios dedicados y no permitas que procesos no confiables muevan o reemplacen directorios durante una operación. |
| `TMDB_ACCESS_TOKEN`                                 | Token privado de lectura TMDB. Si está vacío, se conserva el flujo de metadata manual.                                                                                                                            |
| `ZYNEMA_MEDIA_DIR`                                  | Variable del entorno de Compose. Ruta del host montada en `/media`, por defecto `./media`. La carpeta debe permitir lectura y, para subidas, escritura.                                                           |

Puedes generar cada secreto por separado con `openssl rand -hex 32`. No copies secretos al frontend ni al repositorio. `TMDB_ACCESS_TOKEN` e `INSTALLATION_TOKEN` se configuran exclusivamente en el entorno del servidor: no hay formulario ni API para modificarlos. Para cambiar sus valores, reinicia el proceso o recrea el contenedor después de actualizar su archivo de entorno. Introducir el token de instalación en el onboarding solo valida el permiso; no modifica su configuración. No se necesita un archivo `.env` en la raíz ni variables Vite para estos secretos.

### Fotos de perfil con Cloudinary

El formulario permite **Subir foto** (opción inicial) o introducir una URL HTTPS. Para habilitar la subida, configura las tres variables siguientes en `apps/server/.env.development` si usas Compose, o en `apps/server/.env` fuera de Docker:

```dotenv
CLOUDINARY_CLOUD_NAME=tu_cloud_name
CLOUDINARY_API_KEY=tu_api_key
CLOUDINARY_API_SECRET=tu_api_secret
```

Obtén los valores en la consola de Cloudinary y reinicia/recrea el servidor después de cambiarlos. No uses variables `VITE_*` ni un preset público de subida. Si dejas las tres vacías, el servidor sigue funcionando y la alternativa de URL permanece disponible; una configuración parcial se rechaza al iniciar.

La subida autenticada admite JPG, PNG y WebP de hasta 5 MiB. El servidor valida tipo, tamaño y firma de archivo, firma la petición a Cloudinary y solicita una imagen limitada a 512 × 512; al cliente solo devuelve la URL HTTPS. No se añaden dependencias SDK. El avatar se guarda al confirmar el formulario. Reemplazar/eliminar un perfil no borra automáticamente archivos de Cloudinary: revisa la retención en tu cuenta y elimina allí los recursos que ya no necesites; una interrupción posterior a subir la foto también puede dejar un recurso sin asociar.

### Fotos de perfil con Cloudinary

Los perfiles permiten **Subir foto** (opción inicial) o usar una **URL HTTPS**. La subida acepta JPEG, PNG y WebP de hasta 5 MiB, muestra una vista previa y se realiza al guardar. Para habilitarla, configura las tres variables en `apps/server/.env.development` si usas Compose, o en `apps/server/.env` para Nest directo:

```dotenv
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

Obtén los valores de tu cuenta de Cloudinary y reinicia/recrea el servidor después de configurarlos. Son opcionales, pero deben estar las tres o ninguna. No uses prefijos `VITE_`, un preset unsigned ni credenciales en el navegador: el servidor autentica, limita y firma la subida. Sin configurar Cloudinary se conserva la opción URL y se pueden guardar perfiles sin foto.

Las imágenes se entregan mediante URLs públicas de Cloudinary, no como archivos privados del catálogo. Cambiar/quitar una foto o eliminar un perfil no borra automáticamente el recurso remoto; una subida completada cuyo guardado se cancela o falla también puede dejar un recurso. Revisa retención, cuotas y limpieza en tu cuenta Cloudinary. Un reintento en el mismo formulario reutiliza la URL ya subida si solo falló el guardado del perfil.

## PostgreSQL, migraciones y arranque manual

**Aplica las migraciones al instalar y al actualizar el servidor, antes de servir la nueva versión.** Para `20261222010000_profile_based_stream_limit`, detén las instancias antiguas antes de migrar: se elimina `User.maxStreams`, que esas versiones todavía consultan. También puedes desplegar primero el servidor actualizado y retirar después la columna; ver el [procedimiento de compatibilidad](docs/playback.md#cambio-de-política-de-reproducciones). Generar Prisma Client, compilar o reiniciar el contenedor no actualiza el esquema de PostgreSQL. Para una base existente, revisa el destino y toma un respaldo. Usa un rol dedicado propietario del esquema para migraciones; no uses un superusuario para la aplicación en producción.

```bash
pnpm install --frozen-lockfile
pnpm --filter server db:validate
pnpm --filter server db:generate
```

Si usas PostgreSQL local, crea la base y el rol dedicado con tu herramienta habitual, ajusta `DATABASE_URL` y aplica las migraciones ya preparadas:

```bash
pnpm --filter server exec prisma migrate deploy
```

Para desarrollo con Compose, configura el archivo de entorno y prepara primero la base antes de iniciar las aplicaciones:

```bash
docker compose -f compose.dev.yaml up -d database
docker compose -f compose.dev.yaml run --rm server pnpm exec prisma migrate deploy
docker compose -f compose.dev.yaml up
```

Para levantar solo el servidor y PostgreSQL, sin iniciar la web, usa `pnpm dev:backend` desde la raíz (`pnpm dev:backend -d` para dejarlos en segundo plano). Si la web ya está en ejecución, este comando no la detiene.

Para trabajar sin Compose, usa terminales separadas tras aplicar la migración y generar el cliente:

```bash
pnpm --filter server start:dev
pnpm --filter web dev
```

Abre `http://localhost:5173/connect`, introduce `http://localhost:8000` (o la dirección real del servidor), configura el ROOT con tu token e indica una ubicación de almacenamiento. Los clientes remotos acceden al servidor por su URL pública, no por el nombre del servicio Docker. Si el cliente usa HTTPS, publica también el API con HTTPS; el navegador puede bloquear HTTP local por contenido mixto o políticas de red privada.

Para preparar SQL de futuras migraciones sin conexión, compara dos copias de esquema con `pnpm --filter server exec prisma migrate diff --from-schema prisma/antes.prisma --to-schema prisma/schema.prisma --script`. Guarda y revisa el SQL antes de aplicar; conserva también las restricciones escritas a mano (ROOT único, targets exclusivos y tipos inmutables). No se necesitan seeders: el onboarding crea el primer usuario y su perfil.

### Búsqueda devuelve 500 después de actualizar

Si el catálogo abre pero buscar texto falla, revisa las migraciones y los logs de PostgreSQL. El error `column Media.searchTitle does not exist` indica que falta `20261219000000_catalog_search_titles`, que añade las columnas generadas de búsqueda sin tildes en `Media`, `MediaTranslation` y `EpisodeTranslation`.

Con el servidor de Compose ya iniciado, tras respaldar la base:

```bash
docker compose -f compose.dev.yaml exec server pnpm exec prisma migrate status
docker compose -f compose.dev.yaml exec server pnpm exec prisma migrate deploy
docker compose -f compose.dev.yaml exec server pnpm exec prisma migrate status
```

Para Nest directo o despliegue, usa los mismos comandos Prisma con `pnpm --filter server exec` y el `DATABASE_URL` del entorno correcto. `migrate deploy` aplica las migraciones pendientes; no uses `migrate reset` ni `db push` como reparación. La migración conserva los títulos originales y calcula las columnas de búsqueda para los registros existentes. No requiere reconstruir TV.

La regresión se comprueba con `CATALOG_TEST_DATABASE_URL` apuntando a una base desechable con las migraciones aplicadas y `pnpm --filter server test:catalog`: verifica las tres columnas generadas y consultas con los parámetros de TV (`q`, `locale`, `profileId`, `page`, `limit=24`). No ejecutar estas pruebas de fixtures sobre una base de producción.

### Transición de TMDB y perfiles existentes

Antes de desplegar esta versión sobre una base anterior, configura `TMDB_ACCESS_TOKEN` en el entorno si utilizas TMDB. La migración preparada `20261206000000_environment_tokens_profiles` elimina el campo `ServerSettings.tmdbToken`: **su valor cifrado no se exporta ni se copia**. El entorno es la única fuente de configuración y ya no existe fallback a PostgreSQL. Conserva la migración anterior de TMDB como historial; el despliegue aplica la cadena completa en orden.

La misma migración crea, de forma idempotente y bajo bloqueo transaccional, un perfil con el nombre de cada usuario activo que no tenga ningún perfil activo. No altera perfiles existentes. Revisa el SQL y haz respaldo antes de que el propietario la aplique. Conserva `STORAGE_ENCRYPTION_KEY`: las credenciales de almacenamiento siguen cifradas con esa clave.

## Proveedores y Direct Play

- **Local:** Zynema accede a directorios reales de la máquina que ejecuta el servidor. Los originales importados no se mueven. Las subidas administradas se escriben mediante streams. El endpoint local usa una habilitación temporal diferente del JWT de administración y soporta `Range`, `HEAD`, `206` y `416`.
- **Amazon S3 y Backblaze B2:** utiliza buckets privados. Permite `GET`, `HEAD` y `PUT` desde los orígenes del cliente en CORS del bucket. Para multipart, habilita los permisos de crear, listar partes, completar y abortar subidas; configura una regla de ciclo de vida que aborte multipart incompletos, incluida la recuperación tras un reinicio o una desconexión. Las versiones remotas usan URLs temporales de acceso directo: una URL ya emitida puede seguir siendo válida hasta su vencimiento, aunque se revoque la sesión.
- **Autenticación:** la sesión y el perfil seleccionado se conservan al recargar mediante `sessionStorage`, vinculados a la URL e identidad del servidor. La restauración valida la estructura guardada antes de usarla; la renovación guarda los tokens rotados y cerrar sesión/cambiar de servidor elimina la sesión anterior. No se requieren cookies cross-site ni se guardan tokens de sesión en `localStorage`. No se persisten contraseñas, `INSTALLATION_TOKEN`, TMDB ni credenciales de almacenamiento. Esta persistencia depende de la sesión de la pestaña; no es una función de «recordarme» permanente. Si el navegador bloquea el almacenamiento, la autenticación funciona solo en memoria. `sessionStorage` es accesible a JavaScript y requiere proteger el cliente frente a XSS; no ofrece las garantías de una cookie HttpOnly. El servidor sigue verificando autorización y vigencia en cada operación, usa Argon2id y rotación atómica de refresh. El access token caduca a los 10 minutos y se renueva ante un 401; la sesión tiene un máximo fijo de 30 días desde su creación. Los refresh tokens usan el formato `<sessionId>.<secret>`. Una renovación rechazada con 401 elimina la sesión; errores transitorios de red, timeout, 429 o 5xx la conservan para permitir reintentar. Las peticiones tardías con el access token anterior reutilizan el ya renovado, con un único replay por petición. El rate limiting actual es local al proceso.
- **Metadata de series:** en subidas e importaciones, indica la temporada (0 para especiales) y el número de episodio o elige un capítulo de la lista de TMDB. La vista previa muestra título, sinopsis e imagen disponibles; los episodios que la consulta confirma inexistentes impiden continuar. Funciona con series TMDB nuevas y existentes; las manuales conservan la numeración sin consulta. Al guardar se obtiene la metadata actual de TMDB. Al subir o importar capítulos de una serie vinculada a TMDB se guardan sus títulos y sinopsis en es/en/pt, el fotograma y la metadata localizada de la temporada. Home muestra serie, temporada, número y título del capítulo en Continuar viendo y Nuevos episodios. Para corregir capítulos ya existentes, usa Actualizar metadata en la ficha administrativa de la serie: también refresca los episodios registrados. No se crean capítulos reproducibles sin archivos ni se inventa metadata para series manuales. Este cambio reutiliza las tablas actuales, sin SQL adicional.
- **TMDB:** utiliza exclusivamente `TMDB_ACCESS_TOKEN` en el entorno del servidor. Es el token de lectura de API, no la clave corta. Si no está configurado, usa metadata manual. No hay persistencia de este token en PostgreSQL ni endpoints de ajustes para escribirlo; nunca se devuelve al navegador. No se incluye un token real en esta entrega.
- **Video:** TMDB aporta metadatos, no derechos de reproducción. Reproduce solo contenido autorizado. MP4, MOV, MKV y WebM se inspeccionan, pero Direct Play depende del navegador, del perfil real de video y de los códecs de audio. Los perfiles desconocidos se rechazan conservadoramente; las importaciones previas sin identificadores reales requieren nueva inspección/importación. La selección de pistas depende de las APIs nativas disponibles.
- **Producción:** coloca el servidor detrás de HTTPS y excluye tokens, cuerpos de autenticación y query strings firmados de los logs. No expongas PostgreSQL directamente. Revisa orígenes, límites de subida del proxy, permisos y estrategia de respaldo antes de publicar.

## Calidad estática

```bash
pnpm lint:fix
pnpm format
pnpm lint
pnpm format:check
pnpm --filter server test:metadata
```

`test:metadata` compila en `node_modules/.cache/metadata-tests` y ejecuta pruebas con respuestas TMDB simuladas, sin token real ni base de datos. Comprueba la validación de temporada/serie, especiales, traducciones y que la vista previa y el alta de episodios usen la misma metadata.

Véanse los resultados efectivos y las limitaciones en [PROGRESS.md](PROGRESS.md).
