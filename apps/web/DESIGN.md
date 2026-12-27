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

## Imágenes del hero

- El hero web solicita `original` para imágenes de TMDB, tanto fondo como póster de respaldo, mediante `src/features/catalog/utils/hero-image.ts`. Es la resolución del archivo disponible, no una garantía de 4K.
- La conversión se aplica solo en `HeroBackdrop`: no modificar tamaños de tarjetas, datos guardados, Android ni URLs de otros proveedores. Mantener recorte, overlays, carga prioritaria y respaldo existentes.
- `tests/hero-image.test.mjs` comprueba la conversión y los proveedores personalizados; `tests/hero-image.playwright.txt` verifica solicitudes reales interceptadas a 375/1280 px, respaldo ante error y tarjetas sin cambios mediante `playwright-cli`.

## Controles de fecha

- Usar `DatePicker` de `src/components/shared/date-picker.tsx` para fechas y `DateTimePicker` de `src/components/shared/date-time-picker.tsx` para fecha y hora. No introducir campos HTML `date` o `datetime-local`.
- Están compuestos por los componentes oficiales Calendar y Popover de shadcn, adaptados a la base Radix existente. Calendar usa `react-day-picker` 9 y `date-fns`; los selectores de mes, año, hora y minutos usan el Select del proyecto.
- Conservar `surface-panel`, los tokens de foco/selección y el portal compatible con pantalla completa. Los controles admiten teclado, estado deshabilitado e idiomas español, inglés y portugués.
- Una fecha es un valor civil `YYYY-MM-DD`: no convertirla implícitamente a UTC. El vencimiento manual conserva su regla de fin del día UTC. Cuando una pantalla necesita fecha y hora editables, `DateTimePicker` entrega `YYYY-MM-DDTHH:mm` local. El formulario de pago no pide fecha ni hora: las registra el servidor al recibir la solicitud.
- Con React Hook Form, conectar mediante `Controller` y conservar validación, `ref`, `onBlur`, `aria-invalid` y descripción del campo. El control expone el carácter obligatorio a tecnologías de asistencia; la validación obligatoria debe seguir en el formulario.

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

Para los controles de fecha, ejecutar también `apps/web/tests/date-picker.playwright.txt` mediante `playwright-cli run-code --filename=...`. Cubre los tres idiomas a 320/375/1280 px, una ventana de altura reducida, teclado/foco, fecha bisiesta, hora, limpiar/hoy y estado deshabilitado. El fixture `subscription.playwright.txt` verifica además el vencimiento UTC enviado por el formulario administrativo. `manual-payments.playwright.txt` verifica que el pago no permita elegir fecha/hora, exija comprobante y deje las observaciones al final.

El centro de subidas (`/admin/uploads`) mantiene la misma jerarquía graphite: filas con separadores, progreso neutro y estado semántico únicamente donde aporta significado. El indicador global debe permanecer visible al navegar sin bloquear contenido. Nunca presentar el 100% de bytes como archivo listo: distinguir recepción, cola, inspección y publicación. Pausar conserva bloques; cancelar requiere confirmación. Tras recargar, explicar la reselección del archivo, salvo que todos los bloques ya estén recibidos. Mantener nombres largos ajustables y acciones accesibles a 320 px. La operación y sus límites están documentados en `docs/uploads-queue.md`.

`tests/uploads-queue.playwright.txt` prueba navegación, recuperación, dos pestañas reales, cancelación, ausencia de credenciales API en S3 y encabezados traducidos es/en/pt a 320/375/1280 px. Ejecutarlo únicamente con `playwright-cli` y el Vite local indicado en el documento de subidas.

El fixture monta los componentes reales con datos locales, sin servidor ni cuenta real. Captura autenticación, dashboard, preferencias y catálogo a 375/1280 px; comprueba degradados, selección de preferencias y ausencia de desbordamiento horizontal. También verifica las cuatro opciones y el ajuste del menú de cuenta a 320/375/1280 px. Las capturas quedan en `.playwright-cli/`. No es una prueba de integración con datos del servidor.
