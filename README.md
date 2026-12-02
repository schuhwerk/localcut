# LocalCut

A browser-based video snipping tool powered by FFmpeg WASM.

## Features

- **Local Processing**: Video files are processed entirely in your browser.
- **Privacy**: No files are uploaded to any server.

## Usage

1. **Cut Video**:
   - Drag & drop a video file.
   - Use `I` and `O` keys (or buttons) to mark In/Out points.
   - Press `Enter` to add a segment.
   - **Naming**: Segments with the **same name** are merged into one file. Different names create separate files.
   - Click "✂ Cut" to process and download.

2. **Mode** (Settings ⚙️):
   - **Copy** (default): no re-encoding, lossless, takes seconds. A cut starts at the keyframe before In (on phone videos up to about 1 s early).
   - **Re-encode**: frame-exact cuts, applies Rotation and Scale. Runs on one CPU thread, so a 1080p clip can take longer than its own duration. The status line below the log shows progress; "Stop" cancels.
   - **Multi-thread** (experimental, Re-encode only): loads a second ffmpeg core (32 MB, cached after first use) that runs on up to 8 threads: about 2× faster on 4 cores, 6× on 8 or more. Needs a cross-origin isolated page (https or localhost; the service worker sets this up, possibly after one reload). Its memory is fixed at 1 GB, so outputs merged from many segments (more than 16 at 1080p, 4 at 4K) fall back to one thread.

3. **Export Command**:
   - Click "Cmd" to generate FFmpeg commands for local execution.
   - Enable "CUDA" in Settings (⚙️) to generate commands with NVENC flags (fast!).

## Hotkeys

| Key | Action |
|---|---|
| `Space` | Play / Pause |
| `I` | Set In Point |
| `O` | Set Out Point |
| `Enter` | Add Segment |

## Notes

- **CUDA/GPU**: Not supported in browser (WASM is CPU-only). Use "Cmd" to run with GPU locally.
- **No picture, only audio**: the browser can't decode the video codec, e.g. HEVC/H.265 phone videos in Chrome on Linux. Cutting still works (ffmpeg.wasm has its own decoders); Firefox shows the picture if the system has an HEVC decoder.
- vibe-coded with gemini 3 Pro

## Serve Locally

Opening `index.html` directly (`file://`) works in Firefox. Chrome blocks loading the ffmpeg core from `file://`, so serve the folder:
```bash
python3 -m http.server 8080
# Then open http://localhost:8080
```

## Tests

Browser tests in `tests/` (Playwright, Chromium and Firefox) cut a generated sample video in Copy, Re-encode and Multi-thread mode and check the outputs' durations; another test renders the help page. They need `ffmpeg`, `ffprobe` and `python3` on the PATH:
```bash
cd tests
npm ci
npx playwright install chromium firefox   # once, if the browsers for this Playwright version are missing
npx playwright test
```

`coi-serviceworker.js` caches the app for offline use (PWA) and sets COOP/COEP headers on static hosts such as GitHub Pages. Bump `CACHE_NAME` there (and `app-version` in `index.html`) on every release, or installed copies keep the old files.