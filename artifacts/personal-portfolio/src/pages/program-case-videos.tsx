import { VideoSeries } from '@/components/video-series';
import { PROGRAM_CASE_VIDEOS } from '@/data/program-case-videos';

export function ProgramCaseVideos() {
  return (
    <VideoSeries
      label="Benefits Program Case System video walkthroughs"
      videos={PROGRAM_CASE_VIDEOS}
      root={`${import.meta.env.BASE_URL}videos/program-cases/`}
      prefix="pc"
      width={1280}
      height={800}
      intro="Recorded in a test version with practice records. The three videos follow one Pennsylvania Medicaid case: a caseworker opens it, the resident files income information, and a caseworker reviews two sources and decides."
      more="Watch the resident and the decision"
    />
  );
}
