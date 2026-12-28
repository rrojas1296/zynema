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
- Enlaces del header en cápsulas redondeadas, con padding horizontal cómodo. La sección activa conserva fondo grafito, borde fino e indicador inferior integrado; al recibir foco/hover se aclara la cápsula y se oscurece ese indicador. Buscar, ajustes y perfil llevan un borde neutro de 1px, sin aros exteriores ni sombras decorativas. Iconos con nombre accesible. El nombre completo del perfil permanece en `aria-label` y `title`, sin empujar la navegación.
- Por debajo de 1100 px, las secciones pasan a una segunda fila superior. `--tv-nav-height`: 4.6rem o 7.25rem; `--tv-gutter`: clamp(1.25rem, 4.2vw, 4rem).
- En Inicio/ficha la imagen queda detrás de la cabecera. Su scrim grafito tiene un 75–70 % de opacidad y se desvanece de forma progresiva durante 7rem bajo el menú, sin corte horizontal; el texto usa `accent`/`ink` para conservar contraste sobre imágenes claras. Al desplazar, la cabecera pasa a grafito opaco y elimina esa cola. Las demás pantallas reservan su altura desde el inicio.
- El área principal ocupa todo el ancho y aplica `scroll-padding-top` equivalente a cabecera + 1rem: el mando no debe dejar controles enfocados detrás del menú. El reproductor sigue fuera de este layout.
- Hero de Inicio con **altura mínima de 88vh**; la ficha usa 85vh. Puede crecer con contenido, no recorta los controles. La primera fila asoma para invitar a continuar con el mando.
- Título de Inicio hasta tres líneas, sin alterar su nombre accesible; ficha para leer información completa. Metadatos reales: tipo, año y valoración cuando existen. No añadir etiquetas HD/4K, géneros ni cifras inventadas.
- Reproducir/continuar abre el reproductor real. En series se consultan los detalles y se usa el episodio pendiente con el contexto de temporadas. Una serie sin episodios no ofrece reproducción habilitada. Mi lista usa el estado real del perfil y confirma el resultado del servidor.
- Los destacados cambian manualmente, sin rotación automática. Cada destacado reinicia su controlador de acciones para no heredar favoritos ni respuestas del anterior.

## Filas y catálogo

En Inicio, **Continuar viendo** y **Nuevos episodios** conservan las tarjetas 16:9 con título y metadatos sobre el scrim. Las demás filas usan pósteres verticales 2:3 con el título debajo, igual que el catálogo. La fila de relacionados de la ficha conserva el formato 16:9. El mando desplaza la fila al enfocar las tarjetas fuera del área visible. Las flechas de cabecera también desplazan la fila y comunican sus límites mediante `aria-disabled`.

Las filas no se encierran en paneles. El catálogo conserva una cuadrícula de pósteres y paginación; la búsqueda conserva teclado y resultados en dos áreas, sin grandes cajas de cabecera. La ficha comparte hero, acciones y fila de relacionados. Preferencias y opciones del reproductor mantienen sus controles y estados funcionales.

## Autenticación

`AuthLayout` centra el formulario y el mensaje de bienvenida respecto a toda la altura del viewport, no al espacio sobrante entre header y footer. La rejilla usa `min-height: 100vh`, padding vertical simétrico y `align-content: center`; no necesita un spacer flex de altura indefinida. Marca, etiqueta SMART TV y ayuda quedan en la columna izquierda para no cruzarse con formularios altos o sus errores.

La altura es mínima, no fija: nombres/mensajes extensos y pantallas bajas pueden aumentar el documento y el mando debe poder revelar todos los campos y acciones. En anchos de hasta 720px se apilan las columnas y se reserva espacio para el header/pie. Conexión, login, cambio de contraseña y errores se verifican a 1280×720 y 1920×1080; restauración conserva su layout centrado independiente.

## Perfiles

Pantalla independiente a toda altura, con fondo grafito sutil, marca discreta y título centrado. Avatares más grandes; los nombres quedan debajo, sin paneles permanentes alrededor. El foco blanco identifica la opción del mando. Al alcanzar el máximo de perfiles, el diálogo explica el límite y permite cancelar conservando el nombre escrito; no muestra un 403 técnico ni reintenta automáticamente. El mensaje existe en español, inglés y portugués. Otros errores no se etiquetan como límite.

El perfil activo conserva la indicación Actual y `aria-current`. El avatar usa los tres colores `avatarGradient` guardados en DB, con la misma diagonal e inicial que web/Android; una foto fallida deja ver esa identidad, no un icono genérico. No se usa una paleta TV independiente. [Contrato de identidad y migración](../../docs/profiles.md).

`--tv-profile-width`: clamp(8rem, 13vw, 11rem), compartido con el fallback de proporción de Tizen 6. El nombre visual se trunca sin perder su nombre accesible. Añadir perfil tiene el mismo tamaño y abre el diálogo existente; Atrás cierra y devuelve el foco. Preservar carga, error/reintento, lista vacía, cambio de perfil y creación.

## Estados y accesibilidad

- Los controles de acción usan fondo `focus`, sin degradado ni contorno exterior, y texto/iconos `background`. Header, botones, labels y campos añaden un borde `input` de 1px integrado en esa superficie; el teclado mantiene el relleno blanco limpio. Se invierten los roles de texto solo dentro del control de acción; `tv-media-surface` conserva el contraste propio de fotografías, badges y respaldos. Los avatares conservan su degradado guardado e inicial blanca.
- Las tarjetas `tv-focus-media` nunca se invierten a blanco: foco y hover mantienen el texto claro, una leyenda grafito y un borde neutro integrado de 1px. En las tarjetas apaisadas se conserva el scrim transparente sobre la fotografía y su protección de contraste. El comportamiento es compartido por Inicio, catálogo, relacionados y episodios.
- Sinopsis, equipo, ficha técnica y reparto son puntos de lectura `tv-focus-info`, no botones. Conservan `tabIndex` e identificadores para el mando, sin relleno ni inversión al enfocar/hover. Un pequeño punto junto al encabezado y su peso tipográfico indican el foco de lectura; el reparto conserva desplazamiento horizontal y margen de scroll para mantener visible su encabezado. No añadir acciones de clic ni cursor de botón.
- Los labels `tv-focus-label` reciben el foco visual de sus radios/checkboxes mediante `:focus-within`, sin cambiar su semántica. Los campos usan texto, placeholder y caret oscuros sobre el fondo claro. Los controles nativamente deshabilitados no se iluminan; los `aria-disabled` que siguen siendo navegables conservan un foco legible y sus guardas de activación.
- Hover usa la misma superficie solo durante interacción de puntero. Una tecla del mando desactiva el hover residual, evitando dos indicadores competidores. No usar `:has()` ni depender de `:focus-visible` para el mando de Tizen 6.
- Excepciones: el range conserva su pista y amplía el thumb; el tramo reproducido es claro (`--tv-focus`) y el pendiente gris (`--tv-input`), con contraste entre ambos de al menos 3:1 tanto en reposo como con foco. Los colores no se igualan al navegar con el mando; el botón transparente que despierta los controles no muestra texto, fondo ni indicador visual al recibir foco. Conserva su nombre accesible y la activación con OK. El botón del reproductor, ya blanco en reposo, se amplía ligeramente al enfocar, sin añadir un recuadro.
- Mantener identificadores estables de foco, `aria-current`, `aria-pressed`, radios y checkmarks. Inicio prefiere `hero-play`; si no está disponible, se conserva acceso a información y navegación.
- No animar el hero ni escalar tarjetas al enfocar. Al subir desde las filas de Inicio, el mando pasa por el hero antes de la cabecera y vuelve al inicio del área desplazable; si el hero excede la pantalla, desplaza solo lo necesario para mantener visible la acción. Si ya se enfoca una acción con el hero recortado, la primera flecha arriba lo revela y la siguiente permite continuar. No alterar la posición recordada al volver de ficha/reproductor ni desplazar horizontalmente la fila.
- Imágenes reales del catálogo con carga prioritaria para la portada; respaldo neutro al faltar o fallar. No se incorporó ninguna imagen nueva a producción: la referencia es compositiva, no contenido ficticio para la biblioteca.
- Texto ≥4.5:1 sobre los extremos neutros; foco y bordes de campos ≥3:1. Los scrims protegen el texto sobre fotografías; revisar imágenes especialmente luminosas en QA con la biblioteca real.

## Estados de carga

`LoadingState` unifica el indicador circular neutro y el texto centrado, con tipografía legible a distancia, espacio generoso y sin tarjetas decorativas ni porcentajes inventados. Usa `ink`, `accent`, `line`, `input` y `muted` de la paleta existente.

- `screen`: el conjunto indicador + texto se centra respecto a todo el viewport, sin heredar el padding ni el scroll de la página. Se usa en perfiles, Inicio, catálogo, ficha, carga del módulo de reproducción y preparación/cambio de episodio. No captura clics, no bloquea el header y no roba el foco.
- `region`: centra el mismo diseño en un área con altura reservada. La búsqueda mantiene operativo el teclado y las preferencias no bloquean el resto de ajustes. Restauración usa esta variante dentro de su composición ya centrada a pantalla completa; errores y reintentos conservan su tratamiento independiente.
- `inline`: versión compacta para el buffering junto al transporte. El guardado de preferencias y las acciones de botones siguen siendo feedback local, no overlays globales.

Los loaders conservan `data-loading` para la restauración de foco y un único `role="status"` con anuncio amable y atómico. El indicador es decorativo y solo gira con `prefers-reduced-motion: no-preference`; no añade timers de JavaScript. En perfiles se oculta visualmente el encabezado mientras se espera la lista para no superponerlo al centro de carga.

## Controles y búsqueda temporal del reproductor

El centro muestra únicamente Reproducir/Pausa, sin botones visibles ±10 s. La franja inferior reúne Episodios a la izquierda, Anterior/Siguiente al centro y un icono de velocímetro a la derecha, alineados a 720p/1080p; en anchuras pequeñas la navegación de episodios ocupa una segunda fila. Anterior/Siguiente conservan sus etiquetas y se deshabilitan en los extremos; al terminar el episodio siguen abajo, sin duplicarse en el mensaje central. El velocímetro tiene nombre accesible y abre solo velocidades de 0.5× a 2×, en películas y series, sin selección de versiones. Volver, Episodios, Anterior/Siguiente y Velocidad no tienen fondo ni borde en reposo; mantienen el fondo transparente también con foco/hover y muestran únicamente un contorno integrado de 2px. La clase acotada `tv-player-control` queda fuera de la inversión blanca del foco general; Reproducir/Pausa conserva su superficie clara.

La barra distingue la posición real (marca fina) del destino provisional (thumb) y presenta una hora de destino grande, diferencia temporal y ayuda de mando. No añade miniaturas ni cambia la paleta. En selección se pausa el vídeo, se mantiene visible el overlay y no se salta hasta confirmar con OK; Atrás cancela sin salir y ambos restauran el estado previo. Las flechas sobre controles secundarios o dentro de diálogos conservan su navegación. Desde el overlay oculto, la primera flecha horizontal inicia la búsqueda.

Las pulsaciones cortas mueven 10 s; mantener una dirección usa una cadencia propia de 180 ms con pasos de 30 s tras 1 s y 60 s tras 3 s. Las teclas multimedia acumulan destinos ±10 s con debounce de 300 ms y feedback inmediato; las renovaciones en curso serializan la aplicación sin descartar pulsaciones nuevas. Cancelar, cambiar de versión/episodio/sesión o desmontar limpia temporizadores y borradores; la suspensión cancela los borradores sin reanudar en segundo plano.

## Selector de episodios durante la reproducción

El selector es un diálogo lateral compacto, centrado verticalmente y separado del borde derecho. Ocupa el 60% de la altura del viewport, con máximo de 36rem y ancho máximo de 44rem; nunca vuelve al panel de altura completa. La cabecera reducida conserva el título y una línea con la serie y episodio actual, sin tarjeta decorativa de icono. No repite el nombre de la temporada ni añade una segunda cabecera con contador sobre la lista. El cierre es transparente y tiene foco visible. En TV, una columna de 9.5rem permite recorrer temporadas; la columna restante muestra filas compactas con miniatura, número, título de hasta dos líneas y acción de reproducción. El episodio actual es legible, está marcado «En reproducción» y no puede activarse de nuevo. Solo esa fila lleva una superficie seleccionada; las demás no se encierran en tarjetas.

Temporadas y episodios desplazan de forma independiente, sin mover la cabecera ni la película subyacente. Al abrir se revela la temporada y episodio actual; al cambiar de temporada se reinicia el scroll de su lista. En pantallas estrechas las temporadas se sitúan arriba. El mando recorre temporadas con ↑/↓ y pasa a los episodios con →; Atrás cierra y devuelve el foco a Episodios sin alterar la pausa. Se mantienen las traducciones, las temporadas especiales y el estado vacío.

## Verificación

```sh
node --test apps/tv/tests/*.test.mjs
pnpm --filter tv lint
pnpm --filter tv build
pnpm --filter tv build:tizen6
```

`tests/theme.test.mjs` fija la paleta anterior, comprueba contraste y degradados sRGB, verifica el token de tamaño compartido por perfiles/Tizen y los contratos separados de acción clara, tarjeta grafito y lectura transparente tras el lowering, con excepciones para fotografías, range y controles transparentes.

Los escenarios se ejecutan **solo con playwright-cli**, sobre producción mediante preview, con datos simulados y un MP4 sintético. Instrucciones en `README.md`:

- `tests/loading-state.playwright.txt`: peticiones retenidas de forma determinista para revisar perfiles, Inicio, catálogo, ficha, preferencias, búsqueda, restauración y carga/preparación del reproductor. Verifica geometría a 720p/1080p, semántica, ausencia de scroll añadido y teclado operativo. Capturas `.playwright-cli/tv-loading-*.png`.
- `tests/smoke.playwright.txt`: flujo completo, reproducción/favoritos desde Inicio, perfiles, configuración, búsqueda, ficha, reproductor, renovación y episodios. Comprueba controles transparentes y foco sin relleno, diálogo compacto del 60% de altura a 720p/1080p, restauración de foco y una biblioteca sintética de 28 temporadas con 24 episodios cada una, títulos largos y Especiales vacíos. Cabecera sin solapamientos a 800/1024/1100/1280/1440/1920 px. Capturas `.playwright-cli/tv-surfaces-*.png`.
- `tests/cinematic.playwright.txt`: composición a 720p/1080p, hero alto, fotografía, desplazamiento horizontal con mando y flechas, retorno real con flecha arriba desde las filas al hero sin saltar a la cabecera ni conservar el recorte, cabecera opaca al desplazar, reanudación del episodio correcto desde Inicio, favoritos aislados por destacado, serie sin episodios, título largo, imagen fallida, respuesta de detalles antigua, errores/reintento y estados vacíos de biblioteca/perfiles. Capturas `.playwright-cli/tv-cinematic-*.png`. Ejecutar en contexto nuevo. Por defecto reutiliza la fotografía ya existente de autenticación solo como material de prueba.
- La opción de prueba `?referenceArt=1` permite servir `/tmp/zynema-tv-cinematic-art.jpg` como fotografía de comparación. Es material temporal de QA, no se distribuye ni es una dependencia del escenario por defecto.

El build `tizen6` debe servirse con `preview --mode tizen6`, parando el preview anterior. Chromium moderno no emula el motor ni el mando del televisor: se requiere QA de Tizen/webOS en hardware, CORS, imágenes y archivos multimedia reales. Los HTTP 401/503/404 provocados por los fixtures son intencionales, no errores de JavaScript de la aplicación.
