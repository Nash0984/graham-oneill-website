import { Composition } from "remotion";
import { Film, type FilmProps } from "./Film";

const empty: FilmProps = {
  fps: 30,
  width: 1920,
  height: 1080,
  durationInFrames: 30,
  titleCard: null,
  endCard: null,
  footage: { from: 0, frames: 30 },
  dissolveFrames: 18,
  camera: [],
  captions: [],
  captionZone: 150,
  pointer: [],
  footageSrc: "footage.mp4",
};

export function Root() {
  return (
    <Composition
      id="ToolFilm"
      component={Film}
      durationInFrames={empty.durationInFrames}
      fps={empty.fps}
      width={empty.width}
      height={empty.height}
      defaultProps={empty}
      calculateMetadata={({ props }) => ({ durationInFrames: props.durationInFrames, fps: props.fps, width: props.width, height: props.height })}
    />
  );
}
