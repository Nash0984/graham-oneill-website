import '@/styles/uswds-tools.scss';
import './medicaid-timeline.css';
import { useId, useState, type ReactNode } from 'react';
import { Link } from 'wouter';
import { ToolAbout, ToolBar } from '@/components/tool-parts';
import { META } from '@/data/site';
import { SOURCES, notePath, readingFor } from '@/data/notes';
import { timeline, type Category, type Mode, type Person } from '@/tools/medicaid-timeline/timeline.ts';

const TOOL_NAME = META.medicaidTimeline.title;
const NOTE = readingFor('medicaid-to-aca-churn-and-2027-ptc-rules');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function Select({ label, value, onChange, testId, children }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  testId: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="mrt-field">
      <label className="usa-label" htmlFor={id}>{label}</label>
      <select id={id} className="usa-select" value={value} onChange={(event) => { onChange(event.target.value); }} data-testid={testId}>
        {children}
      </select>
    </div>
  );
}

export default function MedicaidTimeline() {
  const [person, setPerson] = useState<Person>('enrollee');
  const [category, setCategory] = useState<Category>('expansion');
  const [mode, setMode] = useState<Mode>('hold-harmless');
  const [month, setMonth] = useState(7);
  const result = timeline({ person, category, mode, renewalMonth: month });
  const cards = [
    { id: 'checks', heading: 'When community engagement checks start', text: result.checksStart },
    { id: 'end', heading: 'When coverage can end', text: result.coverageCanEnd },
    { id: 'renewals', heading: 'Renewal schedule', text: result.renewals },
    { id: 'retro', heading: 'Retroactive coverage', text: result.retroactive },
  ];

  return (
    <div className="mrt-tool tool-page uswds-tool">
      <ToolBar
        name="Medicaid Timeline"
        links={[
          { href: '#mrt-inputs', label: 'Inputs' },
          { href: '#mrt-dates', label: 'Dates' },
          { href: '#tool-about-title', label: 'How it works' },
          { href: '/tools', label: 'All tools' },
        ]}
      />
      <header className="page-head">
        <p className="eyebrow"><Link href="/tools">Tools</Link></p>
        <h1>{TOOL_NAME}</h1>
        <p className="lede">
          Choose a case type to see when 2027 community engagement checks start, when coverage can end, how renewals
          change and how far back coverage reaches.
        </p>
        <p>Runs in your browser. Nothing you choose is sent. It is a planning aid. The agency decides each case.</p>
      </header>

      <div className="mrt-layout">
        <form id="mrt-inputs" aria-label="Case type" onSubmit={(event) => { event.preventDefault(); }}>
          <Select label="Applicant or current enrollee" value={person} onChange={(value) => { setPerson(value as Person); }} testId="select-mrt-person">
            <option value="applicant">New applicant</option>
            <option value="enrollee">Current enrollee</option>
          </Select>
          <Select label="Eligibility category" value={category} onChange={(value) => { setCategory(value as Category); }} testId="select-mrt-category">
            <option value="expansion">Expansion adult, age 19 to 64</option>
            <option value="other">Another category</option>
          </Select>
          <Select label="How the agency is enforcing" value={mode} onChange={(value) => { setMode(value as Mode); }} testId="select-mrt-mode">
            <option value="january">Enforcing from January 1, 2027</option>
            <option value="hold-harmless">Hold harmless through June 30, 2027</option>
            <option value="early">Early-start pilot</option>
          </Select>
          {person === 'enrollee' && (
            <Select label="Month of the next renewal in 2027" value={String(month)} onChange={(value) => { setMonth(Number(value)); }} testId="select-mrt-month">
              {MONTHS.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
            </Select>
          )}
        </form>

        <section className="mrt-results" id="mrt-dates" aria-labelledby="mrt-dates-title" aria-live="polite">
          <h2 id="mrt-dates-title">Dates for this case</h2>
          {cards.map((card) => (
            <div className="mrt-card" key={card.id}>
              <h3>{card.heading}</h3>
              <p data-testid={`text-mrt-${card.id}`}>{card.text}</p>
            </div>
          ))}
          <p>
            Many people are excluded or excepted, including pregnant people and people who are medically frail. Check a
            frailty form with the <Link href="/tools/medical-exemption-form-checker">Medical Exemption Form Checker</Link>.
          </p>
        </section>
      </div>

      <section className="mrt-note" aria-labelledby="mrt-note-title">
        <h2 id="mrt-note-title">Before you rely on a date</h2>
        <p>
          CMS lets an agency hold off on denials and closures for this requirement through June 30, 2027
          (<a href={SOURCES.cmsHoldHarmless}>SMD 26-006</a>). By December 11, 2026, 30 states and DC had chosen that hold
          harmless period (<a href={SOURCES.kffHoldHarmless31}>KFF</a>). An agency can choose a shorter period.
        </p>
        <p>
          A good faith exemption delays the requirement itself. As of December 11, 2026, 21 states had asked for one
          (<a href={SOURCES.bpcWorkRequirements}>Bipartisan Policy Center</a>). CMS approved 2 requests later in December
          (<a href={SOURCES.kffWorkTracker}>KFF tracker</a>). If your agency has an approved exemption, the check dates
          above do not apply until it ends. The renewal and retroactive coverage changes still apply.
        </p>
        <p>
          On December 28, 2026, a federal court vacated four limits on who counts as medically frail
          (<a href={SOURCES.taylorRuling}>Taylor v. Kennedy, No. 1:26-cv-03705-GLR</a>). Check current agency guidance
          before you apply the medical frailty rules.
        </p>
        <p>
          For what happens to health coverage next, read <Link href={notePath('medicaid-to-aca-churn-and-2027-ptc-rules')}>{NOTE.label}</Link>.
        </p>
      </section>

      <ToolAbout>
        <p>
          The dates come from <a href={SOURCES.pl11921}>Public Law 119-21, secs. 71107, 71112 and 71119</a>, the CMS
          community engagement rule (<a href={SOURCES.cmsCommunityEngagement}>91 FR 33348</a>), the CMS renewal letter
          (<a href={SOURCES.cmsSixMonthRenewals}>SMD 26-001</a>) and <a href={SOURCES.cmsHoldHarmless}>SMD 26-006</a>.
          Sources checked December 31, 2026. Some American Indian and other Native people keep 12-month renewals.
        </p>
      </ToolAbout>
    </div>
  );
}
