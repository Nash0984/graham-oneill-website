const ROOT = `${import.meta.env.BASE_URL}videos/partner-change-reporting/`;

const WALKTHROUGHS = [
  ['01-send-a-report', 'Partner organization: send a report'],
  ['02-your-consent', 'Person: choose who can send your information'],
  ['03-review-a-report', 'Caseworker: review a report and give a code'],
  ['04-run-the-service', 'Administrator: partners, keys, accounts and the audit log'],
  ['05-report-medicaid-hours', 'Medicaid: report hours and get them approved'],
] as const;

function Recording({ id, title, first = false }: { id: string; title: string; first?: boolean }) {
  const caption = `pcr-video-${id}`;
  return (
    <figure className="tools-recording" style={{ maxWidth: '100%', marginInline: 0 }}>
      <video
        className="tool-video"
        style={{ display: 'block', width: '100%', maxWidth: 960, height: 'auto' }}
        controls
        preload={first ? 'metadata' : 'none'}
        playsInline
        poster={`${ROOT}${id}.jpg`}
        width={1280}
        height={720}
        aria-label={title}
        aria-describedby={caption}
        data-testid={`video-pcr-${id}`}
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

export function PartnerChangeReportingVideos() {
  const [first, ...rest] = WALKTHROUGHS;
  return (
    <section aria-label="Partner change reporting video walkthroughs">
      <Recording id={first[0]} title={first[1]} first />
      <p>
        Recorded on the live sample site with sample records. The three videos follow one report: an organization
        sends it, the person decides who may send, and a caseworker reviews it.
      </p>
      <details className="tools-tip">
        <summary>Watch the person and the caseworker</summary>
        {rest.map(([id, title]) => (
          <details className="tools-video" key={id}>
            <summary>{title}</summary>
            <Recording id={id} title={title} />
          </details>
        ))}
      </details>
    </section>
  );
}
