import { WalkthroughVideo } from '@/components/walkthrough-video';
import { PARTNER_CHANGE_REPORTING_VIDEOS } from '@/data/partner-change-reporting-videos';

const ROOT = `${import.meta.env.BASE_URL}videos/partner-change-reporting/`;

// The words are burned into the picture and spoken, so the player gets no text track that would repeat them.
export function PartnerChangeReportingVideos() {
  return (
    <section aria-label="Community Partner Reporting System video walkthroughs">
      {PARTNER_CHANGE_REPORTING_VIDEOS.map(({ id, title }) => (
        <details className="tools-video" key={id}>
          <summary>{title}</summary>
          <WalkthroughVideo
            id={`video-pcr-${id}`}
            title={title}
            src={`${ROOT}${id}.mp4`}
            poster={`${ROOT}${id}.jpg`}
            transcriptSrc={`${ROOT}${id}.txt`}
            transcriptLabel={`Read the scene descriptions: ${title}`}
            downloadLabel={`Download ${title}`}
            width={1920}
            height={1080}
            preload="metadata"
            deferred
            testId={`video-pcr-${id}`}
            captionId={`pcr-video-${id}`}
            caption={(
              <>
                <strong>{title}.</strong> A parent of two answers one short form, with the rent and the bills they pay. The results
                show five likely programs, the question staff would ask about the sixth, and the rule behind each answer. A voice
                explains each step, and the captions are part of the picture. A written transcript is linked below.
              </>
            )}
          />
        </details>
      ))}
    </section>
  );
}
