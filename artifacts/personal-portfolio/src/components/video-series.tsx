import type { ReactNode } from 'react';
import { WalkthroughVideo } from '@/components/walkthrough-video';

type Video = { readonly id: string; readonly title: string };

type VideoSeriesProps = {
  /** The accessible name of the whole group of videos. */
  label: string;
  videos: readonly Video[];
  /** The folder of the files, ending in a slash. Each video has an .mp4, .jpg, .vtt and .txt named by its id. */
  root: string;
  /** Short name for the series. Test ids read video-<prefix>-<id> and caption ids read <prefix>-video-<id>. */
  prefix: string;
  width: number;
  height: number;
  /** The words between the first video and the rest. */
  intro: ReactNode;
  /** The label of the closed group that holds every video after the first. */
  more: string;
};

function Recording({ video, first, root, prefix, width, height }: Pick<VideoSeriesProps, 'root' | 'prefix' | 'width' | 'height'> & { video: Video; first: boolean }) {
  const { id, title } = video;
  return (
    <WalkthroughVideo
      id={`video-${prefix}-${id}`}
      title={title}
      src={`${root}${id}.mp4`}
      poster={`${root}${id}.jpg`}
      descriptionsSrc={`${root}${id}.vtt`}
      transcriptSrc={`${root}${id}.txt`}
      transcriptLabel={`Read the scene descriptions: ${title}`}
      downloadLabel={`Download ${title}`}
      width={width}
      height={height}
      preload={first ? 'metadata' : 'none'}
      deferred
      testId={`video-${prefix}-${id}`}
      captionId={`${prefix}-video-${id}`}
      caption={(
        <>
          <strong>{title}.</strong> The video has no sound. Scene descriptions are enabled in the player; a plain-text transcript is linked below.
        </>
      )}
    />
  );
}

/** A series of silent walkthroughs under one Tools row: each player opens only when requested. */
export function VideoSeries({ label, videos, intro, more, ...shared }: VideoSeriesProps) {
  const [first, ...rest] = videos;
  return (
    <section aria-label={label}>
      <p>{intro}</p>
      <details className="tools-video">
        <summary>{first.title}</summary>
        <Recording video={first} first {...shared} />
      </details>
      <details className="tools-tip">
        <summary>{more}</summary>
        {rest.map((video) => (
          <details className="tools-video" key={video.id}>
            <summary>{video.title}</summary>
            <Recording video={video} first={false} {...shared} />
          </details>
        ))}
      </details>
    </section>
  );
}
