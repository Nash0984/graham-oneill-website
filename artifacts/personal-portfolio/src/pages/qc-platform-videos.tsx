import { WalkthroughVideo } from '@/components/walkthrough-video';

const ROOT = `${import.meta.env.BASE_URL}videos/qc-platform/`;

const WALKTHROUGHS = [
  ['02-reviewer-submission', 'A reviewer finishes a case and sends it on'],
  ['03-supervisory-clearance', "A supervisor clears a reviewer's case"],
  ['04-casework', 'A supervisor runs the casework day'],
  ['05-policy', 'A reviewer checks policy before deciding'],
  ['06-quality', 'A director checks that reviews are accurate'],
  ['07-performance', 'A director prepares the monthly report'],
  ['08-administration', "A new system administrator's first day"],
  ['09-integrations-ai', 'A director checks case flags, AI governance and alerts'],
  ['10-reviewer-work-queue', 'A reviewer works through assigned cases'],
  ['11-policy-reader', 'A reviewer reads the policy behind a rule'],
] as const;

function Recording({ id, title, overview = false }: { id: string; title: string; overview?: boolean }) {
  return (
    <WalkthroughVideo
      id={`video-qc-${id}`}
      title={title}
      src={`${ROOT}${id}.mp4`}
      poster={`${ROOT}${id}.jpg`}
      descriptionsSrc={`${ROOT}${id}.vtt`}
      transcriptSrc={`${ROOT}${id}.txt`}
      transcriptLabel={`Read the scene descriptions: ${title}`}
      downloadLabel={`Download ${title}`}
      width={1440}
      height={1024}
      preload={overview ? 'metadata' : 'none'}
      testId={overview ? 'video-qc-review' : `video-${id}`}
      captionId={`qc-video-${id}`}
      caption={(
        <>
          <strong>{title}.</strong> The video has no sound. Scene descriptions are enabled in the player; a plain-text transcript is linked below.
        </>
      )}
    />
  );
}

export function QcPlatformVideos() {
  return (
    <section aria-label="Benefits Quality Control System video walkthroughs">
      <details className="tools-video">
        <summary>A QC director starts the week</summary>
        <Recording id="01-overview" title="A QC director starts the week" overview />
      </details>
      <p>Recorded in the Benefits Quality Control System with practice cases. Each video follows a staff member using their own role.</p>
      <details className="tools-tip">
        <summary>Watch a focused walkthrough</summary>
        <p>
          Roles limit which workspaces each person can see. One video follows a reviewer sending a case to a supervisor;
          another shows the supervisor clearing it.
        </p>
        {WALKTHROUGHS.map(([id, title]) => (
          <details className="tools-video" key={id}>
            <summary>{title}</summary>
            <Recording id={id} title={title} />
          </details>
        ))}
      </details>
      <details className="tools-tip">
        <summary>Read the overview in words</summary>
        <p>
          The Benefits Quality Control System connects case records, policy guidance, quality checks, reporting, configuration and audit history.
          Reviewers submit cases; supervisors inspect and clear them. Policy is advisory; staff make eligibility
          decisions. Workspace access follows assigned roles, and connected systems use their own accounts.
        </p>
      </details>
    </section>
  );
}
