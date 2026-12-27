# Dependencias móviles

Versiones resueltas en `pnpm-lock.yaml` al implementar el cliente. Se conserva Expo SDK 58 del proyecto inicial; no se reinicializó ni se actualizó a otro SDK. Las dependencias nativas se instalaron con `npx expo install ... --pnpm` desde `apps/mobile`.

## Plataforma y navegación

| Paquete                        | Versión |
| ------------------------------ | ------- |
| expo                           | 58.1.3  |
| react / react-dom              | 19.3.0  |
| react-native                   | 0.88.2  |
| expo-router                    | 58.1.0  |
| expo-dev-client                | 58.0.23 |
| expo-constants                 | 58.0.16 |
| expo-linking                   | 58.0.17 |
| expo-splash-screen             | 58.0.15 |
| expo-status-bar                | 58.0.6  |
| expo-system-ui                 | 58.0.7  |
| react-native-safe-area-context | 5.11.1  |
| react-native-screens           | 4.31.0  |
| react-native-web               | 0.21.4  |

## Interfaz y multimedia

| Paquete                        | Versión |
| ------------------------------ | ------- |
| nativewind                     | 4.2.7   |
| tailwindcss                    | 3.4.19  |
| @rn-primitives/slot            | 1.5.2   |
| class-variance-authority       | 0.7.1   |
| clsx                           | 2.1.1   |
| tailwind-merge                 | 2.6.2   |
| lucide-react-native            | 1.89.0  |
| react-native-svg               | 15.16.0 |
| react-native-reanimated        | 4.7.1   |
| react-native-worklets          | 0.13.0  |
| react-native-gesture-handler   | 3.3.0   |
| @shopify/flash-list            | 2.3.3   |
| expo-image                     | 58.0.19 |
| expo-video                     | 58.0.14 |
| expo-screen-orientation        | 58.0.4  |
| expo-linear-gradient           | 58.0.4  |
| @react-native-community/slider | 5.2.1   |

Los componentes base Text y Button adaptan el código fuente de React Native Reusables, no un paquete monolítico. Atribución y licencia en `THIRD_PARTY_NOTICES.md`. `react-native-css-interop` 0.2.7 es una dependencia de NativeWind 4.2.7. Metro expone explícitamente su directorio mediante `extraNodeModules` porque Babel importa su JSX runtime desde los archivos de la app y pnpm aísla las dependencias transitivas. Esto reutiliza la copia instalada por NativeWind, sin hoisting global ni versiones duplicadas. NativeWind estable 4 utiliza Tailwind 3; por ello se utiliza tailwind-merge 2, no su rama para Tailwind 4. La tipografía de la interfaz es la del sistema, sin fuentes adicionales.

### Evidencias y fecha del pago manual

Se añadieron con `expo install --pnpm`, manteniendo SDK 58:

| Paquete                                | Versión |
| -------------------------------------- | ------- |
| expo-image-picker                      | 58.0.10 |
| @react-native-community/datetimepicker | 9.2.1   |

Android usa el selector de fotos del sistema y exige una imagen del comprobante para enviar. El formulario no pide fecha/hora: el servidor registra el instante de recepción. `datetimepicker` permanece instalado desde la implementación inicial, pero ya no interviene en este flujo. No se solicita cámara ni acceso general a la galería: `app.json` bloquea esos permisos. El selector de fotos es un módulo nativo: reconstruir el development client/APK si todavía no lo incorpora; una actualización OTA no basta. El borrador guarda número de operación e URI local por servidor/cuenta, nunca credenciales; la fecha antigua se restaura solo por compatibilidad y no se envía. Si el sistema elimina la imagen temporal, hay que volver a seleccionarla.

La exportación JavaScript Android se verificó, pero no sustituye una prueba en APK/dispositivo: selección y cancelación de foto, cambio a Yape/Plin y regreso, reapertura con borrador, bloqueo del envío sin imagen, pérdida de conexión y aprobación administrativa. El flujo externo continúa deshabilitado por defecto y no se expone en iOS.

## Datos, estado y formularios

| Paquete                                   | Versión |
| ----------------------------------------- | ------- |
| @tanstack/react-query                     | 5.108.4 |
| axios                                     | 1.22.0  |
| zustand                                   | 5.1.0   |
| zod                                       | 4.6.7   |
| react-hook-form                           | 7.92.0  |
| @hookform/resolvers                       | 5.9.2   |
| expo-secure-store                         | 58.0.4  |
| @react-native-async-storage/async-storage | 2.2.0   |
| expo-localization                         | 58.0.5  |
| i18next                                   | 26.7.2  |
| react-i18next                             | 17.1.13 |

## Herramientas

| Paquete                    | Versión |
| -------------------------- | ------- |
| typescript                 | 6.0.3   |
| @types/react               | 19.3.3  |
| babel-preset-expo          | 58.0.29 |
| @react-native/metro-config | 0.88.2  |
| oxlint (workspace raíz)    | 1.94.0  |
| oxfmt (workspace raíz)     | 0.81.0  |

### Corrección del bundle Android en EAS

`@babel/plugin-transform-react-jsx` se declara directamente en `devDependencies` del cliente móvil. El preset de NativeWind lo carga por nombre; depender de una copia transitiva expuesta incidentalmente por pnpm puede funcionar en desarrollo local y fallar en una instalación limpia de EAS con `Cannot find module '@babel/plugin-transform-react-jsx'`, durante `:app:createBundleReleaseJsAndAssets`. No se habilita hoisting global ni se modifica la configuración de TV.

Los parches se alinearon con la validación de Expo SDK 58: `expo` 58.1.5, `expo-linking` 58.0.18, `expo-router` 58.1.2 y `expo-splash-screen` 58.0.16. Las tablas anteriores registran las versiones iniciales; el lockfile contiene las versiones actuales. Para comprobar el empaquetado JavaScript de Android sin lanzar un build remoto, ejecuta desde la raíz:

```sh
pnpm --filter mobile lint
pnpm --filter mobile typecheck
node --test apps/mobile/tests/*.test.mjs
pnpm --filter mobile exec expo export --platform android --clear --output-dir /tmp/zynema-android-build-check
```

El export genera el bundle de producción, no un APK, y no sustituye la compilación nativa de Gradle.

No se añadió ESLint, Prettier ni Turborepo. `@react-native/metro-config` coincide con React Native para evitar un conflicto de peers de la instalación inicial. La comprobación estática de versiones Expo y peers no sustituye la validación en dispositivos.
