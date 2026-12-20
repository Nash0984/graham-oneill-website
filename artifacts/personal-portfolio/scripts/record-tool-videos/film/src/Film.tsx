/**
 * One tool walkthrough: a title card, the screen footage with a camera that follows each step, captions and a
 * pointer drawn from the recorder's log, and an end card. The cards dissolve into the footage and back out; nothing
 * else cuts or wipes. The footage is the only thing recorded; everything else is drawn here from the log.
 * The captions run in a band under the footage, so a caption never sits over the page.
 */
import { useEffect, useState } from "react";
import { AbsoluteFill, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from "remotion";
import { RecordingShot, type CameraMove } from "@/components/bd-video/recording-shot";
import { VideoThemeProvider } from "@/lib/bd-video";
import { CAPTION_BAND, SANS, SERIF, SITE, filmTheme } from "./theme";

export type Story = { label?: string; title: string; detail?: string; where?: string };
type Point = { x: number; y: number };
export type PointerEvent =
  | { k: "move"; t0: number; t1: number; from: Point; to: Point }
  | { k: "press" | "release"; t: number };

export type FilmProps = {
  fps: number;
  width: number;
  height: number;
  durationInFrames: number;
  titleCard: { story: Story; from: number; frames: number } | null;
  endCard: { story: Story; from: number; frames: number } | null;
  footage: { from: number; frames: number };
  dissolveFrames: number;
  camera: CameraMove[];
  captions: { from: number; to: number; text: string }[];
  /** Height in pixels of the caption band at the foot of the frame; the footage fills the frame above it. */
  captionZone: number;
  pointer: PointerEvent[];
  footageSrc: string;
};

/** Loads the site's two typefaces before the first frame is drawn, so a render never falls back to a system face. */
function useSiteFonts() {
  const [handle] = useState(() => delayRender("site fonts"));
  useEffect(() => {
    const faces = [
      new FontFace("Source Sans 3", `url(${staticFile("fonts/source-sans-3-v20-latin.woff2")})`, { weight: "400 700" }),
      new FontFace("Source Serif 4", `url(${staticFile("fonts/source-serif-4-v15-latin.woff2")})`, { weight: "600" }),
    ];
    Promise.all(faces.map((face) => face.load()))
      .then((loaded) => { loaded.forEach((face) => document.fonts.add(face)); continueRender(handle); })
      .catch((error) => { throw error; });
  }, [handle]);
}

function Card({ story, fade }: { story: Story; fade: number }) {
  return (
    <AbsoluteFill style={{ background: SITE.bg, color: SITE.text, borderTop: `12px solid ${SITE.rust}`, justifyContent: "center", padding: "0 180px", opacity: fade }}>
      {story.label ? (
        <p style={{ margin: "0 0 27px", color: SITE.rust, font: `700 27px/1.2 ${SANS}`, letterSpacing: ".08em", textTransform: "uppercase" }}>{story.label}</p>
      ) : null}
      <p style={{ margin: 0, maxWidth: 1470, color: SITE.ink, font: `600 72px/1.15 ${SERIF}`, letterSpacing: "-.018em" }}>{story.title}</p>
      {story.detail ? <p style={{ margin: "39px 0 0", maxWidth: 1350, color: SITE.muted, font: `400 39px/1.4 ${SANS}` }}>{story.detail}</p> : null}
      {story.where ? (
        <p style={{ margin: "72px 0 0", paddingTop: 27, maxWidth: 1350, borderTop: `1px solid ${SITE.rule}`, color: SITE.link, font: `600 30px/1.3 ${SANS}` }}>{story.where}</p>
      ) : null}
    </AbsoluteFill>
  );
}

/** A step caption: white text in the band under the footage, fading in and out. The band itself is drawn by the film. */
function Caption({ text, frames, zone, height }: { text: string; frames: number; zone: number; height: number }) {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 6, Math.max(7, frames - 6), Math.max(8, frames)], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", left: 0, top: height - zone, width: "100%", height: zone, display: "flex", alignItems: "center", justifyContent: "center", opacity }}>
      <p style={{ margin: 0, maxWidth: 1560, color: "#fff", font: `600 40px/1.3 ${SANS}`, textAlign: "center" }}>{text}</p>
    </div>
  );
}

/** The pointer: it travels between the points the recorder logged and shrinks while a button is held. */
function Pointer({ track, seconds }: { track: PointerEvent[]; seconds: number }) {
  let at: Point = { x: 960, y: 540 };
  let pressed = false;
  for (const event of track) {
    if (event.k === "move") {
      if (event.t0 > seconds) break;
      const k = event.t1 > event.t0 ? Math.min(1, (seconds - event.t0) / (event.t1 - event.t0)) : 1;
      at = { x: event.from.x + (event.to.x - event.from.x) * k, y: event.from.y + (event.to.y - event.from.y) * k };
    } else {
      if (event.t > seconds) break;
      pressed = event.k === "press";
    }
  }
  const size = pressed ? 26 : 38;
  return (
    <div style={{ position: "absolute", left: at.x - size / 2, top: at.y - size / 2, width: size, height: size, boxSizing: "border-box", borderRadius: "50%",
      border: `5px solid ${SITE.pointer}`, background: "rgba(0, 94, 162, 0.28)", boxShadow: "0 0 0 2px #fff, 0 2px 8px rgba(0,0,0,.25)" }} />
  );
}

function Footage({ props }: { props: FilmProps }) {
  const frame = useCurrentFrame();
  return (
    <RecordingShot recording={props.footageSrc} captureSize={{ width: props.width, height: props.height }} camera={props.camera} fadeIn={false} theme={filmTheme}>
      <Pointer track={props.pointer} seconds={frame / props.fps} />
    </RecordingShot>
  );
}

export function Film(props: FilmProps) {
  useSiteFonts();
  const frame = useCurrentFrame();
  const { titleCard, endCard, footage, dissolveFrames } = props;
  const titleFade = titleCard ? interpolate(frame, [titleCard.from + titleCard.frames - dissolveFrames, titleCard.from + titleCard.frames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const endFade = endCard ? interpolate(frame, [endCard.from, endCard.from + dissolveFrames], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  return (
    <VideoThemeProvider theme={filmTheme}>
      <AbsoluteFill style={{ background: SITE.bg }}>
        <Sequence from={footage.from} durationInFrames={footage.frames} layout="none">
          <AbsoluteFill style={{ background: CAPTION_BAND }}>
            <div style={{ position: "absolute", left: 0, top: 0, width: props.width, height: props.height - props.captionZone, overflow: "hidden" }}>
              <Sequence from={0} durationInFrames={footage.frames}><Footage props={props} /></Sequence>
            </div>
            <div style={{ position: "absolute", left: 0, top: props.height - props.captionZone, width: "100%", height: 4, background: SITE.rust }} />
            {props.captions.map((cue) => {
              const from = Math.round(cue.from * props.fps);
              const frames = Math.max(1, Math.round((cue.to - cue.from) * props.fps));
              return (
                <Sequence key={`${cue.from}-${cue.text}`} from={from} durationInFrames={frames}>
                  <Caption text={cue.text} frames={frames} zone={props.captionZone} height={props.height} />
                </Sequence>
              );
            })}
          </AbsoluteFill>
        </Sequence>
        {titleCard ? <Sequence from={titleCard.from} durationInFrames={titleCard.frames}><Card story={titleCard.story} fade={titleFade} /></Sequence> : null}
        {endCard ? <Sequence from={endCard.from} durationInFrames={endCard.frames}><Card story={endCard.story} fade={endFade} /></Sequence> : null}
      </AbsoluteFill>
    </VideoThemeProvider>
  );
}
