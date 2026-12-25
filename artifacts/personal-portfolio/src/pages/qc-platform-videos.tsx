import { WalkthroughVideo } from '@/components/walkthrough-video';

const ROOT = `${import.meta.env.BASE_URL}videos/qc-platform/`;

const FIRST = ['01-rent-variance', 'A reviewer finds a rent variance'] as const;

const WALKTHROUGHS = [
  ['02-rule-check', 'A reviewer checks the rule'],
  ['03-supervisory-clearance', 'A supervisor clears the review'],
  ['04-monthly-rate', "A director gets the month's rate"],
  ['05-error-actions', 'A director acts on the errors'],
  ['06-reviewer-access', 'An administrator gives a new reviewer access'],
] as const;

// The words are burned into the picture and spoken, so the player gets no text track that would repeat them.
function Recording({ id, title, first = false }: { id: string; title: string; first?: boolean }) {
  return (
    <WalkthroughVideo
      id={`video-qc-${id}`}
      title={title}
      src={`${ROOT}${id}.mp4`}
      poster={`${ROOT}${id}.jpg`}
      transcriptSrc={`${ROOT}${id}.txt`}
      transcriptLabel={`Read the scene descriptions: ${title}`}
      downloadLabel={`Download ${title}`}
      width={1920}
      height={1366}
      preload={first ? 'metadata' : 'none'}
      testId={first ? 'video-qc-review' : `video-${id}`}
      captionId={`qc-video-${id}`}
      caption={(
        <>
          <strong>{title}.</strong> A voice explains each step, and the captions are part of the picture. A written transcript is linked below.
        </>
      )}
    />
  );
}

export function QcPlatformVideos() {
  const [firstId, firstTitle] = FIRST;
  return (
    <section aria-label="Benefits Quality Control System video walkthroughs">
      <details className="tools-video">
        <summary>{firstTitle}</summary>
        <Recording id={firstId} title={firstTitle} first />
      </details>
      <p>Recorded in the Benefits Quality Control System with practice cases. Each video follows one staff member in their own role.</p>
      <details className="tools-tip">
        <summary>Watch the other five walkthroughs</summary>
        <p>
          A reviewer checks a rule. A supervisor clears the first review. A director gets the month&apos;s rate and acts on errors.
          An administrator gives a new reviewer access.
        </p>
        {WALKTHROUGHS.map(([id, title]) => (
          <details className="tools-video" key={id}>
            <summary>{title}</summary>
            <Recording id={id} title={title} />
          </details>
        ))}
      </details>
      <details className="tools-tip">
        <summary>Read what the walkthroughs show</summary>
        <p>
          A reviewer finds that the rent was $1,150, not $1,350. The benefit stays the same, and the difference is still
          recorded. The reviewer then looks up the shelter rule. A supervisor clears the review. A director adds a missing
          case count, sees an estimate of the payment error rate, and checks a dispute deadline and a plan to fix a common
          error. An administrator gives a new reviewer a role, and the change is recorded.
        </p>
      </details>
    </section>
  );
}
