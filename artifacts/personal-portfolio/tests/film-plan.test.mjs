// The film-style tool videos: how the recorder's log becomes a camera, captions and files, and the checks that fail a
// video with a still over 2 seconds, a caption read too fast or a subject the camera leaves off screen.
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildConcat } from '../scripts/record-tool-videos/capture.mjs';
import {
  checkReadingTime, checkSubjectsInView, clearOfCaption, DISSOLVE, filmTimeline, frameBox, MAX_ZOOM, parseFreezes, planCamera, planFilm, REST,
  stillsOutsideCards, toShotCamera,
} from '../scripts/record-tool-videos/plan-film.mjs';
import { isPlainVideo } from '../scripts/record-tool-videos/check-film.mjs';
import { CAPTION_ZONE, readingSeconds } from '../scripts/record-tool-videos/recorder.mjs';
import { video as screening } from '../scripts/record-tool-videos/tax-credits-and-benefits-screening.mjs';

const box = (x, y, w, h) => ({ x, y, w, h });

test('the footage keeps the time the browser presented each frame, held from the start to the end of the recording', () => {
  const frames = [{ file: '/a.jpg', at: 1000 }, { file: '/b.jpg', at: 1500 }, { file: '/c.jpg', at: 4000 }];
  const list = buildConcat(frames, 1200, 5000);
  // The frame on screen at 1200 ms is the one presented at 1000 ms; it runs 0.3 s to the next frame.
  assert.deepEqual(list.split('\n').filter((line) => line.startsWith('duration')), ['duration 0.3000', 'duration 2.5000', 'duration 1.0000']);
  assert.match(list, /^ffconcat version 1\.0/u);
  assert.match(list.trimEnd().split('\n').at(-1), /c\.jpg/u, 'the last frame is listed again so ffmpeg keeps its duration');
});

test('a step small on the page gets a closer camera that never reaches the caption bar', () => {
  const field = box(600, 400, 300, 60);
  const pose = frameBox([field]);
  assert.ok(pose.zoom > 1.2 && pose.zoom <= MAX_ZOOM, `zoom ${pose.zoom}`);
  assert.ok(clearOfCaption(field, pose.zoom, pose.focus));
});

test('a subject low on the page makes the camera back off instead of putting it under the caption bar', () => {
  const low = box(500, 1080 - CAPTION_ZONE - 90, 500, 80);
  const pose = frameBox([low]);
  assert.ok(clearOfCaption(low, pose.zoom, pose.focus), `zoom ${pose.zoom} hides the subject`);
});

test('a subject as tall as the page leaves the camera on the whole page', () => {
  const pose = frameBox([box(300, 100, 1000, 800)]);
  assert.equal(pose.zoom, 1);
  assert.deepEqual(pose.focus, [0.5, 0.5]);
});

test('the camera follows each step, goes back to the whole page for a long scroll and drifts in during a hold', () => {
  const events = [
    { k: 'focus', t: 1, boxes: [box(600, 300, 400, 60)] },
    { k: 'scroll', t0: 9, t1: 10, dy: 700 },
    { k: 'focus', t: 10.5, boxes: [box(700, 500, 300, 60)] },
  ];
  const moves = planCamera(events, 20);
  const steps = moves.filter((move) => !move.drift);
  assert.deepEqual(steps.map((move) => move.from), [1, 9, 10.5]);
  assert.equal(steps[1].zoom, REST.zoom, 'a long scroll sends the camera back to rest');
  const drifts = moves.filter((move) => move.drift);
  assert.ok(drifts.length >= 2, 'the long holds get a slow push in');
  for (const drift of drifts) {
    const previous = steps.findLast((move) => move.from < drift.from);
    if (previous && drift.zoom !== previous.zoom) assert.ok(drift.zoom > previous.zoom && drift.zoom <= previous.zoom * 1.07);
  }
});

test('a newer subject within a second replaces the last camera move', () => {
  const moves = planCamera([
    { k: 'focus', t: 5, boxes: [box(200, 300, 300, 60)] },
    { k: 'focus', t: 5.4, boxes: [box(1300, 300, 300, 60)] },
  ], 8).filter((move) => !move.drift);
  assert.equal(moves.length, 1);
  assert.equal(moves[0].from, 5.4);
});

test('toShotCamera counts frames and keeps a slow push at one speed', () => {
  const [step, drift] = toShotCamera([{ from: 2, seconds: 0.6, zoom: 1.4, focus: [0.4, 0.5] }, { from: 2.7, seconds: 3, zoom: 1.48, focus: [0.4, 0.5], drift: true }], 30);
  assert.deepEqual([step.from, step.frames, step.ease], [60, 18, 'inOut']);
  assert.deepEqual([drift.from, drift.frames, drift.ease], [81, 90, 'linear']);
});

test('a caption shown for less than its reading time fails', () => {
  assert.equal(readingSeconds('Short'), 2);
  assert.equal(readingSeconds('one two three four five six seven eight nine'), 3.5);
  const fast = [{ k: 'caption', t: 1, text: 'one two three four five six seven eight nine' }, { k: 'caption-off', t: 3 }];
  assert.equal(checkReadingTime(fast, 10).length, 1);
  const slow = [{ k: 'caption', t: 1, text: 'one two three four five six seven eight nine' }, { k: 'caption-off', t: 4.6 }];
  assert.deepEqual(checkReadingTime(slow, 10), []);
});

test('a caption whose subject is off screen or under the caption bar fails', () => {
  const onScreen = [{ k: 'caption', t: 1, text: 'On screen', boxes: [box(600, 300, 400, 60)] }];
  assert.deepEqual(checkSubjectsInView(onScreen, planCamera(onScreen.map((event) => ({ ...event, k: 'focus' })), 10)), []);
  const under = [{ k: 'caption', t: 1, text: 'Under the bar', boxes: [box(600, 1080 - 60, 400, 50)] }];
  assert.equal(checkSubjectsInView(under, []).length, 1);
  const gone = [{ k: 'caption', t: 1, text: 'Gone', boxes: [box(600, 1200, 400, 50)] }];
  assert.equal(checkSubjectsInView(gone, []).length, 1);
});

test('freezedetect output becomes spans, and only a still over 2 seconds outside the cards fails', () => {
  const log = [
    '[freezedetect @ 0x1] lavfi.freezedetect.freeze_start: 0',
    '[freezedetect @ 0x1] lavfi.freezedetect.freeze_duration: 6.5',
    '[freezedetect @ 0x1] lavfi.freezedetect.freeze_end: 6.5',
    '[freezedetect @ 0x1] lavfi.freezedetect.freeze_start: 30',
    '[freezedetect @ 0x1] lavfi.freezedetect.freeze_end: 33.2',
    '[freezedetect @ 0x1] lavfi.freezedetect.freeze_start: 60',
    '[freezedetect @ 0x1] lavfi.freezedetect.freeze_end: 61.5',
  ].join('\n');
  const spans = parseFreezes(log);
  assert.deepEqual(spans, [{ from: 0, to: 6.5 }, { from: 30, to: 33.2 }, { from: 60, to: 61.5 }]);
  // The first span sits inside the title card, the third is short; the second is a real still.
  assert.deepEqual(stillsOutsideCards(spans, [[0, 6.5], [100, 110]]), [{ from: 30, to: 33.2 }]);
  // A still that runs on past the end of a card counts from where the card ends.
  assert.deepEqual(stillsOutsideCards([{ from: 100, to: 113 }], [[100, 110]]), [{ from: 110, to: 113 }]);
  assert.deepEqual(stillsOutsideCards([{ from: 100, to: 111.5 }], [[100, 110]]), []);
});

test('the title card dissolves into the footage and the footage into the end card', () => {
  const title = { title: 'A title long enough to need the four second minimum hold on screen' };
  const end = { title: 'An end title', detail: 'Some detail' };
  const line = filmTimeline(title, end, 100);
  assert.equal(line.footageFrom, line.titleSeconds - DISSOLVE);
  assert.equal(line.endFrom, line.footageFrom + 100 - DISSOLVE);
  assert.equal(line.total, line.endFrom + line.endSeconds);
});

test('the caption file runs on the film clock: title card, step captions after it, end card last', () => {
  const recording = {
    events: [{ k: 'caption', t: 2, text: 'First step', boxes: [box(600, 300, 400, 60)] }, { k: 'caption-off', t: 5 }],
    captions: [{ at: 2, text: 'First step' }, { at: 5, text: '' }],
    titleStory: { title: 'The title', detail: 'The detail' },
    endStory: { title: 'The outcome', detail: 'The figures' },
    footageSeconds: 8,
    posterAt: 6,
  };
  const plan = planFilm(recording);
  assert.deepEqual(plan.problems, []);
  const cues = plan.vtt.split('\n\n').slice(1).map((cue) => cue.split('\n').slice(1));
  assert.equal(cues[0][1], 'The title. The detail');
  assert.equal(cues[1][1], 'First step');
  assert.equal(cues.at(-1)[1], 'The outcome. The figures');
  assert.ok(plan.vtt.includes(`--> 00:00:${String(Math.floor(plan.timeline.footageFrom + 5)).padStart(2, '0')}`));
  assert.equal(plan.text.trim().split('\n\n')[1], 'First step.');
  assert.equal(plan.props.durationInFrames, Math.round(plan.timeline.total * 30));
  assert.ok(plan.cards.length === 2 && plan.cards[0][0] === 0);
});

test('the screener video starts on the Tools page and its cards follow the writing rules', () => {
  assert.equal(screening.film, true);
  const source = screening.run.toString();
  assert.match(source, /r\.begin\('\/tools'/u, 'a real visitor starts on the Tools page, not an owner page');
  assert.doesNotMatch(source, /Maryland|walk a site visit/iu);
});

test('only limited-range BT.709 yuv420p counts as a plain video', () => {
  assert.equal(isPlainVideo({ pix_fmt: 'yuv420p', color_range: 'tv', color_space: 'bt709' }), true);
  // A full-range file (yuvj420p) drew blown-out light colours in Chromium.
  assert.equal(isPlainVideo({ pix_fmt: 'yuvj420p', color_range: 'pc', color_space: 'bt709' }), false);
  assert.equal(isPlainVideo({ pix_fmt: 'yuv420p', color_range: 'tv' }), false);
});
