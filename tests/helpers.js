import { expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const CACHE = path.join(path.dirname(fileURLToPath(import.meta.url)), '.cache');
export const SAMPLE = path.join(CACHE, 'sample.mp4');

// Duration in seconds of a media file, read with ffprobe.
export const duration = file => parseFloat(execFileSync('ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString());

// Opens the app and waits until it is cross-origin isolated (needed for lib/mt): on a fresh profile
// coi-serviceworker registers itself and then reloads the page, so evaluate fails until the reload is done.
export async function openApp(page) {
    await page.goto('/');
    await expect.poll(() => page.evaluate(() => crossOriginIsolated).catch(() => false), { timeout: 20_000 }).toBe(true);
    await page.waitForLoadState('load');
}

// Starts a cut without awaiting proc() (evaluate would block until it finishes), waits for it,
// saves the downloads to dir and returns { files: {name: path}, log }.
export async function cut(page, dir) {
    const downloads = [];
    const onDownload = d => downloads.push(d);
    page.on('download', onDownload);
    await page.evaluate(() => { proc(); });
    await page.waitForFunction(() => !busy, null, { timeout: 280_000, polling: 250 });
    page.off('download', onDownload);
    const files = {};
    for(const d of downloads) {
        files[d.suggestedFilename()] = path.join(dir, d.suggestedFilename());
        await d.saveAs(files[d.suggestedFilename()]);
    }
    return { files, log: await page.evaluate(() => $('log-con').innerText) };
}
