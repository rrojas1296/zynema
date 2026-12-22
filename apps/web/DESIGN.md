# Paleta y superficies de Zynema Web

## Dirección

Interfaz oscura y discreta: fondos grafito y degradados lineales de bajo contraste, tomando como referencia el panel **Media** del dashboard. El azul no es el fondo genérico de la aplicación; se reserva para acciones y selecciones puntuales. Este documento cubre la paleta web, no redefine el layout ni la identidad del producto.

La fuente de verdad es [`src/styles/theme.css`](src/styles/theme.css). No duplicar colores de superficie en componentes.

## Roles

| Rol                | Token / utilidad               | Uso                                                                                                                                                                                                                             |
| ------------------ | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lienzo             | `background` · `#090b11`       | Fondo base, campos y superficies de lectura sin elevación.                                                                                                                                                                      |
| Panel grafito      | `surface-panel bg-card`        | Degradado de `accent` (`#191e28`) a `card` (`#11151d`), 145°, segundo extremo al 72 %. Paneles, menús, diálogos, barras de filtros, tablas, resúmenes, notas y zonas de carga. Es el tratamiento del panel Media de referencia. |
| Fondo amplio       | `surface-wash bg-background`   | De `accent` a `background`, 155°, segundo extremo al 78 %. Cabeceras de catálogo sin imagen; nunca parte de `secondary`.                                                                                                        |
| Navegación lateral | `surface-sidebar bg-sidebar`   | De `card` a `sidebar` (`#0d1017`), vertical.                                                                                                                                                                                    |
| Cabecera           | `surface-header bg-background` | De `card` a `background`, vertical.                                                                                                                                                                                             |
| Selección          | `surface-selected`             | Azul oscuro sutil, de `#1c2636` a `secondary` (`#131d2e`), 145°. Pestaña activa, navegación seleccionada, filtro activo, preferencia marcada o paso actual de carga. Incluye color de respaldo.                                 |
| Acción principal   | `primary` · `#293244`          | Relleno acotado de botones y estados activos pequeños; no paneles ni fondos completos.                                                                                                                                          |
| Hover neutro       | `accent` · `#191e28`           | Filas, opciones de menú y elementos interactivos sin seleccionar.                                                                                                                                                               |
| Placeholder        | `muted` → `accent`             | Skeletons. Las imágenes sin cargar usan `card`; no azul de selección.                                                                                                                                                           |

Los degradados interpolan en OKLab si el navegador lo soporta, con la interpolación habitual como respaldo. Son estáticos: no añadir animaciones o efectos decorativos a las superficies.

## Reglas de aplicación

- Para un bloque pasivo, reutilizar `surface-panel` con `bg-card` como respaldo. No usar `bg-secondary` ni `from-secondary` para paneles, placeholders, tablas o fondos generales.
- Usar `surface-selected` solo cuando exista una selección real. Admite variantes, por ejemplo `peer-checked:surface-selected`.
- Mantener selecciones reconocibles también mediante borde, texto, peso, icono o estado accesible; no depender exclusivamente del tono azul.
- Conservar los colores semánticos de error, éxito y advertencia. Los gradientes de avatar son identidad de perfil, no superficies genéricas: se mantienen sus colores.
- Conservar fotografías, posters y overlays de contraste del reproductor y catálogo. En autenticación, la foto lleva un degradado oscuro neutro, sin teñir toda la pantalla con `secondary`.
- No convertir cada control en un panel: los campos, badges neutros, filas y estados hover pueden seguir usando rellenos planos discretos.

## Verificación

Desde la raíz del repositorio:

```sh
node --test apps/web/tests/*.test.mjs
pnpm --filter web lint
pnpm --filter web build
```

`tests/theme.test.mjs` comprueba separación de superficies/selección y contraste AA en los extremos de los degradados: texto normal/secundario y colores de estado ≥ 4.5:1; foco y bordes de campos ≥ 3:1. No sustituye una auditoría de todas las combinaciones de opacidad, overlays o contenido multimedia.

Las pruebas de navegador se ejecutan con `playwright-cli`, según `AGENTS.md`. Con Vite iniciado:

```sh
pnpm --filter web dev --host 127.0.0.1
# En otra terminal, usar el puerto que indique Vite:
playwright-cli -s=surfaces open http://127.0.0.1:5173/ --mobile
playwright-cli -s=surfaces run-code --filename=apps/web/tests/surfaces.playwright.txt
playwright-cli -s=surfaces close
```

El fixture monta los componentes reales con datos locales, sin servidor ni cuenta real. Captura autenticación, dashboard, preferencias y catálogo a 375/1280 px; comprueba degradados, selección de preferencias y ausencia de desbordamiento horizontal. También verifica las cuatro opciones y el ajuste del menú de cuenta a 320/375/1280 px. Las capturas quedan en `.playwright-cli/`. No es una prueba de integración con datos del servidor.
