const ROOT = `${import.meta.env.BASE_URL}videos/qc-platform/`;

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
      <figcaption id={caption} className="tool-video-note">{title}. No sound. The captions in the video say what each step does.</figcaption>
      <p><a href={`${ROOT}${id}.txt`} aria-label={`Read the scene descriptions: ${title}`}>Read the scene descriptions</a></p>
    </figure>
  );
}

export function QcPlatformVideos() {
  return (
    <section aria-label="QC Platform video walkthroughs">
      <Recording id="01-overview" title="A QC director starts the week" overview />
      <p>Recorded in QC Platform with practice cases. Each video follows a staff member using their own role.</p>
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
          QC Platform connects case records, policy guidance, quality checks, reporting, configuration and audit history.
          Reviewers submit cases; supervisors inspect and clear them. Policy is advisory; staff make eligibility
          decisions. Workspace access follows assigned roles, and connected systems use their own accounts.
        </p>
      </details>
    </section>
  );
}
