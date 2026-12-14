// The tool walkthrough videos: the caption file format, and that each video shown on a tool page has its
// recording script, MP4, poster and caption file.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { TOOL_VIDEOS } from '../src/data/tool-videos.ts';
import { buildVtt, vttTime } from '../scripts/record-tool-videos/recording.mjs';
import { TARGET_SECONDS, VIDEOS } from '../scripts/record-tool-videos/record-tool-videos.mjs';

const videoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/videos');

/** The MP4's length in seconds, read from its movie header box (mvhd), so no ffprobe is needed. */
function mp4Seconds(file) {
  const bytes = readFileSync(file);
  const at = bytes.indexOf('mvhd');
  assert.ok(at > 0, `${path.basename(file)} has no movie header`);
  const version = bytes[at + 4];
  if (version === 1) return Number(bytes.readBigUInt64BE(at + 28)) / bytes.readUInt32BE(at + 24);
  return bytes.readUInt32BE(at + 20) / bytes.readUInt32BE(at + 16);
}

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
    assert.ok(video.seconds > 0 && video.seconds <= TARGET_SECONDS, `${name} runs ${video.seconds} seconds`);
    // The page tells people how long the video runs, so the stated seconds must match the recording.
    const actual = mp4Seconds(path.join(videoDir, `${name}.mp4`));
    assert.ok(actual <= TARGET_SECONDS, `${name} runs ${actual.toFixed(1)} seconds; target is ${TARGET_SECONDS}`);
    assert.ok(Math.abs(video.seconds - actual) <= 1, `${name} says ${video.seconds} seconds; the MP4 runs ${actual.toFixed(1)}`);
    assert.doesNotMatch(video.shows, /Maryland/u);
  }
});
