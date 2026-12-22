# Zynema TV — biblioteca cinematográfica

## Dirección

La composición sigue la referencia visual proporcionada: fotografía a sangre, navegación superior integrada, título protagonista a la izquierda y filas horizontales de contenido. **La paleta anterior no cambia**: grafito, blancos y grises, sin rojo ni nuevos acentos. El contenido multimedia y la identidad de los perfiles mantienen sus propios colores.

Escena de uso: una persona sentada a distancia, en una habitación con poca luz, navegando con mando. La biblioteca prioriza la imagen; búsqueda, preferencias y reproducción conservan controles claros y previsibles. No hay sidebar.

La fuente de verdad es `src/index.css`. Usar gradientes sRGB estándar: Tizen 6 no debe depender de OKLab, `color-mix()` o interpolaciones modernas. Tipografía Geist autoalojada, con títulos grandes y tracking no inferior a −0.035em en las nuevas superficies.

## Paleta y superficies

| Token                      | Valor                 | Función                                      |
| -------------------------- | --------------------- | -------------------------------------------- |
| `--tv-background`          | `#090b11`             | Lienzo negro grafito                         |
| `--tv-panel`               | `#11151d`             | Paneles y formularios                        |
| `--tv-control`             | `#191e28`             | Inicio de degradados neutros                 |
| `--tv-primary`             | `#292d35`             | Acciones principales                         |
| `--tv-selected`            | `#20242c`             | Selecciones                                  |
| `--tv-ink` / `--tv-focus`  | `#f4f4f6`             | Texto y foco del mando                       |
| `--tv-accent`              | `#e1e1e7`             | Énfasis neutro, progreso y navegación activa |
| `--tv-muted`               | `#afb1bb`             | Texto secundario                             |
| `--tv-line` / `--tv-input` | `#303641` / `#7d838e` | Separadores y bordes de controles            |

Todos estos valores son los anteriores al rediseño. Los colores semánticos preexistentes de error no pasan a ser acentos decorativos.

| Utilidad              | Composición                                   | Uso                                                 |
| --------------------- | --------------------------------------------- | --------------------------------------------------- |
| `tv-surface-wash`     | control → background, 155°, extremo al 78%    | Perfiles y respaldo sin imagen                      |
| `tv-surface-panel`    | control → panel, 145°, extremo al 72%         | Formularios, teclado y diálogos                     |
| `tv-surface-selected` | primary → selected, 145°, extremo al 78%      | Preferencias, controles y selecciones               |
| `tv-surface-play`     | Mismos extremos que selected                  | Reproducir/continuar en Inicio y ficha; **no rojo** |
| `tv-surface-header`   | panel → background, vertical                  | Superficies auxiliares, no la cabecera superpuesta  |
| `tv-hero-scrim`       | Dos degradados negros horizontales/verticales | Lectura sobre fotografía y fundido al lienzo        |
| `tv-tile-scrim`       | Negro transparente → grafito                  | Título y metadatos dentro de tarjetas apaisadas     |

Las superficies opacas incluyen color de respaldo. Un botón claro con texto oscuro debe eliminar explícitamente su imagen de fondo (`bg-none!`), como el control principal del reproductor.

## Navegación y composición

- Cabecera superpuesta y fija dentro del viewport de la biblioteca; marca, Inicio, Series, Películas y Mi lista; a la derecha Buscar, Configuración y avatar para cambiar de perfil. No se inventan notificaciones.
- Estado activo mediante texto y subrayado neutros, sin pastilla coloreada. Iconos con nombre accesible. El nombre completo del perfil permanece en `aria-label` y `title`, sin empujar la navegación.
- Por debajo de 1100 px, las secciones pasan a una segunda fila superior. `--tv-nav-height`: 4.6rem o 7.25rem; `--tv-gutter`: clamp(1.25rem, 4.2vw, 4rem).
- En Inicio/ficha la imagen queda detrás de la cabecera. Su scrim grafito tiene un 75–70 % de opacidad y se desvanece de forma progresiva durante 7rem bajo el menú, sin corte horizontal; el texto usa `accent`/`ink` para conservar contraste sobre imágenes claras. Al desplazar, la cabecera pasa a grafito opaco y elimina esa cola. Las demás pantallas reservan su altura desde el inicio.
- El área principal ocupa todo el ancho y aplica `scroll-padding-top` equivalente a cabecera + 1rem: el mando no debe dejar controles enfocados detrás del menú. El reproductor sigue fuera de este layout.
- Hero de Inicio con **altura mínima de 88vh**; la ficha usa 85vh. Puede crecer con contenido, no recorta los controles. La primera fila asoma para invitar a continuar con el mando.
- Título de Inicio hasta tres líneas, sin alterar su nombre accesible; ficha para leer información completa. Metadatos reales: tipo, año y valoración cuando existen. No añadir etiquetas HD/4K, géneros ni cifras inventadas.
- Reproducir/continuar abre el reproductor real. En series se consultan los detalles y se usa el episodio pendiente con el contexto de temporadas. Una serie sin episodios no ofrece reproducción habilitada. Mi lista usa el estado real del perfil y confirma el resultado del servidor.
- Los destacados cambian manualmente, sin rotación automática. Cada destacado reinicia su controlador de acciones para no heredar favoritos ni respuestas del anterior.

## Filas y catálogo

`ContentRail` presenta tarjetas 16:9 con título y metadatos sobre el scrim, progreso y valoración disponibles. El mando desplaza la fila al enfocar las tarjetas fuera del área visible. Las flechas de cabecera también desplazan la fila y comunican sus límites mediante `aria-disabled`.

Las filas no se encierran en paneles. El catálogo conserva una cuadrícula de pósteres y paginación; la búsqueda conserva teclado y resultados en dos áreas, sin grandes cajas de cabecera. La ficha comparte hero, acciones y fila de relacionados. Preferencias y opciones del reproductor mantienen sus controles y estados funcionales.

## Perfiles

Pantalla independiente a toda altura, con fondo grafito sutil, marca discreta y título centrado. Avatares más grandes; los nombres quedan debajo, sin paneles permanentes alrededor. El foco blanco identifica la opción del mando. Al alcanzar el máximo de perfiles, el diálogo explica el límite y permite cancelar conservando el nombre escrito; no muestra un 403 técnico ni reintenta automáticamente. El mensaje existe en español, inglés y portugués. Otros errores no se etiquetan como límite.

El perfil activo conserva la indicación Actual y `aria-current`. El avatar usa los tres colores `avatarGradient` guardados en DB, con la misma diagonal e inicial que web/Android; una foto fallida deja ver esa identidad, no un icono genérico. No se usa una paleta TV independiente. [Contrato de identidad y migración](../../docs/profiles.md).

`--tv-profile-width`: clamp(8rem, 13vw, 11rem), compartido con el fallback de proporción de Tizen 6. El nombre visual se trunca sin perder su nombre accesible. Añadir perfil tiene el mismo tamaño y abre el diálogo existente; Atrás cierra y devuelve el foco. Preservar carga, error/reintento, lista vacía, cambio de perfil y creación.

## Estados y accesibilidad

- Contorno blanco de 3px separado 4px, también sobre fotografías. No basar el foco solo en un cambio de fondo.
- Mantener identificadores estables de foco, `aria-current`, `aria-pressed`, radios y checkmarks. Inicio prefiere `hero-play`; si no está disponible, se conserva acceso a información y navegación.
- No animar el hero ni escalar tarjetas al enfocar. Navegación y desplazamiento previsibles para motores antiguos y movimiento reducido.
- Imágenes reales del catálogo con carga prioritaria para la portada; respaldo neutro al faltar o fallar. No se incorporó ninguna imagen nueva a producción: la referencia es compositiva, no contenido ficticio para la biblioteca.
- Texto ≥4.5:1 sobre los extremos neutros; foco y bordes de campos ≥3:1. Los scrims protegen el texto sobre fotografías; revisar imágenes especialmente luminosas en QA con la biblioteca real.

## Verificación

```sh
node --test apps/tv/tests/*.test.mjs
pnpm --filter tv lint
pnpm --filter tv build
pnpm --filter tv build:tizen6
```

`tests/theme.test.mjs` fija la paleta anterior, comprueba contraste y degradados sRGB, y verifica el token de tamaño compartido por perfiles/Tizen.

Los escenarios se ejecutan **solo con playwright-cli**, sobre producción mediante preview, con datos simulados y un MP4 sintético. Instrucciones en `README.md`:

- `tests/smoke.playwright.txt`: flujo completo, reproducción/favoritos desde Inicio, perfiles, configuración, búsqueda, ficha, reproductor, renovación y episodios. Cabecera sin solapamientos a 800/1024/1100/1280/1440/1920 px. Capturas `.playwright-cli/tv-surfaces-*.png`.
- `tests/cinematic.playwright.txt`: composición a 720p/1080p, hero alto, fotografía, desplazamiento horizontal con mando y flechas, cabecera opaca al desplazar, reanudación del episodio correcto desde Inicio, favoritos aislados por destacado, serie sin episodios, título largo, imagen fallida, respuesta de detalles antigua, errores/reintento y estados vacíos de biblioteca/perfiles. Capturas `.playwright-cli/tv-cinematic-*.png`. Ejecutar en contexto nuevo. Por defecto reutiliza la fotografía ya existente de autenticación solo como material de prueba.
- La opción de prueba `?referenceArt=1` permite servir `/tmp/zynema-tv-cinematic-art.jpg` como fotografía de comparación. Es material temporal de QA, no se distribuye ni es una dependencia del escenario por defecto.

El build `tizen6` debe servirse con `preview --mode tizen6`, parando el preview anterior. Chromium moderno no emula el motor ni el mando del televisor: se requiere QA de Tizen/webOS en hardware, CORS, imágenes y archivos multimedia reales. Los HTTP 401/503/404 provocados por los fixtures son intencionales, no errores de JavaScript de la aplicación.
