const ROOT = `${import.meta.env.BASE_URL}videos/qc-platform/`;

const WALKTHROUGHS = [
  ['02-reviewer-submission', 'Reviewer: document and submit a case'],
  ['03-supervisory-clearance', 'Supervisor: inspect and clear the review'],
  ['04-casework', 'Casework and client-support workspaces'],
  ['05-policy', 'Policy, guidance and training workspaces'],
  ['06-quality', 'Quality assurance and follow-up workspaces'],
  ['07-performance', 'Performance and reporting workspaces'],
  ['08-administration', 'Agency administration and security workspaces'],
  ['09-integrations-ai', 'Eligibility connections and AI governance workspaces'],
  ['10-reviewer-work-queue', 'Reviewer: work queue and case evidence'],
  ['11-policy-reader', 'Policy manual: open and read a source'],
] as const;

function Recording({ id, title, overview = false }: { id: string; title: string; overview?: boolean }) {
  const caption = `qc-video-${id}`;
  return (
    <figure className="tools-recording" style={{ maxWidth: '100%', marginInline: 0 }}>
      <video
        className="tool-video"
        style={{ display: 'block', width: '100%', maxWidth: 960, height: 'auto' }}
        controls
        preload={overview ? 'metadata' : 'none'}
        playsInline
        poster={`${ROOT}${id}.jpg`}
        width={1440}
        height={1024}
        aria-label={title}
        aria-describedby={caption}
        data-testid={overview ? 'video-qc-review' : `video-${id}`}
      >
        <source src={`${ROOT}${id}.mp4`} type="video/mp4" />
        <track kind="descriptions" src={`${ROOT}${id}.vtt`} srcLang="en" label="Scene descriptions" />
        <a href={`${ROOT}${id}.mp4`}>Download {title}</a>
      </video>
      <figcaption id={caption} className="tool-video-note">{title}. No sound; explanatory captions appear in the video.</figcaption>
      <p><a href={`${ROOT}${id}.txt`}>Read the scene descriptions</a></p>
    </figure>
  );
}

export function QcPlatformVideos() {
  return (
    <section aria-label="QC Platform video walkthroughs">
      <Recording id="01-overview" title="Start here: QC Platform overview" overview />
      <p>Recorded in the current application with isolated example records, not real household information.</p>
      <p>The overview shows a visible pointer navigating the menus and scrolling through casework.</p>
      <details className="tools-tip">
        <summary>Watch a focused walkthrough</summary>
        <p>
          The reviewer and supervisor videos show saved actions by different staff accounts.
          The other videos tour the available workspaces using the software-owner view.
        </p>
        {WALKTHROUGHS.map(([id, title]) => (
          <details className="tools-tip" key={id}>
            <summary>{title}</summary>
            <Recording id={id} title={title} />
          </details>
        ))}
      </details>
      <details className="tools-tip">
        <summary>Read the overview in words</summary>
        <p>
          QC Platform connects case records and review stages with policy guidance, quality assurance,
          performance reporting, agency configuration and audit history. A reviewer documents and submits
          work; a different supervisor inspects and clears it. Policy guidance remains advisory, and a
          person makes eligibility decisions. Workspace availability depends on the staff member’s assigned
          role. Service identities connect systems and do not use a human sign-in screen.
        </p>
      </details>
    </section>
  );
}
