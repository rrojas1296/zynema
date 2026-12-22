# Zynema Mobile — design direction

## Context

Native Android/iOS companion for people connecting to their own Zynema server and watching their media library. The existing web client is the source of truth for metadata, content groupings and vocabulary. No administrative dashboard, registration, synthetic catalog, or TMDB requests from the mobile client.

## Visual system

- Cinematic content-first layout: actual backdrops and posters carry the visual identity; UI chrome remains restrained.
- Dark graphite palette aligned with web: foreground `#F4F4F6`, background `#090B11`, passive control `#191E28`, card `#11151D`, border `#303641`, input border `#7D838E`. No blue background role.
- The running app is dark-only (`settings-store.ts`). The unused light palette is not a supported theme or a visual-validation target.
- Screen: subtle full-screen diagonal `#191E28` → `#090B11` wash. Panels and inputs: `#191E28` → `#11151D`, diagonal, final stop at 72%. Actions and explicit selections: graphite `#292D35` → `#20242C`, with borders/checkmarks/labels retaining state clarity. Authentication uses neutral dark scrims over the existing photograph.
- `src/components/ui/gradient-surface.tsx` centralizes `ScreenGradient`, `SurfaceGradient` and `GradientPanel`. Decorative layers use `pointerEvents="none"`; panel radii are coordinated explicitly (`radius`, default 20). Do not add blue flat fills or decorative motion.
- Resume/episode cards, profile forms, search groups, select sheets, inputs, filled buttons and the active navigation indicator reuse those gradients. Native inputs, sheet keyboard integration, safe areas and hit targets remain intact.
- Keep semantic error/success/warning colors, colorful profile identity, real artwork, progress indicators and black playback/readability layers. Functional tracks and system/navigation fallback colors can remain flat neutral colors; they are not decorative panels.
- Tokens: `src/constants/design-tokens.ts`, NativeWind color variables configured in `src/providers/app-providers.tsx` and consumed by `tailwind.config.js`.
- Native system typefaces respect Android/iOS text rendering and font scaling. No unlicensed/bundled external display font.
- Spacing rhythm 4/8/16/24/32/40; radii 8/12/16. Primary controls have a 48-point minimum target.
- Source-distributed React Native Reusables Text/Button primitives, adapted for native targets; native TextInput and semantic accessibility roles.

## Navigation and composition

Server discovery → authentication → required password change if applicable → viewing profile → native bottom tabs. Details and playback live outside the tabs. Main routes delegate to feature screens. Native back behavior is preserved; playback owns orientation and lifecycle cleanup.

Lists use virtualized media grids and horizontal shelves. Filters remain explicit and reflect real server parameters. Select-sheet headings have no separate background or gradient: they show the sheet's continuous surface and scroll with the options, rather than overlaying them as a transparent sticky header. Only the chosen radio option uses the selected gradient and checkmark; sheet-close and masthead-search buttons remain transparent and borderless with their original touch targets. Empty/error/loading states do not fabricate content. Playback is immersive and uses native decoding with an accessible custom control layer.

## Assets

The mobile mark and wordmark live in `assets/brand/` as SVGs. Run `bash apps/mobile/assets/brand/render-native-icons.sh` from the repository root after editing them (requires `rsvg-convert`, ImageMagick and Node.js). The script regenerates the SVG XML used in app screens, the PNGs required for the native launcher icon and splash screen, and the matching SVGs and icons in `apps/web/public/`. Authentication photograph from web `src/assets/images/auth-background.jpg`. Media art comes from the connected server.

## Validation boundary

The gradient update passed lint, TypeScript, Node theme/playback tests and an Expo production Android export (Hermes bundle and assets). `tests/theme.test.mjs` verifies web/native panel endpoint parity, neutral backgrounds, text/status contrast, input-border contrast and basic noninteractive gradient wiring. These source-level checks are not a native renderer test or an APK build.

No connected Android device was available; no native screenshots, emulator/app execution or physical-device validation was performed for this update. Device QA must include visual gradient/banding inspection, dynamic type, VoiceOver/TalkBack, safe areas, touch targets, input focus/password visibility, select-sheet search/keyboard, long translated strings, portrait/landscape transitions, and real media sources.
