# Zynema — plan maestro de implementación

Este documento conserva el alcance de trabajo para futuras sesiones. El estado real y los resultados de validación están en [PROGRESS.md](PROGRESS.md); el plan no es una certificación de entrega.

## Alcance y reglas

- MVP web independiente, backend REST NestJS, PostgreSQL/Prisma 7, almacenamiento local/S3/B2 y metadata TMDB. Sin bibliotecas, registro público, aplicaciones TV, pagos, Redis, workers independientes ni transcodificación.
- Reutilizar el workspace y los recursos visuales existentes. No ejecutar aplicaciones, tests, builds, Compose, migraciones ni seeders. Sí preparar SQL y generar/validar Prisma Client sin base activa. Ejecutar `pnpm lint:fix`, `pnpm format`, `pnpm lint`, `pnpm format:check` después de hitos.
- Mantener React por features, un componente por archivo, hooks/servicios tipados, React Query y Zustand sin persistir secretos. Mantener Nest modular con autorización de recurso, validación de DTO y OpenAPI, sin capas artificiales.
- La iteración aprobada comprende el rediseño administrativo, la sección unificada Media, Home y detalles, tokens exclusivamente por entorno y perfil inicial automático. Los criterios se conservan aquí como especificación; su implementación y sus límites de verificación se registran en `PROGRESS.md`.

## Fases y criterios de salida

| Fase                        | Entrega y verificación estática                                                                                                                                                                                                                                              |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Fundamentos              | Inventario, dependencias compatibles, lockfile único, Oxlint/Oxfmt, Tailwind v4, shadcn, aliases, Axios, Query, i18next, Zustand, Prisma 7 con PostgreSQL y configuración de entorno/Docker.                                                                                 |
| 2. Conexión y autenticación | Descubrimiento y validación de API/identidad, cambio seguro de servidor, onboarding de cuatro pasos con token y ROOT único, login, JWT, Argon2id, rotación/revocación de sesiones, roles y cambio obligatorio.                                                               |
| 3. Administración y cuenta  | Sidebar shadcn persistente y móvil, métricas reales y usuarios, perfiles, dispositivos, límites independientes, preferencias y seguridad. Formularios en páginas.                                                                                                            |
| 4. Almacenamiento           | Local acotado contra rutas/symlinks, S3 y B2 privados, credenciales cifradas, explorador de directorios reutilizable, comprobación de lectura/escritura, subida local con streams y remota prefirmada/multipart, cancelación y limpieza.                                     |
| 5. Catálogo e importación   | TMDB privado y persistido en es-MX/en-US/pt-BR, créditos y géneros editables, importación simple o múltiple con revisión de coincidencias y asignación de episodios, UUID para gestionados, inspección FFprobe sin shell, múltiples versiones, disponibilidad y escaneo.     |
| 6. Cliente multimedia       | Perfiles, Home dinámico, carruseles, hero, catálogo de películas y series, búsqueda global, detalles, reparto, favoritos e historial por perfil, secciones de recomendación y relacionados.                                                                                  |
| 7. Direct Play              | Selección por compatibilidad de archivos existentes; Range/HEAD local, URLs remotas temporales, límites atómicos y heartbeats. Controles accesibles, buffering real, progreso, pistas reales, cambio de calidad, navegación entre episodios y autoplay de 10 s configurable. |
| 8. Integración              | Actividad, restauración y eliminación lógica con filtros anidados, accesibilidad, responsive, i18n completo, revisión de seguridad, documentación de PostgreSQL, migraciones y arranque manual, registro final de cobertura.                                                 |

## Contratos transversales

- API bajo `/api`: salud, identidad y estado de instalación públicos; administración separada de catálogo. Éxitos JSON `{ message, status, data }`, errores con códigos estables, `BigInt` como cadena y paginación server-side. Binarios no se envuelven.
- Cada búsqueda web cancela peticiones obsoletas y usa debounce de 350 ms. Los filtros reinician la página. Consultas se invalidan tras mutaciones y se aíslan por servidor/perfil.
- Fotos de perfil: Subir foto como opción inicial o URL HTTPS. JPEG/PNG/WebP de hasta 5 MiB con vista previa; subida Cloudinary autenticada y firmada por el servidor al guardar. `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET` solo por entorno del servidor (las tres o ninguna), nunca Vite/UI. Sin SDK nuevo. Documentar URLs públicas y retención/limpieza remota manual.
- Una película o episodio puede tener múltiples archivos sin duplicar historial. No se muestra nada sin archivo válido. Nunca mover archivos externos ni eliminar bytes por defecto. PostgreSQL debe garantizar exclusividad película/episodio, unicidad ROOT y asociaciones únicas.
- Recomendaciones: género 35 %, similitud 25 %, reparto/creadores 15 %, valoración 10 %, popularidad 10 %, novedad 5 %. Priorizar completados y favoritos; para perfiles nuevos usar popularidad, valoraciones, variedad y novedad.
- Mantener el tema oscuro como base vigente. La estructura del administrador se adapta a la referencia clara sin cambiar automáticamente el tema; una variante clara para admin queda pendiente de confirmación. Catálogo y reproductor permanecen oscuros. Paleta actualizada a grises neutros: `#0B0B0B`, `#141414`, `#1C1C1C`, `#2B2B2B`, `#FAFAFA`, `#A3A3A3`. Color de marca configurable mediante `--brand-accent` (por defecto `#7407F0`) y su foreground; foco derivado del acento. Catálogo y administrador comparten los mismos tokens. Solo `index.css` y `theme.css`; tipografía Geist; controles de 40 px máx. Auth centrado sobre el fondo existente, sin segundo panel. Zona admin sobria; en catálogo el fotograma real lleva el peso visual. Movimiento moderado y reducido cuando se solicita.
- Idioma predeterminado español, inglés y portugués; audio/subtítulos independientes y solo capacidades reales del navegador.

## Mapa de rutas

- Entrada: `/connect`, `/login`, `/auth/change-password`, `/setup/{server,admin,storage,review}`.
- Admin: `/admin`, sección unificada `/admin/media` con filtros de películas/series, páginas de alta, detalle, edición, subida e importación y acceso al historial de operaciones. Se conservan las subsecciones `genres`, `storage`, `users`, `devices`, `activity`, `processing`, `trash`, `settings`. Las antiguas rutas `movies`, `series` e `imports` usan redirecciones o adaptadores que preserven identificadores y destinos; no se eliminan funcionalidades ni datos.
- Cliente: `/profiles`, `/profiles/new`, `/profiles/:id/edit`, `/home`, `/movies`, `/series`, `/search`, `/my-list`, `/movie/:id`, `/series/:id`, `/watch/:id` con identificador inequívoco.
- Cuenta: `/account` y subsecciones `security`, `preferences`, `devices`, `profiles`, `server`.

## Iteración aprobada: administración y Media

### Referencia y composición administrativa

- Referencia visual: `/tmp/pi-clipboard-65a4390c-b4e4-43e4-8980-5372a6e6adab.png`. Adoptar jerarquía, sidebar agrupada, breadcrumbs, cabecera con acción principal y tablas compactas con filtros, estados y paginación. No reproducir la inclinación ni el fondo decorativo de la presentación.
- Aplicar un lenguaje coherente al dashboard y demás pantallas administrativas. Mostrar métricas y actividad reales; no inventar gráficos, contadores ni datos de ejemplo en producción.
- Sidebar principal: Dashboard, Media, Almacenamiento, Usuarios, Dispositivos, Géneros, Actividad, Procesamiento, Papelera y Configuración, respetando los permisos actuales. Cuenta y cambio de perfil en un menú accesible.
- Usar componentes shadcn/Radix para Select, DropdownMenu, AlertDialog, Checkbox, Slider, Progress, Collapsible y pestañas cuando corresponda. Mantener formularios accesibles, navegación por teclado, responsive y traducciones es/en/pt.

### Media como punto único de gestión

- Sustituir las tres entradas principales Películas, Series e Importaciones por Media. Pestañas Todo/Películas/Series, búsqueda y filtros paginados en servidor. Tabla con portada, título, tipo, año, disponibilidad y acciones; distinguir disponibilidad reproducible de habilitación administrativa.
- Acción «Añadir media» con dos vías explícitas: «Subir desde mi computador» e «Importar desde almacenamiento». El historial y seguimiento de importaciones se consultan dentro de Media. Procesamiento conserva su función de diagnóstico técnico.
- Subir significa transferir archivos del dispositivo del usuario al almacenamiento configurado. Importar significa registrar archivos ya presentes en el servidor, S3 o B2, sin volver a transferirlos. Reutilizar APIs y componentes existentes siempre que cumplan el flujo.
- Acceso al selector de archivos del computador desde el primer paso, mediante un botón shadcn que abre el explorador del sistema, además de arrastrar y soltar. Mostrar nombre, tamaño, formato admitido, errores y posibles duplicados; permitir retirar archivos antes de enviar. El input de archivos subyacente es necesario para el permiso del navegador, no un selector visual de rutas del servidor.
- Película: elegir archivo(s), vincular a película nueva o existente, resolver TMDB o metadata manual, seleccionar destino y revisar antes de subir. Varias versiones pertenecen a la misma película cuando el usuario lo indique; archivos de títulos distintos requieren asociación explícita por archivo.
- Serie: elegir archivos, crear o seleccionar serie, asignar temporada y episodio a cada archivo, seleccionar destino y revisar. Sugerir asignación por nombres como S01E03, siempre editable; no asignar silenciosamente toda la selección al mismo capítulo. La serie es un contenedor y los archivos se vinculan a episodios.
- Conservar progreso por archivo y total, cancelación, reintentos y limpieza de subidas fallidas. Mantener las verificaciones de autorización, formato, tamaño y asociación en el backend; no depender solo del formulario.

## Persistencia de sesión al recargar

- Conservar sesión de usuario y perfil seleccionado en `sessionStorage` para recargas en la misma pestaña, sin añadir «recordarme» permanente ni cookies cross-site.
- Validar la estructura recuperada y restaurar únicamente si coinciden URL e identidad del servidor seleccionado. La autorización y la vigencia siguen verificándose en el servidor.
- Guardar los tokens rotados; descartar la sesión al salir o cambiar de servidor. No persistir contraseñas, tokens de instalación/TMDB ni credenciales de almacenamiento. El fallo del almacenamiento no debe impedir autenticación en memoria.
- Esta decisión sustituye la sesión exclusivamente en memoria para atender la recarga solicitada; `sessionStorage` sigue siendo accesible a JavaScript y no proporciona aislamiento HttpOnly.

## Iteración aprobada: configuración privada y perfiles

### TMDB e instalación exclusivamente por entorno

- `TMDB_ACCESS_TOKEN` e `INSTALLATION_TOKEN` se configuran exclusivamente mediante archivos de entorno del servidor: `apps/server/.env.development` cuando Compose lo inyecta y `apps/server/.env` para el arranque directo actual. No son variables del frontend ni requieren un archivo de entorno en la raíz.
- Retirar el formulario y los endpoints de escritura del token TMDB, así como la lectura y persistencia del token en `ServerSettings`. El valor del entorno es la única fuente; no debe existir fallback a un token guardado en base de datos.
- Preparar, sin aplicar, la migración que retire el campo de token TMDB previamente añadido. Coordinar el cambio de código y esquema, documentar la transición y pedir al propietario configurar el token en el entorno antes de retirar la configuración anterior. No copiar ni registrar secretos durante la transición.
- `INSTALLATION_TOKEN` no puede crearse, editarse ni regenerarse desde la interfaz o la API. Introducirlo en el onboarding para acreditar permiso sigue siendo necesario y no equivale a cambiar su configuración. Nunca devolverlo en respuestas, logs o almacenamiento persistente del navegador.
- TMDB continúa siendo opcional para el modo manual. Se puede mostrar un estado no sensible de configuración, nunca el token. Cambios en archivos de entorno requieren reinicio del proceso o recreación del contenedor correspondiente. Mantener `STORAGE_ENCRYPTION_KEY` para las credenciales de almacenamiento que aún la requieren.

### Perfil inicial al crear cuentas

- Crear un perfil inicial automáticamente en la misma transacción que cada usuario, tanto en el onboarding de ROOT como en el alta administrativa de ADMIN/USER. No debe quedar una cuenta recién creada sin perfil si falla alguna operación.
- Usar por defecto el nombre del usuario para el perfil, con avatar opcional y preferencias iniciales coherentes. El usuario puede editarlo y crear perfiles adicionales según los límites vigentes; no crear duplicados en reintentos ni consumir un cupo adicional fuera del perfil creado.
- Ajustar login y navegación para que el primer acceso no exija crear manualmente ese perfil. Conservar el selector cuando corresponda y el aislamiento de favoritos, historial y preferencias.
- Preparar una regularización idempotente para cuentas existentes sin perfiles, sin alterar las que ya tienen uno. Documentar su ejecución manual; no ejecutar seeders ni migraciones durante esta tarea.

## Iteración aprobada: Home y páginas de detalles

- Referencia visual: `/tmp/pi-clipboard-93306117-2903-4161-b819-3725b9f11913.png`. Adoptar una composición cinematográfica oscura con fotograma panorámico protagonista, degradados para legibilidad, información alineada a la izquierda y carruseles de portadas debajo. No copiar la marca Netflix, el rojo de sus acciones, el marco naranja ni títulos o imágenes ficticios; mantener identidad Zynema, Geist y acento morado.
- Home: navegación discreta, hero con título real, año, valoración y datos disponibles, sinopsis breve y acciones Reproducir/Continuar y Mi lista. Secciones como Continuar viendo, Recomendados, Recientes y Favoritos deben corresponder a datos reales del perfil. Mantener las ponderaciones de recomendación existentes y no añadir pestañas decorativas sin una consulta funcional.
- Detalles de película y serie: reutilizar el lenguaje del hero, ampliar sinopsis y metadata, mostrar reparto y relacionados. Para series, selector de temporada y listado de episodios con progreso y disponibilidad; para películas, reproducción y versiones disponibles cuando corresponda. No iniciar reproducción de archivos incompatibles ni mostrar acciones engañosas sin contenido listo.
- Mantener Home y detalles como páginas diferentes, con componentes compartidos donde exista una responsabilidad común. Adaptar composición y orden a móvil, contenido largo, ausencia de backdrop/poster, listas vacías, cargas y errores. No usar vídeo de fondo ni reproducción automática del hero.
- Las referencias suministradas están conservadas en `docs/design-references/admin.png` y `docs/design-references/catalog.png`; los caminos temporales anteriores solo documentan su origen. No incorporar las capturas como contenido de la aplicación.

## Orden y criterios de aceptación de la iteración

1. Ajustar configuración exclusiva por entorno, transición del token TMDB y creación transaccional del perfil inicial.
2. Rediseñar layout administrativo, navegación y listado unificado Media, conservando rutas previas mediante redirecciones.
3. Integrar selección de archivos locales, asociación por película/episodio, revisión y subida; incorporar importación y seguimiento en Media.
4. Rediseñar Home y detalles a partir de la segunda referencia, sin alterar recomendaciones, historial ni Direct Play.
5. Revisar accesibilidad, responsive, permisos, traducciones, invalidación de caché y estados de error; ejecutar únicamente las validaciones estáticas permitidas y actualizar documentación y progreso.

La comprobación funcional requiere que el propietario resuelva primero `DATABASE_UNAVAILABLE` y disponga de PostgreSQL accesible, esquema actualizado y almacenamiento configurado. El propietario ejecutará migraciones y verificará visualmente los flujos; no se declarará verificación de ejecución basándose solo en TypeScript o lint.

## Ampliación aprobada: catálogo, header y continuidad de sesión

- Renovar `/home` con composición propia de ficha y fotograma real, selección identificable de destacados y controles manuales anterior/siguiente; mantener acciones, recomendaciones y todas las secciones disponibles, sin avance automático.
- Unificar `/movies`, `/series`, `/search` y `/my-list` mediante estructura, buscador, rejilla, estados y paginación compartidos. Conservar los filtros admitidos por cada endpoint y no inventar resultados ni controles sin soporte.
- Mejorar el header administrativo y trasladar allí los controles de abrir/cerrar o contraer/expandir el sidebar, tanto en escritorio como en móvil, sin controles duplicados dentro de la navegación.
- Corregir la incompatibilidad entre formato emitido y parser del refresh token. Mantener access tokens cortos, expiración de sesión, revocación y rotación atómica. No eliminar credenciales por fallos transitorios; limitar cada petición original a un replay y proteger cambios de cuenta/servidor.
- Mantener las restricciones de ejecución y dejar la aceptación visual y la comprobación temporal de renovación al propietario.

## Entrega

Actualizar README y progreso: arquitectura, carpetas, altas/bajas de dependencias, entorno, instalación, SQL, validaciones reales y pendientes. El propietario realizará la revisión visual y de ejecución.
