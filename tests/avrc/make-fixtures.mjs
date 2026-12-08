import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Regenerates the AVRC media fixtures. Committed fixtures mean the behavioural
// suites run without ffmpeg, but this script keeps them reproducible.
const dir = path.join(process.cwd(), 'tests', 'avrc', 'fixtures');
const hls = path.join(dir, 'hls');
fs.mkdirSync(hls, { recursive: true });

const has = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }).status === 0;
if (!has) { console.error('ffmpeg is required to regenerate fixtures'); process.exit(1); }

const hlsArgs = ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=480x270:rate=15',
  '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100', '-t', '12',
  '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-g', '15',
  '-c:a', 'aac', '-b:a', '64k', '-f', 'hls', '-hls_time', '2', '-hls_list_size', '0',
  '-hls_segment_filename', path.join(hls, 'seg%d.ts'), path.join(hls, 'index.m3u8')];
console.log('hls', spawnSync('ffmpeg', hlsArgs, { encoding: 'utf8' }).status === 0 ? 'ok' : 'failed');

const mp4Args = ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=480x270:rate=15',
  '-f', 'lavfi', '-i', 'sine=frequency=600:sample_rate=44100', '-t', '6',
  '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '64k',
  path.join(dir, 'trailer.mp4')];
console.log('mp4', spawnSync('ffmpeg', mp4Args, { encoding: 'utf8' }).status === 0 ? 'ok' : 'failed');
