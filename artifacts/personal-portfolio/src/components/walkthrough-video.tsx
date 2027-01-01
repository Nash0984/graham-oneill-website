import { useEffect, useRef, useState, type ReactNode } from 'react';

import { clearOldDescriptionPause } from './video-player-settings';

interface AblePlayerInstance {
  dispose: () => void;
}

export interface WalkthroughVideoProps {
  id: string;
  title: string;
  src: string;
  poster: string;
  /** Leave out when the picture already carries the same words, so the player does not repeat them. */
  descriptionsSrc?: string;
  transcriptSrc: string;
  transcriptLabel: string;
  transcriptLinkText?: string;
  downloadLabel: string;
  width: number;
  height: number;
  preload?: 'none' | 'metadata' | 'auto';
  /** Wait to fetch poster, media metadata, and Able Player until every enclosing <details> is open. */
  deferred?: boolean;
  testId: string;
  figureClassName?: string;
  captionId: string;
  caption: ReactNode;
}

function ancestorDetails(element: HTMLElement): HTMLDetailsElement[] {
  const list: HTMLDetailsElement[] = [];
  let node = element.parentElement;
  while (node) {
    if (node instanceof HTMLDetailsElement) list.push(node);
    node = node.parentElement;
  }
  return list;
}

/**
 * Shared accessible video player for every walkthrough on the site.
 * Uses Able Player to expose keyboard- and screen-reader-accessible controls
 * and WebVTT scene descriptions where a video needs them, alongside a linked plain-text transcript.
 *
 * Descriptions start on. Able Player would also pause for each one and play again only when the browser's voice
 * finishes, and the first one comes at 0:00. With no voice, or one not ready at the first press, the video stopped
 * there. So pausing starts off, and a visitor can turn it on in the player's Preferences. Both attributes stay on
 * every video, including narrated ones with no description track: Able Player saves those defaults on the first
 * video opened, so leaving them off a narrated video saves descriptions as off and pausing as on for silent videos.
 * Able Player hides description controls whenever no description track is present.
 */
export function WalkthroughVideo({
  id,
  title,
  src,
  poster,
  descriptionsSrc,
  transcriptSrc,
  transcriptLabel,
  transcriptLinkText,
  downloadLabel,
  width,
  height,
  preload = 'none',
  deferred = false,
  testId,
  figureClassName = 'tools-recording',
  captionId,
  caption,
}: WalkthroughVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const activatedRef = useRef(!deferred);
  const [activated, setActivated] = useState(!deferred);

  useEffect(() => {
    if (!deferred || activatedRef.current) return undefined;
    const video = videoRef.current;
    if (!video) return undefined;

    const details = ancestorDetails(video);
    const allOpen = () => details.every((element) => element.open);
    let observer: MutationObserver | null = null;
    const cleanup = () => {
      observer?.disconnect();
      observer = null;
      for (const element of details) element.removeEventListener('toggle', onChange);
    };
    const activate = () => {
      if (activatedRef.current) return;
      activatedRef.current = true;
      cleanup();
      // Apply synchronously so callers opening <details> programmatically see poster and preload before React commits.
      if (!video.hasAttribute('poster')) video.setAttribute('poster', poster);
      if (preload !== 'none') video.setAttribute('preload', preload);
      setActivated(true);
    };
    function onChange() {
      if (allOpen()) activate();
    }

    if (details.length === 0 || allOpen()) {
      activate();
      return undefined;
    }

    observer = new MutationObserver(onChange);
    for (const element of details) {
      observer.observe(element, { attributes: true, attributeFilter: ['open'] });
      element.addEventListener('toggle', onChange);
    }
    return cleanup;
  }, [deferred, poster, preload]);

  useEffect(() => {
    if (!activated) return undefined;
    const video = videoRef.current;
    if (!video) return undefined;

    let cancelled = false;
    let player: AblePlayerInstance | null = null;

    void Promise.all([
      import('ableplayer'),
      import('ableplayer/styles/ableplayer.css'),
    ]).then(([{ default: AblePlayer }]) => {
      if (cancelled) return;
      clearOldDescriptionPause();
      if (preload === 'metadata' && video.readyState === 0) {
        video.preload = 'metadata';
        video.load();
      }
      const wasPlaying = !video.paused && !video.ended;
      player = new AblePlayer(video);
      if (wasPlaying && video.paused) {
        void video.play().catch(() => {});
      }
    });

    return () => {
      cancelled = true;
      player?.dispose();
    };
  }, [activated, preload]);

  const linkText = transcriptLinkText ?? (descriptionsSrc ? 'Read the scene descriptions' : 'Read the transcript');

  return (
    <figure className={figureClassName} aria-label={title}>
      <video
        ref={videoRef}
        id={id}
        className="tool-video"
        preload={activated ? preload : 'none'}
        playsInline
        poster={activated ? poster : undefined}
        width={width}
        height={height}
        title={title}
        aria-label={title}
        aria-describedby={captionId}
        data-testid={testId}
        data-state-descriptions="on"
        data-desc-pause-default="off"
      >
        <source src={src} type="video/mp4" />
        {descriptionsSrc && <track kind="descriptions" src={descriptionsSrc} srcLang="en" label="Scene descriptions" />}
        <a href={src}>{downloadLabel}</a>
      </video>
      <figcaption id={captionId} className="tool-video-note">{caption}</figcaption>
      <p><a href={transcriptSrc} aria-label={transcriptLabel}>{linkText}</a></p>
    </figure>
  );
}
