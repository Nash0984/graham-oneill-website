// Turns the recorder's log into the film: when the title card, the footage and the end card run, where the camera
// looks for each step, which caption shows when and where the pointer travels. Everything here is plain arithmetic
// on the log, so the checks on it (a caption's subject in view, reading time, no long still) run without a browser.
import { cardSeconds, cardText, CAPTION_ZONE, readingSeconds } from './recorder.mjs';
import { buildText, buildVtt } from './recording.mjs';

export const FRAME = { width: 1920, height: 1080, fps: 30 };

/** Seconds the footage and a card overlap in a dissolve. */
export const DISSOLVE = 0.6;

/** Largest magnification the camera uses, so text stays crisp and the page stays recognisable. */
export const MAX_ZOOM = 1.5;

/**
 * Where the camera rests between steps and during a scroll: a little closer than the whole page and toward the column the
 * tool pages keep on the left, so the frame is mostly page and not margin.
 */
export const REST = { zoom: 1.15, focus: [0.46, 0.5] };

/** How much of the frame a step's subject may fill when the camera moves in on it. */
const FILL = { width: 0.7, height: 0.55 };

/** The slowest a still may be: the camera keeps drifting in whenever a step holds longer than this many seconds. */
export const DRIFT_AFTER = 0.8;

/** How far, as a share of the zoom, the camera drifts during a hold. */
const DRIFT = 0.06;

/** Longest a frame may stay unchanged outside the cards, in seconds. */
export const MAX_STILL = 2;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/** The camera's placement for a zoom and a focus point (fractions of the frame): the layer's offset in pixels. */
export function placement(zoom, focus) {
  const { width, height } = FRAME;
  return {
    tx: clamp(width / 2 - focus[0] * width * zoom, width - width * zoom, 0),
    ty: clamp(height / 2 - focus[1] * height * zoom, height - height * zoom, 0),
  };
}

/** Where a box of the page lands in the finished frame under a camera pose. */
export function outputBox(box, zoom, focus) {
  const { tx, ty } = placement(zoom, focus);
  return { x: box.x * zoom + tx, y: box.y * zoom + ty, w: box.w * zoom, h: box.h * zoom };
}

/** The part of a box that is on the page's screen, and the smallest box around several. */
function visibleUnion(boxes) {
  const clipped = boxes.map((box) => {
    const top = clamp(box.y, 0, FRAME.height);
    const bottom = clamp(box.y + box.h, 0, FRAME.height);
    const left = clamp(box.x, 0, FRAME.width);
    const right = clamp(box.x + box.w, 0, FRAME.width);
    return { x: left, y: top, w: right - left, h: bottom - top };
  }).filter((box) => box.w > 0 && box.h > 0);
  if (!clipped.length) return null;
  const left = Math.min(...clipped.map((box) => box.x));
  const top = Math.min(...clipped.map((box) => box.y));
  const right = Math.max(...clipped.map((box) => box.x + box.w));
  const bottom = Math.max(...clipped.map((box) => box.y + box.h));
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** Whether a box sits wholly in the part of the frame no caption covers, under a camera pose. */
export function clearOfCaption(box, zoom, focus) {
  const out = outputBox(box, zoom, focus);
  return out.y >= -1 && out.y + out.h <= FRAME.height - CAPTION_ZONE + 1 && out.x >= -1 && out.x + out.w <= FRAME.width + 1;
}

/** The camera pose that frames a box: as close as the fill allows, never past MAX_ZOOM, always clear of the caption bar. */
export function frameBox(boxes) {
  const box = visibleUnion(boxes);
  const rest = { zoom: 1, focus: [0.5, 0.5] };
  if (!box) return rest;
  const wanted = Math.min(FILL.width * FRAME.width / box.w, FILL.height * (FRAME.height - CAPTION_ZONE) / box.h);
  const focus = [clamp((box.x + box.w / 2) / FRAME.width, 0, 1), clamp((box.y + box.h / 2) / FRAME.height, 0, 1)];
  for (let zoom = clamp(wanted, 1, MAX_ZOOM); zoom > 1.0001; zoom -= 0.05) {
    if (clearOfCaption(box, zoom, focus)) return { zoom: Number(zoom.toFixed(3)), focus, box };
  }
  return { ...rest, box };
}

/**
 * The camera moves for the footage, in seconds on the footage's clock. Each step's subject sets a target (focus events
 * from say and from the pointer reaching a control); a long scroll sends the camera back to the whole page; a hold
 * longer than DRIFT_AFTER seconds gets a slow push in, so the picture is never a still.
 */
/** The boxes of the caption on screen at time `t`, as of its last update, or none when no caption is up. */
export function captionBoxesAt(events, t) {
  let boxes = [];
  for (const event of events) {
    if ((event.t ?? event.t0) > t) break;
    if (event.k === 'caption' || event.k === 'caption-update') boxes = event.boxes;
    else if (event.k === 'caption-off') boxes = [];
  }
  return boxes;
}

export function planCamera(events, footageSeconds) {
  const moves = [];
  const settle = 0.6;
  const near = (a, b) => Math.abs(a.zoom - b.zoom) < 0.08 && Math.hypot((a.focus[0] - b.focus[0]) * FRAME.width, (a.focus[1] - b.focus[1]) * FRAME.height) < 90;
  for (const event of [...events].sort((a, b) => (a.t ?? a.t0) - (b.t ?? b.t0))) {
    if (event.k === 'focus') {
      // The camera never leaves a subject of the caption on screen: a step inside the caption keeps its subjects in frame too.
      const target = frameBox([...event.boxes, ...captionBoxesAt(events, event.t)]);
      const last = moves.findLast((move) => !move.drift);
      if (last && near(last, target) && event.t - last.from < 6) continue;
      // A newer subject within a second of the last move replaces it: the camera goes straight to where the story is.
      if (last && event.t - last.from < 0.9 && moves.at(-1) === last) moves.pop();
      moves.push({ from: event.t, seconds: settle, zoom: target.zoom, focus: target.focus, box: target.box });
    } else if (event.k === 'scroll' && Math.abs(event.dy) > 240) {
      const last = moves.at(-1);
      if (last && last.zoom === REST.zoom && !last.drift) continue;
      moves.push({ from: event.t0, seconds: Math.max(0.5, event.t1 - event.t0), zoom: REST.zoom, focus: REST.focus, scroll: true });
    }
  }
  // Slow zoom in place of still holds.
  const planned = [];
  moves.forEach((move, index) => {
    planned.push(move);
    const next = moves[index + 1]?.from ?? footageSeconds;
    const start = move.from + move.seconds + 0.1;
    const hold = next - start;
    if (hold <= DRIFT_AFTER) return;
    const open = move.box ? clearOfCaptionAt(move.box, move.zoom * (1 + DRIFT), move.focus) : true;
    const zoom = move.zoom * (1 + DRIFT);
    // A subject too low on the page to move closer drifts the other way: a slow push out toward the whole page.
    if (zoom > MAX_ZOOM * (1 + DRIFT) + 0.001 || !open) {
      const back = Math.max(1, move.zoom * (1 - DRIFT));
      if (back < move.zoom - 0.01) planned.push({ from: start, seconds: hold, zoom: Number(back.toFixed(4)), focus: move.focus, drift: true });
      return;
    }
    planned.push({ from: start, seconds: hold, zoom: Number(zoom.toFixed(4)), focus: move.focus, drift: true, box: move.box });
  });
  // Before the first move the camera rests on the whole page; it drifts in until the first subject.
  const first = planned[0]?.from ?? footageSeconds;
  if (first > DRIFT_AFTER) planned.unshift({ from: 0.1, seconds: first - 0.1, zoom: Number((REST.zoom * 1.04).toFixed(4)), focus: REST.focus, drift: true });
  return planned.sort((a, b) => a.from - b.from);
}

function clearOfCaptionAt(box, zoom, focus) {
  return clearOfCaption(box, zoom, focus);
}

/** The camera moves in the shape the Better Design recording shot takes: frames, not seconds, and a per-move easing. */
export function toShotCamera(moves, fps = FRAME.fps) {
  return moves.map((move) => ({
    from: Math.round(move.from * fps),
    frames: Math.max(1, Math.round(move.seconds * fps)),
    scale: move.zoom,
    focus: move.focus,
    ease: move.drift ? 'linear' : 'inOut',
  }));
}

/**
 * Fails when a caption's subject would not be wholly in view at the moment it shows, with the camera where the plan puts
 * it: the narration must never describe anything off screen or under the caption bar.
 */
export function checkSubjectsInView(events, moves) {
  const problems = [];
  const poseAt = (t) => {
    let pose = { zoom: 1, focus: [0.5, 0.5] };
    for (const move of moves) {
      if (move.from > t) break;
      const k = clamp((t - move.from) / move.seconds, 0, 1);
      const eased = move.drift ? k : (k < 0.5 ? 8 * k ** 4 : 1 - (-2 * k + 2) ** 4 / 2);
      pose = {
        zoom: pose.zoom + (move.zoom - pose.zoom) * eased,
        focus: [pose.focus[0] + (move.focus[0] - pose.focus[0]) * eased, pose.focus[1] + (move.focus[1] - pose.focus[1]) * eased],
      };
    }
    return pose;
  };
  for (const event of events) {
    if (event.k !== 'caption' && event.k !== 'caption-update') continue;
    // A moment after the caption shows, once the camera has settled on its subject.
    const pose = poseAt(event.t + 0.9);
    for (const box of event.boxes) {
      const seen = visibleUnion([box]);
      if (!seen) { problems.push(`"${event.text}" at ${event.t.toFixed(1)} s: a subject is off screen`); continue; }
      // A tall subject is seen when its first 160 pixels are; a short one wholly.
      const part = { ...seen, h: Math.min(seen.h, 160) };
      if (!clearOfCaption(part, pose.zoom, pose.focus)) problems.push(`"${event.text}" at ${event.t.toFixed(1)} s: a subject is under the caption bar or off the frame`);
    }
  }
  return problems;
}

/** Fails when a caption stayed up for less than its reading time. */
export function checkReadingTime(events, footageSeconds) {
  const problems = [];
  events.forEach((event, index) => {
    if (event.k !== 'caption') return;
    const end = events.slice(index + 1).find((next) => next.k === 'caption' || next.k === 'caption-off')?.t ?? footageSeconds;
    const shown = end - event.t;
    if (shown + 0.15 < readingSeconds(event.text)) problems.push(`"${event.text}" shows ${shown.toFixed(2)} s; reading time is ${readingSeconds(event.text).toFixed(2)} s`);
  });
  return problems;
}

/** The caption cues in footage seconds: [{ from, to, text, boxes }]. */
export function captionCues(events, footageSeconds) {
  const cues = [];
  events.forEach((event, index) => {
    if (event.k !== 'caption') return;
    const end = events.slice(index + 1).find((next) => next.k === 'caption' || next.k === 'caption-off')?.t ?? footageSeconds;
    cues.push({ from: event.t, to: end, text: event.text });
  });
  return cues;
}

/** The pointer's path in footage seconds: where it is between each logged move and when a press starts and ends. */
export function pointerTrack(events) {
  return events.filter((event) => event.k === 'pointer' || event.k === 'press' || event.k === 'release')
    .map((event) => (event.k === 'pointer'
      ? { k: 'move', t0: event.t0, t1: event.t1, from: event.from, to: event.to }
      : { k: event.k, t: event.t }));
}

/**
 * The film's timeline. The title card runs first, the footage dissolves in over the last DISSOLVE seconds of the card,
 * and the end card dissolves in over the last DISSOLVE seconds of the footage.
 */
export function filmTimeline(titleStory, endStory, footageSeconds) {
  const titleSeconds = titleStory ? cardSeconds(titleStory) : 0;
  const endSeconds = endStory ? cardSeconds(endStory) : 0;
  const footageFrom = Math.max(0, titleSeconds - (titleStory ? DISSOLVE : 0));
  const endFrom = footageFrom + footageSeconds - (endStory ? DISSOLVE : 0);
  const total = endFrom + endSeconds;
  return { titleSeconds, footageFrom, footageSeconds, endFrom, endSeconds, total: endStory ? total : footageFrom + footageSeconds };
}

/** Everything the film renders and the files built from the log, from one recording. */
export function planFilm(recording) {
  const { events, captions, titleStory, endStory, footageSeconds, posterAt } = recording;
  const timeline = filmTimeline(titleStory, endStory, footageSeconds);
  const moves = planCamera(events, footageSeconds);
  const problems = [...checkReadingTime(events, footageSeconds), ...checkSubjectsInView(events, moves)];
  const first = events.find((event) => event.k === 'caption');
  if (first && first.t < DISSOLVE) problems.push(`"${first.text}" shows before the title card has dissolved away`);
  // The caption file: the title card's words, the step captions on the film's clock and the end card's words.
  const offset = timeline.footageFrom;
  const entries = [];
  if (titleStory) entries.push({ at: 0, text: cardText(titleStory) }, { at: timeline.titleSeconds, text: '' });
  for (const caption of captions) entries.push({ at: caption.at + offset, text: caption.text });
  if (endStory) entries.push({ at: timeline.endFrom, text: cardText(endStory) });
  return {
    problems,
    timeline,
    entries,
    vtt: buildVtt(entries, timeline.total),
    text: buildText(entries),
    posterAt: (posterAt ?? footageSeconds - 1) + offset,
    props: {
      fps: FRAME.fps,
      width: FRAME.width,
      height: FRAME.height,
      durationInFrames: Math.round(timeline.total * FRAME.fps),
      titleCard: titleStory ? { story: titleStory, from: 0, frames: Math.round(timeline.titleSeconds * FRAME.fps) } : null,
      endCard: endStory ? { story: endStory, from: Math.round(timeline.endFrom * FRAME.fps), frames: Math.round(timeline.endSeconds * FRAME.fps) } : null,
      footage: { from: Math.round(timeline.footageFrom * FRAME.fps), frames: Math.round(footageSeconds * FRAME.fps) },
      dissolveFrames: Math.round(DISSOLVE * FRAME.fps),
      camera: toShotCamera(moves),
      captions: captionCues(events, footageSeconds),
      captionZone: CAPTION_ZONE,
      pointer: pointerTrack(events),
    },
    cards: [
      ...(titleStory ? [[0, timeline.titleSeconds]] : []),
      ...(endStory ? [[timeline.endFrom, timeline.total]] : []),
    ],
  };
}

/** Parses ffmpeg freezedetect output into [{ from, to }] spans in seconds. */
export function parseFreezes(log) {
  const spans = [];
  let from = null;
  for (const line of log.split('\n')) {
    const start = line.match(/freeze_start: ([\d.]+)/u);
    const end = line.match(/freeze_end: ([\d.]+)/u);
    if (start) from = Number(start[1]);
    if (end && from !== null) { spans.push({ from, to: Number(end[1]) }); from = null; }
  }
  return spans;
}

/** The frozen spans longer than `limit` seconds that are not inside a card, each cut down to the part outside the cards. */
export function stillsOutsideCards(spans, cards, limit = MAX_STILL) {
  const out = [];
  for (const span of spans) {
    let pieces = [{ from: span.from, to: span.to }];
    for (const [start, end] of cards) {
      pieces = pieces.flatMap((piece) => {
        if (piece.to <= start || piece.from >= end) return [piece];
        return [
          ...(piece.from < start ? [{ from: piece.from, to: start }] : []),
          ...(piece.to > end ? [{ from: end, to: piece.to }] : []),
        ];
      });
    }
    out.push(...pieces.filter((piece) => piece.to - piece.from > limit));
  }
  return out;
}
