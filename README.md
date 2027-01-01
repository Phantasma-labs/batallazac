# La Toma de Zacatecas

An interactive 3D map of the **1914 Battle of Zacatecas**, built with React and three.js. The Blender terrain
uses real elevation data. Animated formations, a bilingual timeline and three general profiles tell the story of the battle.
Five Spanish films have English subtitles. The map narration is in Spanish.

## Run locally

Use Node.js 24 or 26 and npm. From a clean checkout, run

```bash
npm ci
npm run dev
```

Open http://localhost:5173 in landscape. Press Play to start, choose a time on the timeline to jump,
or select a general to pause and read their profile. The default camera holds the whole board in view.
For development, use `?cam=free` for pan, orbit and zoom or `?zoom=on` for directed shots.

The three GLBs in `public/models/`, Draco decoder, map audio, posters and captions are included.
The five films and three portrait MP4s are hosted separately. Without them the map still runs and
unavailable films close automatically. See [HANDOVER.md](HANDOVER.md) for local media setup,
deployment history and the remaining physical iPad checks.

## The units: formations of bars

The map has no 3D statues or props (they were retired on 2026-10-14; the files are in `_archive/statues/`). Only the floor, the
ground glows and the compass are models, about 4.6 MB in all.

- **The units are drawn as a force of outlined rectangular bars** with a lit chevron at its head, a flag and a name chip
  (`src/scene/Force.tsx`; infantry in a front of three lines, the artillery as a line of guns with caissons; yellow, red and blue by
  side). A force walks its unit's marches as a column, deploys when it stops, sparkles while the unit fires, and its guns' barrels
  are where the shells leave from (`GUN_MUZZLES` in `gunFire.ts`).
- **Ángeles' artillery is one formation until 10:30**, when it divides: half marches to Cerro de Loreto (there at 11:00) and half
  stays at Vetagrande. (The two halves are two units of the timeline, `angeles` and `angeles-rear`; `Force` draws each its half of the
  guns, from the same place, so they are the battery until the first half sets off.)

## Languages: Spanish and English

The page opens in the visitor's language: Spanish if any of the browser's languages is Spanish, English otherwise. The **ES/EN
button** next to the sound button switches it (remembered in `localStorage`, the page reloads), and **`?lang=es`** or **`?lang=en`**
in the address forces one (it wins over the saved choice). `src/i18n.ts` has the detection; interface strings are written where they
are used with `t('español', 'English')`, and events and units carry `{ es, en }` pairs.

Media are per language, with Spanish as the fallback: a video in `VIDEO_SOURCES` (`src/video/videos.ts`) and a line in
`NARRATION_SOURCES` (`src/timeline/narrationLines.ts`) take an optional `en` file. Today no film has an English cut: the English page plays the Spanish films with English subtitles (`*.en.vtt`), and the map narration is Spanish in both languages. To add one:
`npm run optimize-video -- <master.mov> <id>-en`, upload it to R2 (see Deploy), then `en: { src: 'videos/<id>-en.mp4' }` on its source (the Spanish poster is
reused); for a narration line, `en: { src, seconds }` (the day is paced by the length of the lines).

## Updating models from Blender

Only when replacing the included models, set `EXPORTS_DIR` to the export folder containing `meshes/` (default `../Blender/Exports`). After re-exporting run `npm run sync-assets` again and reload. It checks the
export folder against `src/scene/assets.json` and reports, by name, a model that is missing, renamed,
unused, empty or still being written. If it refuses to sync, your previous working copy is left untouched.

To add a piece: export its `.glb` and add one line to `assets.json`.

[`Blender/heightmaps/bake_floor_mesh.py`](docs/superpowers/specs/2026-10-01-scene-foundation-design.md#stage-0--blender-bake-the-floor-done-2026-10-01)
describes how the terrain is baked from the height map into a 100k-triangle mesh (the script itself lives
in the production workspace, not in this repo).

## Deploy (kiosk or any static host)

```bash
npm run build         # public/ is copied into dist/ at build time, so rebuild after each sync
```

Serve `dist/` with any static web server (`npm run preview` for a quick local check). There is no
backend, but browsers do not allow opening `dist/index.html` straight from disk (`file://`): the page
shows a hint instead of the map. Use HTTPS or localhost for offline support. Each film or portrait must finish caching online before offline use.

### The films live in R2, not in git

`public/videos/*.mp4` is git-ignored. In production the Worker (`worker/index.ts`, bound as `FILMS` in `wrangler.jsonc`) serves
`/videos/*.mp4` from the R2 bucket `toma-zacatecas-films`, with Range support, and falls back to the copy in `dist/` if a key is missing.
Posters and subtitles (`.jpg`, `.vtt`) are ordinary static assets and deploy with the build. After optimising a film, upload it with
the key `videos/<name>.mp4` (needs `wrangler login` as the account that owns the bucket):

```bash
npx wrangler r2 object put toma-zacatecas-films/videos/natera.mp4 --file public/videos/natera.mp4 --content-type video/mp4 --remote
```

`npm run deploy` publishes the Worker with its `FILMS` binding; it never touches the bucket's contents.

### Install and offline (PWA)

The page installs as an app (tablets and desktop; a manifest, 192/512/maskable icons and an `apple-touch-icon` are in `public/`) and
works offline after one visit. The Install button, next to the sound and language buttons, shows only while the browser offers the
install (Chromium); on an iPad use Share, Add to Home Screen. The service worker (`src/pwa/sw.ts`) is built as `dist/sw.js` and is
registered in production builds only, so the dev server never has a stale worker.

- **App files** (JS/CSS, models, Draco, audio, extras, posters, subtitles, manifest, icons; about 11 MB) are precached on install in
  `app-<hash>` and answered cache-first. `precachePlugin` lists `dist/` after the build and writes the list and a content hash into
  `sw.js`, so **any change to a precached file is a new cache name** and the old one is deleted on activate: there is nothing to bump by
  hand. The page is network-first, with the cached page as the offline fallback (any `?lang=`); it is stored under the scope root `/`, not as `/index.html`, because Cloudflare redirects `/index.html` to `/` and a redirected response cannot answer a navigation.
- **Films** are cached after their first play, in `films-v1` (never dropped by a deploy). The first request goes to the network so the
  film starts at once; the worker also fetches the whole file **without `Range`** (the Cache API cannot store a 206) and stores it. From
  then on the stored body answers every request, ranges included (206 with `Content-Range`, 416 past the end), which keeps seeking and
  Safari working offline. When online, once per run of the worker, a `HEAD` compares the ETag with the stored one and refreshes changed films. Only complete HTTP 200 MP4 responses qualify. A failed refresh preserves the old copy. To drop every stored film, change `FILMS` in `sw.ts`.
- `public/_headers` gives `/sw.js` and `/manifest.webmanifest` `Cache-Control: no-cache`, and the page asks for a new worker on every
  load, so updates reach a kiosk that is rarely reloaded. The Worker (`worker/index.ts`) is unchanged.
- **After touching `sw.ts`, check it in a real browser**, against `npx wrangler dev` (the Workers runtime, with Cloudflare's redirects) as well as `npm run preview`: `vite preview` does not redirect `/index.html` and hid a bug that the live site had. (`npm run build`, run one of them, then: load once, reload, play a film, go
  offline, reload and open `/?lang=en`, seek in the film). Cached lookups use `ignoreVary` on purpose: a module script is a CORS
  request, and a server that sends `Vary: Origin` would otherwise never match what was cached.

## How it works

| Piece | What it does |
|---|---|
| `scripts/sync-assets.mjs` | Validates and copies the exports into `public/`; swaps each folder in whole so a failed sync never leaves a half-written copy |
| `src/i18n.ts` | The page's language (browser, saved choice, `?lang=`) and `t` / `pick` / `byLang` |
| `src/scene/Force.tsx`, `formation*.ts`, `unitLabel.ts`, `flagCloth.ts` | A unit as a formation of bars with a chevron, a flag and a name chip  |
| `src/scene/Arrow.tsx`, `chevronArrow.ts` | The arrow of an attack: a chain of chevrons on the terrain, drifting toward the target |
| `src/scene/Terrain.tsx` | Loads the baked floor, applies the base-colour texture, reports the board's bounds |
| `src/scene/Piece.tsx` | Renders one piece GLB exactly as exported |
| `src/camera/MapCamera.tsx` | Frames the camera from the loaded bounds, clamps panning, zoom and height, applies keyboard pan |
| `src/camera/math.ts`, `keyboard.ts` | Pure, unit-tested camera and keyboard logic |
| `src/ui/` | Loader and an error screen for missing or broken assets |
| `src/profiles/` | The three general buttons (Ángeles, Villa, Natera) and their profile panel: `profiles.ts` (the store: opening pauses the day, closing resumes it from the same minute), `generals.ts` (all the panel text, ES + EN, from the approved research; see HANDOVER.md for the rules), `portraits.ts` (the silent portrait clips, `videos/<id>-portrait.mp4`, served from R2 like the films), `panelIdle.ts` (a panel nobody touches for 90 s closes). Spec: `docs/superpowers/specs/2026-10-29-general-profiles-design.md` |
| `src/pwa/` | The service worker (`sw.ts`, with its pure logic in `swLogic.ts`), the build plugin that writes its precache list (`precachePlugin.ts`), registration, and the install prompt (`install.ts`) |

Stack: Vite, React 19, TypeScript, three.js, @react-three/fiber, @react-three/drei, vitest.

## Development

```bash
npm test             # unit tests (camera maths, keyboard rules, asset sync); no assets needed
npm run typecheck
npm run build
```

The asset-manifest test runs against the included models. Poster and subtitle tests run without MP4s.
When any timeline MP4 is present, the tests expect all five films.

Design documents and the implementation plan are in [`docs/superpowers/`](docs/superpowers/).

## License

Code: [MIT](LICENSE) © 2026 Phantasma Labs. The license excludes models, textures, video and research material, including assets distributed here.
