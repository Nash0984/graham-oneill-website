// The tool walkthrough videos: the caption file format, and that each video shown on a tool page has its
// recording script, MP4, poster and caption file.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PARTNER_CHANGE_REPORTING_VIDEOS } from '../src/data/partner-change-reporting-videos.ts';
import { PROGRAM_CASE_VIDEOS } from '../src/data/program-case-videos.ts';
import { RULES_CATALOG_VIDEO, TOOL_VIDEOS } from '../src/data/tool-videos.ts';
import { buildVtt, vttTime } from '../scripts/record-tool-videos/recording.mjs';
import { TARGET_SECONDS, VIDEOS } from '../scripts/record-tool-videos/record-tool-videos.mjs';

const videoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/videos');
const partnerChangeReportingVideoDir = path.join(videoDir, 'partner-change-reporting');
const programCaseVideoDir = path.join(videoDir, 'program-cases');

test('every Partner Change Reporting walkthrough has its MP4, poster, captions and transcript', () => {
  const ids = PARTNER_CHANGE_REPORTING_VIDEOS.map(({ id }) => id);
  assert.deepEqual(ids, ['01-apply-once-for-six-programs-2027-01-01']);
  assert.equal(new Set(ids).size, ids.length, 'walkthrough ids are unique');

  for (const { id } of PARTNER_CHANGE_REPORTING_VIDEOS) {
    const mp4 = readFileSync(path.join(partnerChangeReportingVideoDir, `${id}.mp4`));
    const poster = readFileSync(path.join(partnerChangeReportingVideoDir, `${id}.jpg`));
    const captions = readFileSync(path.join(partnerChangeReportingVideoDir, `${id}.vtt`), 'utf8');
    const transcript = readFileSync(path.join(partnerChangeReportingVideoDir, `${id}.txt`), 'utf8');

    assert.equal(mp4.toString('ascii', 4, 8), 'ftyp', `${id}.mp4 has an ISO BMFF file-type header`);
    assert.deepEqual([...poster.subarray(0, 3)], [0xff, 0xd8, 0xff], `${id}.jpg has a JPEG start marker`);
    assert.deepEqual([...poster.subarray(-2)], [0xff, 0xd9], `${id}.jpg has a JPEG end marker`);
    assert.match(captions, /^WEBVTT(?:\r?\n\r?\n)/u, `${id}.vtt starts with a WebVTT header`);
    assert.ok(transcript.trim().length > 0, `${id}.txt has transcript content`);
  }
});

test('every Benefits Program Case System walkthrough has its MP4, poster, captions and transcript', () => {
  const ids = PROGRAM_CASE_VIDEOS.map(({ id }) => id);
  assert.deepEqual(ids, ['01-open-a-case', '02-resident-files-income', '03-review-and-decide', '04-resident-sees-outcome']);
  assert.equal(new Set(ids).size, ids.length, 'walkthrough ids are unique');

  for (const id of ids) {
    const mp4 = readFileSync(path.join(programCaseVideoDir, `${id}.mp4`));
    const poster = readFileSync(path.join(programCaseVideoDir, `${id}.jpg`));
    const captions = readFileSync(path.join(programCaseVideoDir, `${id}.vtt`), 'utf8');
    const transcript = readFileSync(path.join(programCaseVideoDir, `${id}.txt`), 'utf8');

    assert.equal(mp4.toString('ascii', 4, 8), 'ftyp', `${id}.mp4 has an ISO BMFF file-type header`);
    assert.deepEqual([...poster.subarray(0, 3)], [0xff, 0xd8, 0xff], `${id}.jpg has a JPEG start marker`);
    assert.match(captions, /^WEBVTT(?:\r?\n\r?\n)/u, `${id}.vtt starts with a WebVTT header`);
    assert.ok(transcript.trim().length > 0, `${id}.txt has transcript content`);
    // The practice case is a Pennsylvania one. No caption or card may name another state's agency.
    assert.doesNotMatch(`${captions}\n${transcript}`, /Maryland/u, `${id} does not name Maryland`);
  }
});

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
  for (const [name, video] of [...Object.entries(TOOL_VIDEOS), [RULES_CATALOG_VIDEO.file, RULES_CATALOG_VIDEO]]) {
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
