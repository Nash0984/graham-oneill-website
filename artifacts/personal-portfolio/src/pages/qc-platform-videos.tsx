import { WalkthroughVideo } from '@/components/walkthrough-video';

const ROOT = `${import.meta.env.BASE_URL}videos/qc-platform/`;

const FIRST = ['01-overview', 'A QC director starts the week'] as const;

const WALKTHROUGHS = [
  ['02-reviewer-submission', 'A reviewer finishes a case and sends it on'],
  ['03-supervisory-clearance', "A supervisor clears a reviewer's case"],
  ['04-casework', 'A supervisor runs the casework day'],
  ['05-policy', 'A reviewer checks policy before deciding'],
  ['06-quality', 'A director checks that reviews are accurate'],
  ['07-performance', 'A director prepares the monthly report'],
  ['08-administration', "A new system administrator's first day"],
  ['09-integrations-ai', 'A director checks connections and AI governance'],
  ['10-reviewer-work-queue', 'A reviewer works through assigned cases'],
  ['11-policy-reader', 'A reviewer reads the policy behind a rule'],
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
      width={1440}
      height={1024}
      preload={first ? 'metadata' : 'none'}
      deferred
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
        <summary>Watch the other ten walkthroughs</summary>
        <p>
          Reviewers send completed cases and check policy. Supervisors clear reviews and manage casework. Directors check
          review quality, prepare reports and review AI governance. Administrators manage the system, and reviewers work
          assigned cases and read the policy behind a rule.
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
          The first walkthrough shows a director reviewing the week's work. The other clips cover case submission,
          supervisory clearance, daily casework, policy lookup, quality reviews, monthly reporting, system administration,
          AI governance, the reviewer work queue and the source behind a rule.
        </p>
      </details>
    </section>
  );
}
