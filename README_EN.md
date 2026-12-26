<p align="right">
  <a href="./README.md">简体中文</a> <strong>English</strong>
</p>

<p align="center">
  <img src="./acta-logo.svg" alt="Acta" width="340">
</p>

<p align="center">
  <strong>Current version v4.4.0-beta.3</strong>
</p>

Acta is a local-first notes and tasks app that brings writing, action, and organization into one calm workspace. The project shares a single web interface across Tauri desktop apps for Windows/macOS, a Capacitor Android app, and a modern-browser PWA.

![Acta desktop interface](./acta-preview.png)

## Features

- Bidirectional links between notes and tasks: a "Linked items" summary stays visible in the editor above the body (it lists the linked entries, each openable or unlinkable, and steps aside when there are none), while the link button in the toolbar opens a separate window for picking a project and for viewing or removing links; both places show the same content, and the window stays open when you remove a link
- High, medium, and low task priorities, plus subtasks, progress, immutable creation time, and optional start/due times; each subtask can also carry its own start and due time (set inline via the row's time pill or in the properties panel's "Subtask schedule" section; the due time must come after the start), and scheduled subtasks appear on their own dates in the month/week/day calendar views (with their parent task and an independent checkbox), turning red when overdue and unfinished
- Check-in tasks: generate from the create menu or quick capture, check in daily with streak/total counters and a last-7-days strip, optional start/due dates that feed the calendar, and a today badge on list cards
- Ordered subtasks: turn on "In order" to arrange subtasks by number and reorder them with arrow buttons; the default stays unordered
- Bulk subtask add & export: the editor's progress row offers "Quick-add subtasks" (one per line — paste a multi-line list and append them all at once) and "Export subtasks" (plain lines or a Markdown task list, copied to the clipboard or saved as a TXT / Markdown file); the export dialog puts format and scope on the left and a live preview on the right, so changing the format, the subtask scope (completed + open / completed only / open only), or the numbering style (none, `1.`, `1、`, `一、`, or `(1)`) re-renders the exact text that will be written
- Find inside the task & note editors: `Ctrl/⌘+F` or the find button in the editor toolbar opens a floating find bar — all matches highlight live via the CSS Highlight API (the body text is never rewritten), a current/total counter tracks progress, Enter / Shift+Enter or the buttons jump between matches, and Esc closes; the scope covers note bodies, task descriptions, and every subtask, while Markdown source mode locates matches via the selection
- Ordered subtasks can be reordered with arrow buttons or by dragging the leading number (checking a step auto-completes earlier unchecked ones); subtasks record their completion time and show the date next to the checkbox (hover for the exact timestamp, toggleable in settings), and the completed group can switch between oldest-first and newest-first ordering; in unordered mode a checked row lingers briefly, then slides into — or fades into — the bottom collapsed group (sharing the delay setting with the list); clicking "Add a subtask" focuses the new row and smoothly centers it in view, and ↑/↓ move the caret between neighboring subtasks while editing; folder views offer a "Show completed" switch; completed tasks wait a moment before settling (delay and switch configurable in task settings), leaving time to undo: where completed items stay visible they glide to the end of the list with a fluid, non-linear motion, and in views like the inbox they fade out after the pause
- An action history dialog in the lower-left dock lists recent operations (creation, deletion, completion, check-ins, subtask changes, classifications — up to 500 entries); entries about a specific item restore that item to the state before the action after an inline confirmation; data statistics moved into the workspace settings page; deleting a subtask requires a two-step inline confirmation
- A year/month/week/day calendar replacing Today: week numbers in the compact month view, independently scrollable desktop/mobile week layouts, and direct task/subtask completion in week and day views; tap the current-period label for a quick jump — year stepping plus a twelve-month grid, tap to land
- A plan board page: a modular canvas you compose yourself — task/note reference cards (corner-drag to resize, with per-card opacity and shown-content toggles — type pill, priority, date, preview, and footer each switchable, plus subtask display filters that hide completed rows or show completed only (same filter on canvas and export)), rich text (numeric font size, four fonts plus custom, bold/italic, a cycling alignment button, text color with six swatches plus a picker, and a background panel with fill / opacity plus stepless radius / padding sliders), and markers (arrow / box / ellipse / line with six swatches plus a color picker and adjustable stroke width; arrow heads and tails are set independently — none / arrow / dot / bar, ellipses take a fill color plus fill and stroke opacity; freehand is a modal continuous tool — pen / highlighter / eraser brushes in one panel with size, opacity, flow, tip shape (round / flat / square), and color, the eraser wiping whole strokes by radius) arrange freely, with positions saved and synced inside the Acta data (boards live in the data folder as `boards/`, so they survive upgrades and portable-exe replacements); a layers panel (button left of the customize button) lists every element in z-order with click-to-select and eye toggles for visibility, rows reorder by the grip with live gap-opening (dragged row tracks the pointer 1:1 while the rest give way, then slides into its new slot on release; on touch, hovering the list edge auto-scrolls with the drag, system interruptions cancel instead of committing, snapping and commits give light haptics, and the grip / eye / entry targets are enlarged for fingers), each freehand session groups its strokes automatically, and marquee selections combine with Ctrl/⌘+G and split apart with Ctrl/⌘+Shift+G; in a multi-selection the resize handles collapse onto the overall bounding box — eight handles (four corners plus edge midpoints) scale the whole group in place, cards / text / markers and strokes deform together with a minimum-size guard for cards, and the scaling is undoable; create, switch, rename, and delete as many boards as you like — the board selector sits right of the plan-board title; each board is personalizable — background pattern (dots / grid / none), background color, snap-to-grid, and pattern grid size, saved with the board (the customize button sits top-right of the canvas); drag on empty canvas to marquee-select components (drag any selected one to move the group, multi-delete), hold Space to pan temporarily, and middle-drag anytime; canvas actions undo / redo (toolbar and Ctrl/⌘+Z); deletions use a tap-again confirmation; the import dialog filters by type, classification, and search to multi-select items (unticking removes them), and each card has its own hover-remove control; linked tasks and notes on the same board stay joined by a following dashed bezier curve (can be turned off in settings); tapping a card opens the floating editor panel (width-draggable, its close button and resizer sliding along with the panel, auto-focusing the selection and restoring the previous viewport on close), the wheel / pinch zooms, pseudo-infinite panning rebounds with rubber-bands and no momentum, with virtualized rendering whose margin is adjustable in settings — per-board viewports are remembered; on mobile the canvas owns the gestures in the center pane, so dragging the render area pans the canvas without moving the page or bouncing the list, the floating toolbar sits above the frosted bottom bar (clearing the bar's height and the safe area, with the pen and multi-select bars stacking above it), and the marker menu opens as its own layer instead of being clipped by the toolbar's horizontal scroll; plan-board image / PDF export starts with an on-canvas area selection (the default frame contains every element with equal margins, auto-centered; drag the frame or handles to adjust, or jump back to all elements / current view), then asks the system for a location and file name on both desktop and Android (.actaplan / PNG / JPG / PDF)
- A summary page (formerly statistics) as a notes-and-tasks list: gather items created in a chosen period, list every subtask in full, tick some, and make a list picture in one click; a "Data statistics" dialog in the sidebar's lower-left dock reports the profile's total file size, file count, notes, tasks, classifications, and trash count
- A note base font-size slider that scales body text and every heading level together; heading size and heading font remain independently adjustable (serif, rounded, monospace, or a custom font), with separate sliders for in-paragraph line spacing and paragraph spacing; Markdown syntax typed in the visual editor (headings, lists, quotes, bold/italic, and more) applies instantly
- First-run OOBE onboarding: set the software data folder, theme and interface font, and launch animation step by step; it can be re-run from general settings, and the software data location can be changed later. On the web and mobile there is no file system, so the first step is ready from the start (settings stay on-device) instead of waiting for a folder. App-icon switching is an Android-only feature with four built-in presets (desktop builds always use the bundled default icon)
- MWS Light / MWS Dark brand themes (primary #FF6666, secondary #66CC66; the light theme paints the sidebar and titlebar in the brand colors) plus three previewable launch animations with a playback-speed control
- Empty states: when a list is empty or nothing is selected, the brand's little figure Handy (the pointed head with two eyes from the logo) takes the grey icon's place — it breathes with a slow rise and fall, blinks every few seconds and now and then nods, all within 2° / 2px, never bouncing and never looping a glow. The three cycles are offset (3.4 / 5.6 / 4.4 s) so they never line up into one mechanical twitch. The copy becomes a greeting for that context (lists, the editor and the trash each have their own set), picked at random on every visit and never repeating the last one; while you stay on the empty state it changes again every 11–18 s — the figure lifts its head, the line fades up, and the figure itself is not rebuilt, so its animation never restarts from the first frame. A search or filter that matches nothing is treated as “no match” and gets a neutral line instead of a rotating greeting. All nine languages have their own greetings, and with reduced motion the figure holds still while the copy still changes
- Mobile page transitions: switching views plays an entrance transition on the list container — fade (default, 200ms) or slide (270ms, directional by page order: later pages slide in from the right, earlier ones from the left, matching the bottom-bar spatial order); pick a preset in the Personalization page (fade / slide / none), and "reduce motion" degrades automatically; routine re-renders don't play the transition
- Whole-interface zoom: a Personalization-page slider from 85% to 125% (5% steps) scales the entire UI (layout, controls, text, and dialogs) — zoom is applied to the app content and top-level overlays instead of the root element, so media queries keep judging the real viewport: **zooming never changes breakpoint behavior or triggers layout jumps**; the plan-board canvas does not scale (it has its own camera system, like Figma's UI/canvas split) and its gestures stay pixel-exact 1:1; viewport sizes are carried by JS-maintained --acta-vh / --acta-vw variables (100vh/100vw visually overflow inside a zoom container), and every custom gesture (predictive back, drag reordering, pull-to-refresh, pane resizing, overlay positioning) is corrected across the visual/layout coordinate pair, tracking 1:1 at any zoom level; the setting is primed before the first frame so nothing flashes or jumps
- Deleting offers move-to-trash or delete-now; the trash is never emptied automatically and supports restore, delete-forever, and empty-all
- Folders, smart views, combinable task/note filters, and unified search; on mobile, the chevron beside the Inbox title opens a switcher with Inbox pinned first, so you can jump back to Inbox from any classification; a folder can be given a custom Emoji icon and color right in the create dialog (six presets plus a color picker); with the sidebar collapsed each folder is just its color circle (the rounded plate is gone) and the selected one is ringed in its own color; a folder page shows that folder's Emoji beside the title at full opacity over a soft glow of the same color, with a theme-colored spotlight gradient washing down over the page header from behind the title
- Customizable navigation bar: page buttons in the desktop sidebar and mobile bottom bar can be toggled freely and independently of each other (All tasks and All notes are hidden by default and can be re-enabled in settings; the two right-hand slots of the mobile bottom bar can be swapped for any remaining page, while the outer two stay fixed to Inbox and Calendar, and pages already in use are excluded from the menus; the two slots follow the configured left-to-right order, and every combination keeps all four entries on the same row)
- Rich-text editing and UTF-8 Markdown import/export for individual notes
- Note export (Markdown / PDF / image): a live preview of the actual output before exporting, with paper size, orientation, margins, font size, and title/date toggles; PDF comes in image-based (fixed layout) and text-based (selectable, copyable, searchable, with the Noto Sans SC font downloaded on demand and cached) kinds, and images support long strips or fixed-ratio pages, PNG / JPG, custom dimensions, themes, background images, and watermarks; on Android every export goes through the system save dialog, and large files are staged to disk and streamed to the destination instead of being carried through the bridge call, so long notes no longer crash on save
- A desktop context menu on an opaque panel, with cut, copy, paste, and select all for text, plus copy for any selected text
- Window dragging on desktop: the titlebar and the focus-mode header both move the window, and while any secondary dialog is open the titlebar strip at the top of the viewport and the dialog's own header drag the window too; double-click maximizes or restores. On desktop the settings page fills the whole window (no dimmed backdrop or margins), with Windows minimize/maximize buttons built into the settings header
- Simplified Chinese, Traditional Chinese, and English interfaces with theme and font settings
- All dropdown menus, scrollbars, sliders, date-time pickers (numeric input or a Material You-style clock dial, switchable any time), and settings toggles are custom-drawn controls; hover feedback uses scale instead of shifting, keeping motion restrained and smooth
- Compact mobile top chrome: the titlebar, page header, and settings header are each 48px (system safe-area insets are still fully respected), the search field moves up with them so content enters the viewport sooner, and the version chip is hidden below 360px so it never collides with the top-right actions; the pill-shaped button group in the top-right sits centered inside the titlebar's content row (a 40px capsule that never spills below the bar at any inset), lights up on press and fades on release, and leaves no sticky hover mask on touch
- Content safety: files are written completely before replacing the old ones; a single unreadable file is skipped and reported without affecting the rest; when both the cloud and this device changed, you choose what to keep; failed saves stay visible and retry automatically
- Daily backup: on by default on desktop and Android, once a day per profile, keeping the latest 7; can be turned off in Acta Data settings
- Local data folders, WebDAV, and Acta LAN sync: desktop and Android clients can automatically discover other Acta devices on the same network and exchange complete data folders directly. Acta LAN sync is its own page (Data sync in settings keeps only an "Open LAN sync" entry, and the mobile titlebar shortcut plus the sidebar radar entry open it directly; the desktop dialog widens to 880px, and on Android the page always fills the screen), with "Be discoverable" pinned first — this device sits at the center with a circular ripple, nearby devices fade in as bubbles, and tapping a bubble sends or imports data. This device's name, emoji avatar, and service port can be customized on desktop and Android alike, and discovery broadcasts, the radar, and sync requests all use the same identity; both sides can pick the exact data profiles involved, and choose between replacing a specific profile or copying the data in as a new one; pushes use two-stage confirmation (the other device first gets a notification, then a detailed consent dialog), and devices with "Trust this network" enabled confirm automatically; transfers show per-step progress, and a restorable backup is created automatically before anything is overwritten. Sync automations combine automatic backups, conflict checks, and transfers into entries that run when a device is found, on a schedule, or manually
- Desktop can keep running in the background: closing the window keeps Acta in the system tray so LAN discovery and sync automations continue; restore the window from the tray or Dock icon
- Page tabs: the tab strip now lives in the titlebar — it starts right of the brand (at the sidebar edge) and shares that vertical seam with the list and editor below, so the workspace lost its own first row and the list header sits directly under the bar. A tab turns the page you are on into "page · the item you have open", and renames show up in the tab immediately (long titles ellipsize first, the page name keeps its place) — each tab remembers its own view (inbox / calendar / todos / notes / a folder…), content-type switch, every filter in the panel, the search term, the selected item, the list scroll position and where you had read to in the editor, so switching tabs puts you back exactly where you left. `Ctrl/⌘+T` opens a tab (same view and filters, empty selection), middle-click or the hover × closes one, and right-clicking a tab offers duplicate / move to the side pane / close / close all (closing all leaves one empty tab of the same view in the main strip, and folds the side pane away). The two buttons after the last tab are new tab and the side pane; the right end of the bar holds the version capsule, “Saved” and the window controls on Windows, so the tab strip gets the whole middle. The side pane lives on the right edge of the workspace: opening it gives you an empty pane whose tabs share the bar, separated from the main strip by a short rule — drag a tab from the main strip into it and that page shows up on the right, or drag it back; cards in the pane open in the editor like anywhere else. Folding the pane sends its tabs back to the main strip, so no page hides out of sight; calendar, board, summary and trash keep the pane as well — the page fills the middle while the pane holds the right column at a narrower 240–320px, and clicking a card in the pane there means “open this item” (it lands on that item's list page with it selected; the board is the exception, its editor is a floating panel). Below 1120px the pane folds (tabs are kept and return when there is room); full-width pages ask for more (1280px, a month grid needs 760px) and hide the toggle below that. Tab layout is stored locally (`acta.tabs.v1`, v2 structure, legacy split layouts migrate) and does not travel with data profiles; mobile keeps the bar free of tabs (one page at a time)
- Version history: “Version history” under Software update on the About page lists recent releases newest-first (version, beta badge, date, a notes excerpt and the package size); pick any row to upgrade, reinstall or downgrade — the desktop app reuses the in-app update flow (download → countdown → update wizard), Android hands the package to the system installer, and the web app links to the release page. A downgrade warning expands in place under the row you clicked: an older build may not understand data written by this one (archive format, boards, fields added later), and nothing downloads until you confirm “I have a backup”. The channel switch inside the dialog is the same setting as the update-channel dropdown
- In-app updates: Acta silently checks GitHub Releases 6 seconds after launch, downloads an update in a dialog, then auto-restarts into the update wizard after a 6-second countdown (cancelable at any time — you can still install manually or later, and the downloaded package is reused); the About page offers a manual check plus an update channel — Stable receives only final releases while Beta also receives pre-releases (marked as such next to the version number); a download source switcher picks between GitHub Raw direct links and the gh-proxy.org accelerator (prefixed onto download URLs), with a desktop-only speed probe that fetches up to 1 MB from both routes and lists KB/s and elapsed time (the faster side is marked, unreachable ones show the HTTP status); the web app filters the releases list by channel; Release assets are uniformly named zip packages (`Acta-<version>-<platform>-<arch>.zip`); the updater picks the platform package by name and extracts it before installing; on Windows the updated exe keeps its original `Acta.exe` name and path, so shortcuts, startup entries, and familiar paths survive every update
- Android predictive back: the page keeps shrinking as you drag, and on commit it collapses and fades out instead of snapping back — the destination is swapped in while the surface is invisible and then fades in to settle, one pair of motions shared by view switches (folder / all tasks / calendar → Inbox), immersive note editing, settings, and every overlay, with no layer replaying its own close animation; going back from Inbox (minimize) also collapses and fades first and keeps that state until the window is taken away, restoring itself when you return. Back without a gesture (Android 13 commit callback, hardware back key) runs the same pair and can be turned off in general settings. The amplitude slider has two clearly different bands at 100% / 200% (whole page shrinks 14% / 30%), the corner radius grows to 32px while dragging and fills to 42px on commit with an eased rebound, and the settings backdrop turns transparent while dragging so the workspace shows underneath
- Android local notifications, system file pickers, and Storage Access Framework integration
- Installable PWA support with offline caching

## Quick start

Web development only needs Node.js 22+ and npm; desktop development additionally requires Rust stable and the Tauri system dependencies for the host platform.

```bash
npm install
npm run dev        # Vite dev server, open http://localhost:5173
npm start          # Tauri desktop app (starts the Vite dev server automatically)
```

Common commands:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dev server for web development |
| `npm run build` | Build the shared web assets into `dist/` |
| `npm run preview` | Preview the built output locally |
| `npm run typecheck` | Run strict type checking via vue-tsc |
| `npm start` | Start the Tauri desktop app |
| `npm test` | Run the headless smoke test through a Vite dev server (local Edge/Chrome) |
| `npm run desktop:build` | Build the desktop app for the current platform (runs `vite build` first) |
| `npm run windows:build` | Build the Windows x64 NSIS installer |
| `npm run macos:build` | Build an Apple Silicon (aarch64) macOS App and DMG on macOS |
| `npm run build:pages` | Build the PWA site into `docs/` (GitHub Pages) |
| `npm run android:sync` | Build the web assets and sync them into the Android project |
| `npm run android:build` | Sync assets and build an Android debug APK |

Android builds require JDK 21, Android SDK 36, and Node.js 22 (Capacitor 8 requirements). The debug APK is generated at `android/app/build/outputs/apk/debug/app-debug.apk` and is not committed to the source repository.

Note: **building or running straight from Android Studio does not copy the web assets** — the app keeps whatever page `cap sync` last copied into `android/app/src/main/assets/public`. After changing web code, run `npm run android:sync` (or just `npm run android:build`) before building the APK.

## Architecture

Acta follows a “shared web core + platform adapters” design. Notes, tasks, views, and most synchronization logic have a single implementation. Platform layers only provide system capabilities such as windows, file pickers, directory access, network proxying, and notifications.

```mermaid
flowchart TB
    Core["Shared web core<br/>Vue 3 + TypeScript Built with Vite"]
    Model["Data and UI logic<br/>Notes Tasks Search Sync adapters"]
    PWA["Browser / PWA<br/>Web APIs Service Worker"]
    Tauri["Tauri WebView<br/>Windows macOS"]
    Bridge["tauri-bridge.js<br/>Compatible desktop API"]
    Rust["Rust command layer<br/>Windows Filesystem WebDAV Cache"]
    Android["Capacitor WebView"]
    Native["Android native layer<br/>ActaSyncPlugin SAF Notifications"]

    Core --> Model
    Model --> PWA
    Model --> Tauri --> Bridge --> Rust
    Model --> Android --> Native
```

### Repository layout

The web app uses Vite 8 + Vue 3 + TypeScript: the root `index.html` is the Vite entry (SVG icon sprite + the `#app` mount point), the entire application shell is the template of `src/App.vue`, mounted by `src/main.ts`. The existing business modules keep their original form and are booted in the original script order by `src/boot.ts`; `public/legacy/renderer.js` stays a classic script because it exports page-level global bindings (`library`, `settings`, `renderAll`, …) and serves as the shared data layer. New code should live under `src/` (Vue SFCs or TypeScript), gradually replacing modules in `src/legacy/`.

| Path | Responsibility |
| --- | --- |
| `index.html` | Vite entry page: inline scripts, icon sprite, and the mount point |
| `src/` | Vue 3 + TypeScript app source: `App.vue` shell template, `main.ts` / `boot.ts` boot chain, shared styles |
| `src/legacy/` | Existing business modules (loaded as ES modules, files unchanged) |
| `public/` | Static assets copied verbatim: `legacy/renderer.js`, vendor libraries, icons, manifest, service worker, theme-boot |
| `dist/` | `vite build` output (the input for Capacitor `webDir` and Tauri `frontendDist`, not committed) |
| `src-tauri/` | Tauri 2 configuration, Rust commands, desktop permissions, and Windows/macOS icons |
| `android/` | Capacitor Android project and the native `ActaSyncPlugin` file bridge (Capacitor config: `capacitor.config.ts` at the repository root) |
| `scripts/` | Headless-browser smoke tests, preview screenshots, and Android icon generation |

### Platform build configuration

The desktop build merges a platform-specific config over the shared base. Platform-dedicated files are marked separately below:

| File | Platform | Notes |
| --- | --- | --- |
| `src-tauri/tauri.conf.json` | Shared base | Product name, identifier, icons, and other shared settings |
| `src-tauri/tauri.macos.conf.json` | **macOS only** | Overlay title bar with traffic-light position, macOS 10.13 minimum, `.app` and `.dmg` bundles |
| `src-tauri/tauri.windows.conf.json` | **Windows only** | NSIS installer, WebView2 bootstrapper, and installer language selector |

The macOS build targets Apple Silicon (`aarch64-apple-darwin`), set by the `macos:build` script in `package.json`. For Intel or universal binaries, switch the target to `x86_64-apple-darwin` or `universal-apple-darwin`.

### Continuous integration

Releases run automatically through GitHub Actions (`.github/workflows/release.yml`): every push to `main` reads the version from `src-tauri/tauri.conf.json` and builds all three platform artifacts — uniformly packaged as `Acta-<version>-<platform>-<arch>.zip` (`windows-x64` / `macos-arm64` / `android-arm64`) containing a single `Acta.exe` / `Acta.dmg` / `Acta.apk`. A plain numeric version (`x.y.z`) publishes as a regular Release marked latest, while a suffixed version (`x.y.z-betax`) publishes as a Pre-Release; release notes are extracted from the matching CHANGELOG.md section, and an already-published version is skipped (manual dispatch forces a re-release). `.github/workflows/build.yml` remains as a manually triggered build check (artifacts stay in Actions Artifacts; no Release, no tag).

### Data and synchronization

- Core data stays on the device by default; browser settings use `localStorage`, while directory handles use IndexedDB. Since v3.0.0 the desktop app keeps its software data next to the program by default (the `data` folder beside the exe), or in a location you choose, mirrored into `settings.json` there so it survives cache clears.
- A data folder contains `acta-manifest.json`, `classifications.json`, `boards/`, `notes/`, and `todos/`, with each note, task, and plan board stored separately. Since v4.2.0 every plan board lives in its own file (`boards/board-<id>.json`, carried through backups, LAN sync, and cross-device restores); folders written by v4 or earlier are upgraded to v5 on first read — boards migrate into per-board files and the legacy `boards.json` is removed — so replacing a portable build no longer loses boards.
- Tauri uses restricted Rust commands for system files, WebDAV, LAN sync, and cache management; Android uses a custom Capacitor plugin and the Storage Access Framework for user-authorized directories, with LAN sync implemented natively in the ActaLan plugin using the same protocol v2; the Android app is portrait-only.
- WebDAV credentials are used only for the server configured by the user. LAN sync runs only while "Be discoverable" is on, and both discovery and transfer require the random session token; incoming pushes require two-step confirmation in the interface by default (devices with "Trust this network" enabled accept automatically), and a complete, restorable backup is created under `backups/lan-sync/` in the software data folder before anything is overwritten (the latest 10 are kept automatically).

## Testing

```bash
npm test
```

The smoke test starts a Vite dev server programmatically and then drives the app in headless Edge/Chrome. It covers default task classification, creation/start/due times, per-subtask scheduling (inline panel and properties panel, validation, standalone calendar entries), seam geometry with a collapsed sidebar and the side tab pane, mobile calendar interaction, week-list scrolling, direct task/subtask completion, IME composition, strict view filtering, bidirectional links, OOBE onboarding, custom select menus, MWS themes, launch-animation speed semantics, the mobile app-icon presets, check-in tasks, ordered subtasks, and Markdown round-trips.

## Troubleshooting

### macOS says the app "is damaged and can't be opened"

Acta's macOS builds are not code-signed or notarized by Apple, so a DMG downloaded through a browser gets the system quarantine attribute; after dragging the app out, Gatekeeper may report it as damaged. If you trust the download source, clear the attribute in Terminal and open the app again (replace the path with your actual install location):

```bash
sudo xattr -r -d com.apple.quarantine "/Applications/Acta · 行记.app"
```

A `No such xattr` message for individual files just means that file had no quarantine attribute and can be ignored. The build pipeline also runs the same cleanup on its packaged output so downloads are less likely to trigger this.

## License

This project is licensed under the [MIT License](./LICENSE).
