# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm start` — run the Electron app in dev (electron-forge + Vite; opens DevTools automatically).
- `npm run lint` — ESLint over `.ts`/`.tsx` (`@typescript-eslint` + `import` plugin).
- `npm run package` — build an unpackaged app into `out/`.
- `npm run make` — produce platform installers (Squirrel/ZIP/Deb/RPM).
- No test runner is configured. The `test_*.js` / `test_*.py` / `test-*.js` files in the repo root are ad-hoc verification scripts, not a suite — ignore them unless asked.

There is no separate typecheck script; `tsc` runs implicitly via Vite during `npm start`. To typecheck without launching, run `npx tsc --noEmit`.

## Architecture

Electron desktop app with three Vite build targets wired by `@electron-forge/plugin-vite` (see `forge.config.ts`):

- **Main** (`src/main.ts`) — window + native menu + all `ipcMain.handle` endpoints. Owns the on-disk state: the *library directory* (default `~/Documents/MindMap`, override via settings) holding `.mindmap` JSON files, plus `mindmap-config.json` in `app.getPath('userData')` storing `{ lastOpened, settings }`. Tracks `currentFilePath` and `isDirty` and reflects them in the window title.
- **Preload** (`src/preload.ts`) — exposes a single `window.electronAPI` object via `contextBridge`. The `ElectronAPI` interface here is the contract between renderer and main.
- **Renderer** (`src/renderer.tsx` → `src/App.tsx`) — React 19 + Konva via `react-konva`.

**IPC contract is three-sided.** Any new IPC feature must touch all three files together: add an `ipcMain.handle('foo:bar', ...)` in `main.ts`, add a method to the `ElectronAPI` interface and bridge it in `preload.ts`, then call it from the renderer. The `menu:*` channels are a separate pattern — main sends them on native menu clicks, preload's `onMenuAction` fans them out via a single subscription, and `src/hooks/useMenuActions.ts` dispatches them into the store.

### Renderer state — `src/store/store.ts`

Single Zustand store (~1400 lines) with the `immer` middleware. This is the source of truth for the entire document.

- **Document shape** is defined in `src/types.ts` as `MindMapDocument`. The store's `toDocument()` / `loadDocument()` are the persistence boundary; the on-disk `.mindmap` file is exactly one serialized `MindMapDocument`.
- **Two graph layers**: `edges` are parent→child tree edges (mirroring `node.children`); `links` are associative cross-tree connections (separate concept, separate UI).
- **Nodes contain SubNodes** (`MindMapNode.subNodes`): checklist items or attachments, nestable, with optional `startTime`/`endTime` for the calendar view. A SubNode can be *promoted* to a real child node — the original SubNode keeps a `childNodeId` pointer, and collapsing that SubNode hides the spawned subtree in the layout.
- **Undo/redo** uses JSON snapshots pushed onto `undoStack`/`redoStack`. Any mutating action that should be reversible must call `pushUndo()` before mutating. Adding a new action without `pushUndo()` silently breaks undo for that operation.
- **`manualPositions`** override computed layout per-node — set when the user drags a node. The layout engine respects them; clearing them returns the node to auto-layout.
- **Connector style has legacy + new fields.** `connectorStyle` (`bezier`/`orthogonal`/`horizontal`) is deprecated and kept only for backward compat with existing files. The current model is two orthogonal axes: `connectorAnchor` (`adaptive`/`horizontal` — *where* connectors attach) and `lineStyle` (`bezier`/`orthogonal`/`straight` — *shape* of the line). Both are stored on the document and the store.

### Layout — `src/layout/layout.ts`

Modified Reingold-Tilford tree layout with **side-aware** placement: each subtree can be assigned to the left or right of its root, and the algorithm packs siblings on each side independently. Node heights are dynamic (depend on subnode count). `manualPositions` short-circuit the computed position for individual nodes.

### Canvas — `src/components/canvas/MindMapCanvas.tsx`

Largest file in the codebase (~2150 lines). All Konva rendering, hit-testing, dragging, panning/zooming, viewport clamping, and inline editing live here. Most interaction bugs route through this file.

### Auto-save (two independent paths in `src/App.tsx`)

1. **Debounced library write** — fires 2s after any store change while in the editor, calls `electronAPI.libraryUpdate(currentFilePath, ...)` directly. This is what makes "it just saves" work.
2. **Interval-based fileSave** — driven by `appSettings.autoSaveInterval` (0/30/60/300s), only runs when `isDirty`, calls `electronAPI.fileSave(...)` (which goes through main's `currentFilePath`) and clears the dirty flag.

These can race; if you touch persistence behavior, reason about both.

### Boot flow

`App.tsx` calls `electronAPI.getLastOpened()` on mount. If a previously open file is still on disk, it re-opens automatically and goes to the editor; otherwise it shows the `FilesHome` library browser. The `isBooting` flag suppresses the home screen flash during this check.

### Vite globals

`MAIN_WINDOW_VITE_DEV_SERVER_URL` and `MAIN_WINDOW_VITE_NAME` are globals injected by `@electron-forge/plugin-vite` at build time — referenced in `main.ts` to switch between dev-server and packaged-asset loading. Don't redeclare them.

## Repo notes

- `changes.md` documents the `moley` branch divergence from `main` but is partially out of date (e.g., it refers to `src/style/global.css`; the actual path is `src/styles/global.css`). Treat it as a historical changelog, not a source of truth.
- `out/`, `.vite/`, and `node_modules/` are build artifacts — never edit by hand.
