# Zynema TV

Cliente de TV del monorepo con React, TypeScript, Vite y **Tailwind CSS v4**. Samsung es el primer destino; LG usa la misma interfaz, cliente de API, navegación espacial y lógica de reproducción. Cambian el empaquetado y las teclas del sistema. Los recursos de marca de `src/assets/brand` se generan con `bash apps/mobile/assets/brand/render-native-icons.sh`, a partir de los mismos SVG que usa la web. `src/index.css` define la paleta grafito y las superficies compartidas con degradados sRGB compatibles con Tizen 6, sin fondos azules. La [guía visual](DESIGN.md) documenta paneles, controles y selecciones, preservando el foco del mando.

## Arquitectura

- `src/App.tsx` coordina los flujos. `src/app/` contiene el layout, las rutas y la restauración de foco y scroll.
- `src/features/` agrupa `auth`, `server`, `profiles`, `catalog`, `playback` y `settings`. Cada funcionalidad separa sus componentes (uno por archivo), hooks, servicios, tipos y persistencia (`store/`), según lo que necesite.
- `src/shared/` contiene componentes reutilizables, navegación por mando, adaptadores de plataforma y utilidades de HTTP y almacenamiento. Los servicios de las funcionalidades consumen el contrato `AuthenticatedClient`; no dependen del estado de sesión de React.

Las utilidades de Tailwind se escriben en el `className` de cada componente, incluidos los componentes compartidos. No hay una capa paralela de hojas de estilo ni de constantes con clases.

## Desarrollo

Desde la raíz:

```sh
pnpm install
pnpm dev:tv
pnpm --filter tv lint
pnpm --filter tv build
pnpm --filter tv preview --host 127.0.0.1
```

La biblioteca usa una composición cinematográfica: hero de al menos 88vh, fotografía a sangre y navegación superior superpuesta, sin sidebar. Conserva la paleta grafito anterior, sin rojo ni nuevos acentos. Inicio, Series, Películas y Mi lista quedan junto a la marca; Buscar, Configuración y el avatar quedan a la derecha. Sobre el hero, la cabecera usa un degradado más ligero con desvanecimiento largo y progresivo, sin una franja que corte la imagen. Al desplazar, la cabecera pasa a fondo opaco. En pantallas estrechas, las secciones pasan a una segunda fila superior. El selector de perfiles también se rediseñó, con avatares protagonistas, nombres debajo y foco claro del mando.

Inicio permite reproducir o continuar directamente y añadir/quitar de Mi lista consultando el estado real del perfil. En series se usa el episodio pendiente y su contexto de temporadas. Las filas son apaisadas, se desplazan con el mando o sus flechas, y no se encierran en paneles. Los destacados cambian solo al elegirlos, sin rotación automática.

Flechas y Enter simulan el mando; Escape equivale a Atrás fuera de los campos de edición. Los enlaces y controles conservan navegación por teclado y puntero. En **Buscar**, el mando puede usar el teclado en pantalla: seis columnas, Ñ en el modo de letras y números, tildes y símbolos en `123`. Los resultados se actualizan al dejar de escribir; también se puede usar el campo con teclado físico o del sistema.

Los avatares del selector y de la cabecera usan `avatarGradient`, los tres colores guardados por perfil en DB; son los mismos de web/Android, también cuando falla una foto. [Contrato, migración y pruebas](../../docs/profiles.md).

El MVP incluye discovery, login como dispositivo `TV`, cambio obligatorio de contraseña, perfiles, Inicio, catálogo de películas y series, búsqueda, temporadas, favoritos y reproductor HTML5 con reanudación, seek, progreso sincronizado y renovación de URL. En **Configuración** se sincronizan con la cuenta el idioma de la interfaz y de los metadatos, el audio, los subtítulos y la reproducción automática del siguiente episodio (con cuenta atrás cancelable). El audio y los subtítulos se aplican si hay pistas compatibles disponibles en el reproductor del televisor. El reproductor de TV prefiere la versión 720p cuando está disponible y es compatible; si no, usa una alternativa del servidor. No cambia la preferencia de calidad de la cuenta. También se puede cambiar de perfil o servidor, cerrar sesión y consultar el servidor y la plataforma. La dirección del último servidor y el ID de instalación se guardan localmente.

### Enlaces de reproducción y suspensión

La [política compartida](../../docs/playback.md) aplica a Samsung y LG: el servidor emite enlaces por el doble de la duración inspeccionada, con mínimo de 2 horas y máximo de 10. TV consume `expiresIn` y no cambia un stream sano por rutina. El lease sigue siendo de 75 segundos, con heartbeat cada 20 segundos.

Al ocultarse, el reproductor pausa y guarda progreso. Al reanudar o buscar, comprueba también el tiempo desde el último heartbeat: si la sesión venció, intenta reautorizar una vez, conservando posición y pausa. La recuperación tras suspensión depende de esa interacción, no de una reautorización inmediata al volver a primer plano.

Pruebas unitarias sin navegador: `node --test apps/tv/tests/*.test.mjs` desde la raíz, con Node 24. Cubren stream sano tras caducar, sesión vencida con URL de larga duración, seek pausado, paleta sin cambios, superficies/contraste —también sobre arte blanco—, tamaño de perfiles y preservación de degradados en la transformación CSS de Tizen 6. No sustituyen pruebas en hardware.

### Sesión recordada

Al iniciar sesión, **Mantener sesión en este televisor** permite que Zynema restaure la cuenta al recargar o reabrir la app. Se guarda únicamente el token rotativo de renovación, cifrado con AES-GCM en IndexedDB; ni la contraseña ni el token de acceso se persisten. Antes de restaurar se valida que el servidor conserva la misma URL e identidad. Volverás al selector de perfiles sin escribir las credenciales otra vez.

La persistencia requiere un contexto seguro, Web Crypto e IndexedDB con soporte de claves no extraíbles. Si no están disponibles —algo que hay que verificar en los paquetes instalados de Tizen y webOS— la sesión vive solo en memoria. Este cifrado es de almacenamiento local, no un llavero del sistema ni una protección frente a código ejecutado en el mismo origen. Desactiva la opción en equipos compartidos. Cerrar sesión o cambiar de servidor elimina la sesión local e intenta revocarla en el servidor. Un fallo temporal de conexión al restaurar permite reintentar sin descartar el token; un token rechazado se elimina.

## Conexión real

La TV debe alcanzar el servidor y las URLs multimedia. Introduce el origen HTTPS del servidor (sin `/api` ni otra ruta), con certificado válido. El desarrollo local admite HTTP solo en loopback; los paquetes de producción no lo admiten. El backend requiere que el origen observado esté permitido en `CORS_ORIGINS`. **Hay que medir el origen y preflight de cada paquete instalado**: un origen local/opaco no encaja en la configuración HTTPS actual del servidor. En ese caso, resuelve la arquitectura de conexión antes de publicar; el permiso de red del manifiesto no sustituye CORS. No se modificó la seguridad del backend.

## Samsung y LG

El build normal apunta a **Samsung Tizen 9 / LG webOS TV 25 (modelos de 2025)**, con Chromium 120 y Tailwind v4. Para el **Samsung AU7000 de 2021 (UN55AU7000GXPE)** hay un build separado que apunta a [Tizen 6.0 / Chromium M76](https://developer.samsung.com/smarttv/develop/specifications/web-engine-specifications.html). No es una lista de televisores certificados. El reproductor usa `<video>` en ambas plataformas; AVPlay no está integrado. Verifica códecs y perfiles concretos por modelo. No se garantiza HEVC/HDR, selección de pistas ni HLS para cualquier archivo.

Primero puedes preparar los árboles de ambos paquetes sin instalar SDKs:

```sh
pnpm --filter tv build
cd apps/tv
node scripts/package.mjs tizen --stage
node scripts/package.mjs webos --stage
```

Los árboles se generan en `apps/tv/artifacts/`. Para generar artefactos instalables desde la raíz:

```sh
# Tizen Studio CLI + Samsung TV Extension + perfil de certificados para el televisor
ZYNEMA_TIZEN_PROFILE=MiPerfilSamsung pnpm --filter tv package:tizen

# AU7000 / Tizen 6.0: prepara el árbol sin firmar o genera el .wgt firmado
pnpm --filter tv stage:tizen6
ZYNEMA_TIZEN_PROFILE=MiPerfilSamsung pnpm --filter tv package:tizen6

# webOS TV CLI (ares-package); usa Developer Mode para instalar el .ipk en tu LG
pnpm --filter tv package:webos
```

La variante Tizen 6 genera `dist-tizen6/` y prepara `artifacts/tizen6/`. Usa un script clásico para cargar desde el widget, adapta el CSS de Tailwind al motor antiguo y fija `required_version="6.0"` solo en el manifiesto preparado. Comparte el ID de aplicación con el build Tizen 9: instala solo una variante en el mismo televisor. Para previsualizarla, usa `pnpm --filter tv preview --mode tizen6 --host 127.0.0.1`.

Los identificadores de `platform/tizen/config.xml` y `platform/webos/appinfo.json` deben revisarse antes de publicar. Usa las instrucciones de [Samsung para TV físicas](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html) y [LG Developer Mode](https://webostv.developer.lge.com/develop/getting-started/developer-mode-app) para instalar. Comprueba mando y Atrás, teclado en pantalla, Magic Remote, suspensión, llamadas con Bearer y reproducción de archivos locales/S3 reales después de más de cinco minutos. No se han firmado, instalado ni certificado paquetes en hardware en este entorno.

## Prueba de navegador

El escenario de `tests/smoke.playwright.txt` usa `playwright-cli`, una API simulada y un MP4 sintético; no requiere un servidor Zynema instalado:

```sh
ffmpeg -y -f lavfi -i color=c=purple:s=320x180:r=24 -t 12 \
  -c:v libx264 -movflags +faststart -pix_fmt yuv420p /tmp/zynema-tv-test.mp4
# Compilar y servir producción, no el servidor dev con StrictMode:
# pnpm --filter tv build
# pnpm --filter tv preview --host 127.0.0.1 --port 4173
# Para Tizen 6: build:tizen6 y preview --mode tizen6 (parar el preview anterior).
# El fixture usa el origen abierto; también permite otro puerto.
playwright-cli -s=zynema-tv open http://127.0.0.1:4173/
playwright-cli -s=zynema-tv run-code --filename=apps/tv/tests/smoke.playwright.txt
playwright-cli -s=zynema-tv close
# Composición, estados y acciones de Inicio/perfiles: contexto NUEVO.
playwright-cli -s=zynema-cinematic open http://127.0.0.1:4173/
playwright-cli -s=zynema-cinematic run-code --filename=apps/tv/tests/cinematic.playwright.txt
playwright-cli -s=zynema-cinematic close
# Sesión: ejecutar en un contexto de navegador nuevo.
playwright-cli -s=zynema-session open http://127.0.0.1:4173/
playwright-cli -s=zynema-session run-code --filename=apps/tv/tests/session.playwright.txt
playwright-cli -s=zynema-session close
```

La prueba verifica el registro `TV`, refresh de sesión, foco y selección de perfiles, configuración, favoritos, teclado de búsqueda y reproducción del MP4. También verifica la navegación superior sin sidebar, el ancho completo y la ausencia de solapamientos a 800/1024/1100/1280/1440/1920 px con un nombre largo de perfil, las flechas entre cabecera y contenido, el subrayado neutro de navegación activa y los degradados en campos, acciones, preferencias, teclado y opciones; genera capturas a 720p/1080p en `.playwright-cli/tv-surfaces-*.png`. En el reproductor cubre el ocultado de controles, las opciones con mando, la renovación de URL al adelantar, la repetición de películas, la selección de temporadas y episodios, y el avance automático. No sustituye las pruebas de CORS, decodificación y mando en televisores reales.

`tests/cinematic.playwright.txt` añade escenas con fotografía, hero alto, filas desplazables y cabecera opaca; reproducción del episodio correcto desde Inicio, aislamiento de favoritos entre destacados, serie sin episodios, título largo/imagen fallida, respuestas antiguas, errores/reintento y biblioteca/perfiles vacíos. Incluye arte blanco y títulos de tarjeta de dos líneas para revisar la protección del texto, además de un intento de creación rechazado con `PROFILE_LIMIT`: mensaje comprensible, nombre conservado y ningún reintento automático. Sus capturas quedan en `.playwright-cli/tv-cinematic-*.png`. Usa datos sintéticos y, por defecto, el recurso de autenticación existente como fotografía de prueba; no incorpora arte ficticio a producción. El modo opcional de comparación `?referenceArt=1` espera `/tmp/zynema-tv-cinematic-art.jpg`, temporal y no distribuido. Las capturas de comparación no representan datos reales de una biblioteca.
