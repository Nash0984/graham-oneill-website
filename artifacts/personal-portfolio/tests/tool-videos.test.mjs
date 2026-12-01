// The tool walkthrough videos: the caption file format, and that each video shown on a tool page has its
// recording script, MP4, poster and caption file.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { TOOL_VIDEOS } from '../src/data/tool-videos.ts';
import { buildVtt, vttTime } from '../scripts/record-tool-videos/recording.mjs';
import { VIDEOS } from '../scripts/record-tool-videos/record-tool-videos.mjs';

const videoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/videos');

test('vttTime writes hours, minutes, seconds and milliseconds', () => {
  assert.equal(vttTime(0), '00:00:00.000');
  assert.equal(vttTime(65.25), '00:01:05.250');
  assert.equal(vttTime(3725.5), '01:02:05.500');
  assert.equal(vttTime(-1), '00:00:00.000');
});

test('buildVtt shows each caption until the next one starts', () => {
  const vtt = buildVtt([{ at: 0.5, text: 'First' }, { at: 3, text: 'Second' }], 7);
  assert.equal(vtt, 'WEBVTT\n\n1\n00:00:00.500 --> 00:00:03.000\nFirst\n\n2\n00:00:03.000 --> 00:00:07.000\nSecond\n');
});

test('every tool video on the site has a recording script and its files', () => {
  assert.deepEqual(VIDEOS.map((video) => video.name).sort(), Object.keys(TOOL_VIDEOS).sort());
  for (const [name, video] of Object.entries(TOOL_VIDEOS)) {
    assert.equal(video.file, name);
    for (const file of [`${name}.mp4`, `${name}-poster.jpg`, `${name}.vtt`]) {
      assert.ok(existsSync(path.join(videoDir, file)), `${file} is missing from public/videos`);
    }
    assert.ok(video.seconds > 0 && video.seconds < 180, `${name} runs ${video.seconds} seconds`);
    assert.doesNotMatch(video.shows, /Maryland/u);
  }
});
