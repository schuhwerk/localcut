import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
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

test('file:// page shows how to serve the folder', async ({ page }) => {
    await page.goto(pathToFileURL(new URL('../index.html', import.meta.url).pathname).href);
    await expect(page.getByRole('alert')).toContainText('python3 -m http.server');
});

// Drives the editor by accessible names and keys, the way a screen reader or browser agent would.
test('editor: segments, preview, mode, clear', async ({ page }) => {
    await page.setInputFiles('#f-in', SAMPLE);
    await page.getByRole('textbox', { name: 'New segment In' }).fill('1');
    await page.getByRole('textbox', { name: 'New segment Out' }).fill('0:04.5');
    await page.getByRole('textbox', { name: 'New segment Out' }).press('Enter');
    await expect(page.getByRole('textbox', { name: 'Segment 1 Out' })).toHaveValue('0:04.5');

    await page.evaluate(() => { document.activeElement.blur(); vid.currentTime = 6; });
    await expect.poll(() => page.evaluate(() => vid.currentTime)).toBe(6);
    await page.keyboard.press('i');
    await page.keyboard.press('Shift+ArrowRight');
    await expect.poll(() => page.evaluate(() => vid.currentTime)).toBe(11);
    await page.keyboard.press('o');
    await page.getByRole('textbox', { name: 'New segment name' }).fill('1');
    await expect(page.locator('#out')).toHaveText('→ 1 file: 1 (0:08.5, 2 segments)');
    await expect(page.getByRole('button', { name: '✂ Cut 1 file' })).toBeVisible();

    await page.getByRole('button', { name: 'Re-encode' }).click();
    expect(await page.evaluate(() => [$('s-mode').value, $('s-mt').matches(':disabled')])).toEqual(['enc', false]);
    await page.getByRole('button', { name: 'Copy', exact: true }).click();
    expect(await page.evaluate(() => [$('s-mode').value, $('s-mt').matches(':disabled')])).toEqual(['copy', true]);

    await page.getByRole('button', { name: 'Clear' }).click();
    await page.getByRole('button', { name: 'Delete 1 segment?' }).click();
    await expect(page.locator('#lst .row')).toHaveCount(1);
    await expect(page.locator('#b-clear')).toHaveText('Clear');
    expect(await page.evaluate(() => [parseT('1:05.3'), parseT('65,3'), parseT('1:02:03'), fmt(59.97)])).toEqual([65.3, 65.3, 3723, '1:00.0']);
});

// The timeline is the only scrubber (no native controls); play and mute are header buttons.
test('player: play, mute, drag the timeline', async ({ page }) => {
    await page.setInputFiles('#f-in', SAMPLE);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    await page.getByRole('button', { name: 'Mute' }).click();
    await expect(page.getByRole('button', { name: 'Mute' })).toHaveAttribute('aria-pressed', 'true');

    const box = await page.getByRole('slider', { name: 'Playhead' }).boundingBox();
    await page.mouse.move(box.x + box.width / 4, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 1, box.y + box.height / 2, { steps: 4 });
    await expect.poll(() => page.evaluate(() => vid.currentTime)).toBeCloseTo(12, 0);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
    await page.mouse.up();
    await expect.poll(() => page.evaluate(() => vid.currentTime)).toBeCloseTo(6, 0);
    await expect(page.getByRole('slider', { name: 'Playhead' })).toHaveAttribute('aria-valuetext', /^0:0[56]\./);

    await page.getByRole('slider', { name: 'Volume' }).fill('0.5');
    expect(await page.evaluate(() => [vid.volume, vid.muted, localStorage.getItem('lc_vol')])).toEqual([0.5, false, '0.5']);
    await page.reload();
    await expect.poll(() => page.evaluate(() => vid.volume)).toBe(0.5);
});

// Pressing near an In/Out edge on the timeline drags it (the video follows); elsewhere it seeks.
test('timeline: drag In/Out edges', async ({ page }) => {
    await page.setInputFiles('#f-in', SAMPLE);
    await page.evaluate(() => { secs = [{ s: 2, e: 4, n: 'a' }]; draft = { s: 0, e: 0, n: '2' }; render(); });
    const box = await page.getByRole('slider', { name: 'Playhead' }).boundingBox();
    const dur = await page.evaluate(() => vid.duration), y = box.y + box.height / 2;
    const x = t => box.x + Math.min(t / dur * box.width, box.width - 1);
    const drag = async (from, to) => {
        await page.mouse.move(x(from), y); await page.mouse.down();
        await page.mouse.move(x(to), y, { steps: 4 }); await page.mouse.up();
    };
    const state = () => page.evaluate(() => [secs[0].s, secs[0].e, draft.s, vid.currentTime]);

    await drag(4, 6); // Out of segment 1
    expect((await state()).map(Math.round)).toEqual([2, 6, 0, 6]);
    await expect(page.getByRole('textbox', { name: 'Segment 1 Out' })).toHaveValue(/^0:0[56]\./);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem(`lc_${file.name}_${file.size}`)).secs[0].e)).toBeCloseTo(6, 0);

    await drag(2, 9); // In stops 0.1 s before Out
    const [s, e] = await state();
    expect(e - s).toBeCloseTo(0.1, 5);

    await drag(0, 9); // draft In (no Out yet)
    expect(Math.round((await state())[2])).toBe(9);

    const before = await state();
    await page.mouse.click(x(dur / 2 + 1.5), y); // away from edges: seeks only
    const after = await state();
    expect(after.slice(0, 3)).toEqual(before.slice(0, 3));
    expect(after[3]).toBeCloseTo(dur / 2 + 1.5, 0);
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
