import '@/styles/uswds-tools.scss';
import './cross-enrollment-pathway-planner.css';
import { useState, type KeyboardEvent } from 'react';
import { Link } from 'wouter';
import { ToolAbout, ToolBar } from '@/components/tool-parts';
import { notePath, readingFor } from '@/data/notes';
import { PathwayChecker } from './cross-enrollment-pathway-planner-checker';
import { ReadinessChecklist } from './cross-enrollment-pathway-planner-checklist';
import { ConversionLadder } from './cross-enrollment-pathway-planner-ladder';
import { ExParteSimulator } from './cross-enrollment-pathway-planner-simulator';

const TOOL_NAME = 'Inside the Wall: Cross-Enrollment Pathway and Privacy Planner';
const NOTE = readingFor('cross-program-screening-inside-tax-privacy-rules');

const TABS = [
  { id: 'checker', label: 'Pathway Checker', Panel: PathwayChecker },
  { id: 'simulator', label: 'Ex Parte Simulator', Panel: ExParteSimulator },
  { id: 'ladder', label: 'Conversion Ladder', Panel: ConversionLadder },
  { id: 'readiness', label: '2027 Readiness Checklist', Panel: ReadinessChecklist },
] as const;

const STEP: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };

export default function CrossEnrollmentPathwayPlanner() {
  const [active, setActive] = useState(0);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = TABS.length - 1;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? last : event.key in STEP ? (active + STEP[event.key] + TABS.length) % TABS.length : null;
    if (next === null) return;
    event.preventDefault();
    setActive(next);
    document.getElementById(`planner-tab-${TABS[next].id}`)?.focus();
  };

  return (
    <div className="planner-tool tool-page uswds-tool">
      <ToolBar name="Pathway Planner" links={[{ href: '#tool-about-title', label: 'How it works' }, { href: '/tools', label: 'All tools' }]} />
      <header className="page-head">
        <p className="eyebrow"><Link href="/tools">Tools</Link></p>
        <h1>{TOOL_NAME}</h1>
        <p className="lede">
          Check federal tax privacy boundaries across cross-enrollment channels, model Medicaid ex parte renewal gains,
          compare empirical conversion tiers, and track 2027 operational deadlines.
        </p>
        <p>Runs in your browser. Nothing you choose is sent. It is a planning aid, not legal advice.</p>
      </header>

      <div className="planner-tabs" role="tablist" aria-label="Planner sections" onKeyDown={onKeyDown}>
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            id={`planner-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={index === active}
            aria-controls={`planner-panel-${tab.id}`}
            tabIndex={index === active ? 0 : -1}
            onClick={() => { setActive(index); }}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {TABS.map(({ id, Panel }, index) => (
        <div key={id} id={`planner-panel-${id}`} role="tabpanel" aria-labelledby={`planner-tab-${id}`} hidden={index !== active}>
          <Panel />
        </div>
      ))}

      <ToolAbout>
        <p>
          The checker covers only the combinations whose rules were read, and says when a combination needs legal review.
          The evidence behind it is in <Link href={notePath('cross-program-screening-inside-tax-privacy-rules')}>{NOTE.label}</Link>.
        </p>
      </ToolAbout>
    </div>
  );
}
