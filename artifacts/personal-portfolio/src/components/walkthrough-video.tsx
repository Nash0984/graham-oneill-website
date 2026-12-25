import AblePlayer from 'ableplayer';
import { useEffect, useRef, type ReactNode } from 'react';

import { clearOldDescriptionPause } from './video-player-settings';

import 'ableplayer/styles/ableplayer.css';

export interface WalkthroughVideoProps {
  id: string;
  title: string;
  src: string;
  poster: string;
  /** Leave out when the picture already carries the same words, so the player does not repeat them. */
  descriptionsSrc?: string;
  transcriptSrc: string;
  transcriptLabel: string;
  downloadLabel: string;
  width: number;
  height: number;
  preload?: 'none' | 'metadata' | 'auto';
  testId: string;
  figureClassName?: string;
  captionId: string;
  caption: ReactNode;
}

/**
 * Shared accessible video player for every walkthrough on the site.
 * Uses Able Player to expose keyboard- and screen-reader-accessible controls
 * and WebVTT scene descriptions where a video needs them, alongside a linked plain-text transcript.
 *
 * Descriptions start on. Able Player would also pause for each one and play again only when the browser's voice
 * finishes, and the first one comes at 0:00. With no voice, or one not ready at the first press, the video stopped
 * there. So pausing starts off, and a visitor can turn it on in the player's Preferences.
 */
export function WalkthroughVideo({
  id,
  title,
  src,
  poster,
  descriptionsSrc,
  transcriptSrc,
  transcriptLabel,
  downloadLabel,
  width,
  height,
  preload = 'none',
  testId,
  figureClassName = 'tools-recording',
  captionId,
  caption,
}: WalkthroughVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    clearOldDescriptionPause();
    const player = new AblePlayer(video);
    return () => player.dispose();
  }, []);

  return (
    <figure className={figureClassName} aria-label={title}>
      <video
        ref={videoRef}
        id={id}
        className="tool-video"
        preload={preload}
        playsInline
        poster={poster}
        width={width}
        height={height}
        title={title}
        aria-label={title}
        aria-describedby={captionId}
        data-testid={testId}
        data-state-descriptions={descriptionsSrc ? 'on' : undefined}
        data-desc-pause-default={descriptionsSrc ? 'off' : undefined}
      >
        <source src={src} type="video/mp4" />
        {descriptionsSrc && <track kind="descriptions" src={descriptionsSrc} srcLang="en" label="Scene descriptions" />}
        <p><a href={src}>{downloadLabel}</a></p>
      </video>
      <figcaption id={captionId} className="tool-video-note">{caption}</figcaption>
      <p><a href={transcriptSrc} aria-label={transcriptLabel}>Read the scene descriptions</a></p>
    </figure>
  );
}
