import { WalkthroughVideo } from '@/components/walkthrough-video';
import { PARTNER_CHANGE_REPORTING_VIDEOS } from '@/data/partner-change-reporting-videos';

const ROOT = `${import.meta.env.BASE_URL}videos/partner-change-reporting/`;

function Recording({ id, title, first = false }: { id: string; title: string; first?: boolean }) {
  return (
    <WalkthroughVideo
      id={`video-pcr-${id}`}
      title={title}
      src={`${ROOT}${id}.mp4`}
      poster={`${ROOT}${id}.jpg`}
      descriptionsSrc={`${ROOT}${id}.vtt`}
      transcriptSrc={`${ROOT}${id}.txt`}
      transcriptLabel={`Read the scene descriptions: ${title}`}
      downloadLabel={`Download ${title}`}
      width={1280}
      height={720}
      preload={first ? 'metadata' : 'none'}
      testId={`video-pcr-${id}`}
      captionId={`pcr-video-${id}`}
      caption={(
        <>
          <strong>{title}.</strong> The video has no sound. Scene descriptions are enabled in the player; a plain-text transcript is linked below.
        </>
      )}
    />
  );
}

export function PartnerChangeReportingVideos() {
  const [first, ...rest] = PARTNER_CHANGE_REPORTING_VIDEOS;
  return (
    <section aria-label="Community partner reporting system video walkthroughs">
      <Recording {...first} first />
      <p>
        Recorded in a test version with practice records. The first two videos follow one report: a caseworker approves
        it and gives the person a code; the person then chooses who may share their information.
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
