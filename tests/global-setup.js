import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { SAMPLE, CACHE } from './helpers.js';

// Generates a 12 s 640x360 H.264/AAC sample with a keyframe every 0.5 s (needs ffmpeg on PATH).
export default function globalSetup() {
    if(existsSync(SAMPLE)) return;
    mkdirSync(CACHE, { recursive: true });
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y',
        '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30', '-f', 'lavfi', '-i', 'sine=frequency=440',
        '-t', '12', '-c:v', 'libx264', '-g', '15', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', SAMPLE]);
}
