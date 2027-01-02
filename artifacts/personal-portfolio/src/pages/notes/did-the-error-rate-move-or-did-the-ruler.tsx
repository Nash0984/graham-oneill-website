import { APS_GUIDE, SOURCES, cfr7 } from '@/data/notes';
import { Cite, NotePage, NoteTable } from './note-parts';

/** National SNAP payment error rates and the error tolerance threshold for each year, newest first. */
const RATES = [
  ['2025', <Cite href={SOURCES.snapFy2025Release}>10.62%</Cite>, '$57'],
  ['2024', <Cite href={SOURCES.snapFy2024Release}>10.93%</Cite>, '$56'],
  ['2023', <Cite href={SOURCES.snapQcAnnualReports}>11.68%</Cite>, '$54'],
  ['2022', <Cite href={SOURCES.snapQcAnnualReports}>11.54%</Cite>, '$48'],
  ['2020 and 2021', <Cite href={SOURCES.snapQcAnnualReports}>Not measured</Cite>, '$37 and $39'],
  ['2015', <Cite href={SOURCES.snapFy2015Measurement}>Not calculated</Cite>, '$38'],
  ['2013', <Cite href={SOURCES.snapFy2013Rates}>3.20%</Cite>, '$50'],
  ['2003', <Cite href={SOURCES.snapFy2003Rates}>6.63%</Cite>, '$25'],
];

export default function DidTheErrorRateMoveOrDidTheRuler() {
  return (
    <NotePage
      slug="did-the-error-rate-move-or-did-the-ruler"
      checkedOn="December 26, 2026"
      lede={
        <>
          The SNAP payment error rate is hard to compare across years because the way it is measured keeps changing. It went from
          3.20% in fiscal year 2013 to 11.68% in fiscal year 2023. That looks like a program that fell apart. Part of the change is in the measuring.
        </>
      }
      reading={[
        { label: 'Benefits Quality Control System', href: '/tools#tool-qc-review' },
        APS_GUIDE.snapFy2027Triage,
      ]}
      sources={[
        <Cite href={SOURCES.snapQcAnnualReports}>FNS, SNAP quality control annual reports</Cite>,
        <Cite href={SOURCES.snapErrorTolerance}>FNS, error tolerance threshold</Cite>,
        <Cite href={SOURCES.snapFy2015Measurement}>FNS, FY 2015 measurement issues</Cite>,
        <Cite href={SOURCES.snapFy2022Release}>FNS, June 30, 2023 release on FY 2022 rates</Cite>,
        <><Cite href={SOURCES.snapFy2024Release}>FNS, FY 2024 rate release</Cite> and <Cite href={SOURCES.snapFy2025Release}>FY 2025 rate release</Cite></>,
        <><Cite href={SOURCES.snapFy2003Rates}>FNS, FY 2003 rates</Cite> and <Cite href={SOURCES.snapFy2013Rates}>FY 2013 rates</Cite></>,
        <Cite href={SOURCES.snapFy2025Caper}>FNS, FY 2025 case and procedural error rates</Cite>,
        <>
          <Cite href={SOURCES.usc7Section2025}>7 U.S.C. 2025</Cite>, <Cite href={cfr7('273.2')}>7 CFR 273.2</Cite>,{' '}
          <Cite href={SOURCES.pl11921}>P.L. 119-21</Cite>,{' '}
          <Cite href={SOURCES.hr11270}>Farm, Food, and National Security Act of 2026</Cite>
        </>,
      ]}
    >
      <NoteTable
        caption="National SNAP payment error rate and the threshold below which an error isn't counted, by fiscal year"
        headers={['Fiscal year', 'National payment error rate', 'Errors counted only above']}
        rows={RATES}
      />
      <p className="article-note">
        Thresholds are from the <Cite href={SOURCES.snapErrorTolerance}>FNS error tolerance threshold history</Cite>.
      </p>

      <h2 id="the-ruler-kept-changing">Changes in how errors are counted</h2>
      <p>
        Quality control only counts an error above a dollar threshold
        (<Cite href={SOURCES.usc7Section2025}>7 U.S.C. 2025(c)(1)(A)(ii)</Cite>). That threshold was $5 through fiscal
        year 1999. Since then it's been reset or indexed more than ten times. It was $50 in 2013, dropped to $37 in
        2014, and climbed back to $57 in 2025. A higher threshold leaves out more small errors, so the same work can
        produce a different rate depending on the year.
      </p>
      <p>
        Congress has now asked to see the small errors too. By September 30, 2030, USDA has to report them for fiscal
        years 2027 through 2029, whatever the dollar amount. They still won't count toward the rate
        (<Cite href={SOURCES.hr11270}>Farm, Food, and National Security Act of 2026, sec. 4113</Cite>).
      </p>
      <p>
        Some years have no reading at all. USDA reviews that began in 2014 found data quality problems in 42 of 53 state agencies, so there is no
        national rate for fiscal year 2015 (<Cite href={SOURCES.snapFy2015Measurement}>FNS</Cite>) or 2016
        (<Cite href={SOURCES.snapQcAnnualReports}>FNS</Cite>).
        Congress removed the quality control requirement for fiscal years 2020 and 2021
        (<Cite href={SOURCES.snapFy2022Release}>FNS</Cite>), so there are no national rates for those years either.
        When reviews came back in 2022, FNS pointed to staff vacancy rates as high as 25 percent at state agencies
        (<Cite href={SOURCES.snapFy2022Release}>FNS</Cite>).
      </p>
      <p>
        The 2015 finding raises a question I can't answer from public data: how much of the low rates before it were
        real? Comparing 2013 with 2023 treats both numbers as if they were measured the same way. They weren't.
      </p>

      <h2 id="what-doesnt-follow">Limits of tighter verification</h2>
      <p>
        The common response to a high error rate is tighter verification: more documents, more checks, more proof. I
        haven't seen evidence that this lowers the payment error rate; most of what's cited is correlation. SNAP rules
        also limit how an agency can tighten verification. Extra verification has to apply to the whole caseload,
        never to selected households (<Cite href={cfr7('273.2', '(f)(3)')}>7 CFR 273.2(f)(3)</Cite>).
      </p>
      <p>
        Tighter verification has a cost that the payment error rate doesn't capture. When an agency denies
        or closes a case wrongly, that shows up in a separate measure, the case and procedural error rate
        (<Cite href={cfr7('275.13')}>7 CFR 275.13</Cite>). A denial that followed the paperwork rules may not show up in
        either one.
        Nationally, the case and procedural error rate was 38.34% in fiscal year 2025 (<Cite href={SOURCES.snapFy2025Caper}>FNS</Cite>). Starting in
        fiscal year 2030, the share of SNAP benefit costs a State pays will depend on its payment error rate alone,
        using the rate from three years before, so fiscal year 2027 sets the first year's share (<Cite href={SOURCES.pl11921}>P.L. 119-21,
        sec. 10105</Cite>, as changed by <Cite href={SOURCES.hr11270}>the Farm, Food, and National Security Act of 2026, sec. 4102</Cite>,
        signed December 23, 2026). That gives States a reason to push errors from one column into the other.
      </p>

      <h2 id="how-i-read-the-numbers-now">How to read the rates together</h2>
      <p>
        Comparisons across years hold only within the same threshold and the same review rules. The payment error
        rate and the case and procedural error rate get read together. Before calling anything a trend, I check what
        changed in how it was measured.
      </p>
    </NotePage>
  );
}
