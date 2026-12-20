import { WalkthroughVideo } from '@/components/walkthrough-video';
import { PROGRAM_CASE_VIDEOS } from '@/data/program-case-videos';

const ROOT = `${import.meta.env.BASE_URL}videos/program-cases/`;

function Recording({ id, title, first = false }: { id: string; title: string; first?: boolean }) {
  return (
    <WalkthroughVideo
      id={`video-pc-${id}`}
      title={title}
      src={`${ROOT}${id}.mp4`}
      poster={`${ROOT}${id}.jpg`}
      descriptionsSrc={`${ROOT}${id}.vtt`}
      transcriptSrc={`${ROOT}${id}.txt`}
      transcriptLabel={`Read the scene descriptions: ${title}`}
      downloadLabel={`Download ${title}`}
      width={1280}
      height={800}
      preload={first ? 'metadata' : 'none'}
      testId={`video-pc-${id}`}
      captionId={`pc-video-${id}`}
      caption={(
        <>
          <strong>{title}.</strong> The video has no sound. Scene descriptions are enabled in the player; a plain-text transcript is linked below.
        </>
      )}
    />
  );
}

export function ProgramCaseVideos() {
  const [first, ...rest] = PROGRAM_CASE_VIDEOS;
  return (
    <section aria-label="Benefits Program Case System video walkthroughs">
      <Recording {...first} first />
      <p>
        Recorded in a test version with practice records. The three videos follow one Pennsylvania Medicaid case: a
        caseworker opens it, the resident files income information, and a caseworker reviews two sources and decides.
      </p>
      <details className="tools-tip">
        <summary>Watch the resident and the decision</summary>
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
