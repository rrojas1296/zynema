# Zynema Web

## Reproducción y recuperación

La [política compartida de reproducción](../../docs/playback.md) documenta los enlaces de duración adaptativa (doble de la duración del archivo, entre 2 y 10 horas), el lease de 75 segundos y las diferencias entre web, mobile y TV.

La web mantiene un stream sano sin recargarlo por tiempo. Renueva al reanudar/buscar cuando hace falta y puede reautorizar una sesión vencida preservando posición y play/pausa, incluso al volver de una pestaña suspendida.

Pruebas de lógica desde la raíz: `node --test apps/web/tests/player-session.test.mjs` (Node 24; arnés de hooks, sin navegador real).

## Identidad de perfiles

El avatar usa los colores `avatarGradient` guardados en DB, también en administración y en la vista previa de edición. Cambiar el nombre o la foto no recolorea el perfil. [Contrato, migración y pruebas entre plataformas](../../docs/profiles.md).

## Paleta y superficies

La [guía de superficies web](DESIGN.md) documenta los degradados grafito compartidos y el uso acotado del azul oscuro para acciones y selecciones. Incluye las pruebas de contraste y el fixture visual para `playwright-cli`.

## React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
