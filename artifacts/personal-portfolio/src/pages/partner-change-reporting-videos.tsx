import { PARTNER_CHANGE_REPORTING_VIDEOS } from '@/data/partner-change-reporting-videos';

const ROOT = `${import.meta.env.BASE_URL}videos/partner-change-reporting/`;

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
  const [first, ...rest] = PARTNER_CHANGE_REPORTING_VIDEOS;
  return (
    <section aria-label="Partner change reporting video walkthroughs">
      <Recording {...first} first />
      <p>
        Recorded on a test copy of the service, loaded with practice records. The first two follow one report: a caseworker
        approves it and gives the person a code, and the person then decides who may send their information.
      </p>
      <details className="tools-tip">
        <summary>Watch the person and the administrator</summary>
        {rest.map((video) => (
          <details className="tools-video" key={video.id}>
            <summary>{video.title}</summary>
            <Recording {...video} />
          </details>
        ))}
      </details>
    </section>
  );
}
