import { defineConfig, devices } from '@playwright/test';

const port = 8765;

export default defineConfig({
    testDir: '.',
    globalSetup: './global-setup.js',
    timeout: 300_000, // single-thread re-encoding in wasm is slow
    workers: 2,
    reporter: 'list',
    use: { baseURL: `http://localhost:${port}/`, acceptDownloads: true },
    projects: [
        { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
        // Playwright turns off Firefox's strict file:// origin policy, which would let file:// pages load lib/.
        { name: 'firefox', use: { ...devices['Desktop Firefox'],
            launchOptions: { firefoxUserPrefs: { 'security.fileuri.strict_origin_policy': true } } } },
    ],
    // Serves the repo root, the way the README describes.
    webServer: {
        command: `python3 -m http.server ${port} --directory ..`,
        url: `http://localhost:${port}/index.html`,
        reuseExistingServer: !process.env.CI,
        stderr: 'ignore', // http.server logs every request
    },
});
