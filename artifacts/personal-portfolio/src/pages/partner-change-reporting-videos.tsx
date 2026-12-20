import { VideoSeries } from '@/components/video-series';
import { PARTNER_CHANGE_REPORTING_VIDEOS } from '@/data/partner-change-reporting-videos';

export function PartnerChangeReportingVideos() {
  return (
    <VideoSeries
      label="Community Partner Reporting System video walkthroughs"
      videos={PARTNER_CHANGE_REPORTING_VIDEOS}
      root={`${import.meta.env.BASE_URL}videos/partner-change-reporting/`}
      prefix="pcr"
      width={1280}
      height={720}
      intro="Recorded in a test version with practice records. The first two videos follow one report: a caseworker approves it and gives the person a code; the person then chooses who may share their information."
      more="Watch the person and the administrator"
    />
  );
}
