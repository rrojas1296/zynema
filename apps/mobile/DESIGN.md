# Zynema Mobile — design direction

## Context

Native Android/iOS companion for people connecting to their own Zynema server and watching their media library. The existing web client is the source of truth for metadata, content groupings and vocabulary. No administrative dashboard, registration, synthetic catalog, or TMDB requests from the mobile client.

## Visual system

- Cinematic content-first layout: actual backdrops and posters carry the visual identity; UI chrome remains restrained.
- Primary accent `#7407f0`, foreground `#fafafa`, dark background `#0b0b0b`, secondary `#141414`, cards `#1c1c1c`, border `#2b2b2b`.
- Light and system modes have corresponding contrast-aware neutrals; dark is the initial preference.
- Tokens: `src/constants/design-tokens.ts`, NativeWind color variables configured in `src/providers/app-providers.tsx` and consumed by `tailwind.config.js`.
- Native system typefaces respect Android/iOS text rendering and font scaling. No unlicensed/bundled external display font.
- Spacing rhythm 4/8/16/24/32/40; radii 8/12/16. Primary controls have a 48-point minimum target.
- Source-distributed React Native Reusables Text/Button primitives, adapted for native targets; native TextInput and semantic accessibility roles.

## Navigation and composition

Server discovery → authentication → required password change if applicable → viewing profile → native bottom tabs. Details and playback live outside the tabs. Main routes delegate to feature screens. Native back behavior is preserved; playback owns orientation and lifecycle cleanup.

Lists use virtualized media grids and horizontal shelves. Filters remain explicit and reflect real server parameters. Empty/error/loading states do not fabricate content. Playback is immersive and uses native decoding with an accessible custom control layer.

## Assets

The mobile mark and wordmark live in `assets/brand/` as SVGs. Run `bash apps/mobile/assets/brand/render-native-icons.sh` from the repository root after editing them (requires `rsvg-convert`, ImageMagick and Node.js). The script regenerates the SVG XML used in app screens, the PNGs required for the native launcher icon and splash screen, and the matching SVGs and icons in `apps/web/public/`. Authentication photograph from web `src/assets/images/auth-background.jpg`. Media art comes from the connected server.

## Validation boundary

Visual quality and accessibility are reviewed from source only during this implementation. No screenshots, application execution, simulator, emulator, or physical-device validation has been performed. Device QA must include dynamic type, VoiceOver/TalkBack, safe areas, touch targets, long translated strings, portrait/landscape transitions, and real media sources.
