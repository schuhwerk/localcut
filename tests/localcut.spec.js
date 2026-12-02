import { test, expect } from '@playwright/test';
import { SAMPLE, duration, openApp, cut } from './helpers.js';

// Segments are merged by name: "a" joins two segments (exercises the concat paths), "b" is one.
// In/Out lie on the sample's keyframes (every 0.5 s). Copy mode still comes out up to ~0.35 s longer
// (merged "a": 4.85 s), so it gets a looser tolerance.
const SEGS = [{ s: 1, e: 4, n: 'a' }, { s: 5, e: 8, n: 'b' }, { s: 9, e: 10.5, n: 'a' }];
const EXPECTED = { 'cut_sample_a.mp4': 4.5, 'cut_sample_b.mp4': 3 };

let errors;
test.beforeEach(async ({ page }) => {
    errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await openApp(page);
});
test.afterEach(() => expect(errors).toEqual([]));

test('help renders the README', async ({ page }) => {
    await page.evaluate(() => showHelp());
    await expect(page.locator('#md-con h2').first()).toBeVisible();
    await expect(page.locator('#md-con')).toContainText('Serve Locally');
});

for(const [name, mode, mt] of [['copy', 'copy', false], ['re-encode', 'enc', false], ['re-encode multi-thread', 'enc', true]]) {
    test(`cut: ${name}`, async ({ page }, testInfo) => {
        await page.setInputFiles('#f-in', SAMPLE);
        await page.evaluate(([segs, mode, mt]) => {
            secs = segs; draft = { s: 0, e: 0, n: '' }; render();
            $('s-mode').value = mode; $('s-mt').checked = mt;
        }, [SEGS, mode, mt]);

        const { files, log } = await cut(page, testInfo.outputDir);
        expect(log).toContain('Done in');
        expect(log).not.toMatch(/Error|one thread/i);
        if(mt) expect(await page.evaluate(() => ffmpeg.mt)).toBe(true);

        expect(Object.keys(files).sort()).toEqual(Object.keys(EXPECTED));
        for(const [k, d] of Object.entries(EXPECTED)) expect(Math.abs(duration(files[k]) - d), k).toBeLessThan(mode === 'copy' ? 0.5 : 0.3);
    });
}
