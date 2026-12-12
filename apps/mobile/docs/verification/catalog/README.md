# Entrega catálogo móvil

## Alcance

Implementación local completa de las features asignadas; 44 archivos TypeScript/TSX, listados en `files.txt`. Sin commit, staging, push, publicación ni operaciones remotas. El checkout ya tenía `apps/mobile/` sin seguimiento y cambios en el lockfile antes de este trabajo; no se modificaron dependencias ni lockfile desde esta tarea.

Entradas públicas (exports nombrados):

- `features/home/screens/home-screen.tsx`: HomeScreen.
- `features/movies/screens/movies-screen.tsx`: MoviesScreen.
- `features/movies/screens/movie-screen.tsx`: MovieScreen.
- `features/shows/screens/shows-screen.tsx`: ShowsScreen.
- `features/shows/screens/show-screen.tsx`: ShowScreen.
- `features/search/screens/search-screen.tsx`: SearchScreen.
- `features/catalog/types/catalog.types.ts`: DTOs compartidos del catálogo.

Solo se escribieron archivos bajo features/catalog, home, movies, shows y search. No se tocaron rutas, configuración, paquetes, UI compartida, stores, auth, player ni backend.

## Contratos revisados y decisiones

Fuentes reales: `apps/web/src/features/catalog/{types,services,hooks,components,pages}`; `apps/server/src/modules/catalog/{controllers/catalog.controller.ts,schemas/catalog.schemas.ts,projections/catalog.projection.ts,services/catalog.service.ts}`; `apps/server/src/modules/home/{controllers/home.controller.ts,services/home.service.ts}`; `apps/server/src/common/utils/pagination.ts`; metadata de TMDB en servidor.

- Axios compartido `@/lib/api`, rutas relativas `/home`, `/movies`, `/series`, `/genres`, `/search`, `/favorites` (GET/PUT) y detalles `/:id`. Se desempaqueta HttpResponse.data; cada operación HTTP tiene su propio servicio y hook.
- Queries con AbortSignal, habilitadas solo con servidor/perfil autenticado; raíz `[...queryKeys.scope(JSON.stringify([server.id, server.url]), profileId), 'catalog']`. Locale y filtros forman parte de las claves. Sin placeholderData cruzada. Se verifica de nuevo el scope antes de cada request/reintento. Mutaciones invalidan el scope de origen conservado en su resultado, no el que esté activo al terminar.
- FlashList v2 para grids infinitos, shelves horizontales y episodios virtualizados; sin estimatedItemSize (eliminado en v2). Siguiente página solo si page < totalPages; bloqueo durante fetch; reintento explícito de la página siguiente si falla; deduplicación por ID. Pull-to-refresh en Home, listados, búsqueda y detalles.
- Filtros reales: genre UUID, year 1870–2200, sort recent/rating/title. Búsqueda q limitada a 120 caracteres conforme al servidor. Favoritos tiene únicamente q/paginación, por eso no muestra filtros que ese endpoint no admite.
- Home conserva las secciones y títulos `home.*` enviados por servidor, sin shelves ficticios. Los destacados consultan detalle real para reproducción, continuación y favoritos. No se añadió rotación automática.
- Imágenes reales con Expo Image; reciclaje por URL, caché memory-disk y fallback textual localizado para imágenes ausentes/fallidas. Estilos de color con tokens NativeWind y controles compartidos; sin paletas oscuras fijas.
- Búsqueda con debounce 400 ms. La clave cambia inmediatamente al escribir y la query queda deshabilitada hasta finalizar debounce: TanStack desuscribe/cancela la consulta anterior mediante su señal. Se ocultan resultados hasta que el término coincida. Cambio servidor/perfil remonta estado efímero para no mezclar texto/filtros/resultados.
- Historial AsyncStorage aislado por identidad servidor URL+ID y adicionalmente perfil, máximo 12 entradas, deduplicado, con borrado. Operaciones de lectura/escritura serializadas por clave; resultados asíncronos de scopes desmontados no actualizan UI. JSON corrupto se recupera como historial vacío; errores de almacenamiento se muestran localizados.
- Detalle con título original, año, rating, géneros, sinopsis, reparto/fotos/personajes, equipo, creadores, productoras, países y relacionados SOLO cuando hay datos reales. Metadata desconocida se valida con Zod, al igual que el patrón web.
- Temporadas/episodios embebidos en detalle; no existe llamada a endpoint de temporadas. Temporada inicial según el objetivo de continuación. Episodios muestran still, sinopsis, estado visto y progreso real.
- Continuación: progreso pendiente más reciente y reproducible; si no, primer episodio no completado; si todos vistos, primero disponible (equivalente web). Películas usan progreso con episodeId=null. Progreso normalizado visualmente a 0–100 y protegido contra duración cero.
- Navegación real del checkout: `/movie/[id]`, `/show/[id]`; reproducción `/player/[id]` con kind movie|episode, mediaId del padre y título opcional.
- Recursos es/en/pt propios en namespace mobileCatalog registrados con i18next.addResourceBundle, también cuando la inicialización principal ocurre después de evaluar el módulo. Datos del servidor no se sustituyen por traducciones inventadas.
- Un componente por archivo; pantallas públicas pequeñas delegan a componentes de feature.

## Documentación consultada antes de APIs

- AGENTS.md e IMPLEMENTATION.md de apps/mobile.
- Expo instalado ~58.1.2: índice oficial v58.0.0 y documentación de navegación Expo Router.
- `/tmp/zynema-image.md`: referencia Expo Image SDK58 (versión recomendada ~58.0.19).
- Context7 FlashList v2.3.3: numColumns, horizontal, onEndReached y APIs eliminadas.
- Context7 TanStack Query: infinite queries y parámetros inicial/siguiente página; el proveedor sirvió documentación actual al no tener índice exacto 5.108.4.
- Context7 AsyncStorage v2.2.0: getItem/setItem/removeItem y serialización JSON.

## Verificación ejecutada (no runtime)

Desde la raíz del monorepo:

1. `apps/mobile/node_modules/.bin/tsc --noEmit -p apps/mobile/tsconfig.json`
   - Primera ejecución FALLÓ: TS2307 por pantallas/hooks compartidos todavía ausentes, errores de player y TS2769 en i18n principal. Evidencia original íntegra: `typecheck-initial.log`.
   - Última ejecución FALLÓ únicamente en `apps/mobile/src/i18n/index.ts(26,33)`: TS2769, `initImmediate` no existe en InitOptions; la alternativa de sobrecarga también informa que `resources` no es propiedad de Callback. Evidencia: `typecheck.log` (exit 2).
   - Cero diagnósticos en catalog/home/movies/shows/search: `focused-types.log`. No se afirma que el typecheck global haya pasado.
2. `node_modules/.bin/oxlint apps/mobile/src/features/catalog apps/mobile/src/features/home apps/mobile/src/features/movies apps/mobile/src/features/shows apps/mobile/src/features/search`
   - Última ejecución exit 0, sin advertencias: `lint.log`.
   - Advertencia inicial sobre ref durante render conservada en `lint-initial.log`, corregida moviendo actualización y limpieza al efecto de hidratación.
3. `node_modules/.bin/oxfmt --write 'apps/mobile/src/features/{catalog,home,movies,shows,search}/**/*.{ts,tsx}'`
   - Exit 0, 44 archivos: `format.log`.
4. `git diff --check`
   - Exit 0: `diff-check.log`. Limitación: no cubre archivos nuevos sin seguimiento; estos sí están cubiertos por formatter/lint/typecheck.

No hubo errores de limpieza posteriores a la primera falla. No se instalaron dependencias, ni se ejecutaron tests, app, dev server, build, emulador o verificación visual, por restricción expresa.

## Limitaciones / handoff

- El backend de catálogo NO expone calidad, resolución, códecs ni duración de película en estos DTOs/metadata; no se mostraron valores ficticios ni se invadieron endpoints/player. Para mostrarlos haría falta un contrato aprobado fuera de esta tarea.
- Comprobación global pendiente del responsable compartido/coordinador: corregir la opción i18next en `src/i18n/index.ts`, luego repetir el mismo tsc. No se alteró un archivo fuera de propiedad para ocultar ese error.
- No hay verificación API en vivo, visual ni de gestos/accesibilidad en dispositivo por la restricción de ejecución. La compatibilidad estática de las features y el análisis de contratos sí quedaron verificados como se describe arriba.
