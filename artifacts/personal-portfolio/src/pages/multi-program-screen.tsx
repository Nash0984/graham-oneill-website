import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { AmountField, Choice, SourceLink, StepHeading, ToolNotice, money, peopleIn, readDollars } from '@/components/tool-parts';
import { AGE_GROUPS, POVERTY_SOURCE, RULE_SETS, SAMPLE_HOUSEHOLD, multiProgramScreen, type AgeGroup, type ProgramResult, type RuleSetId, type ScreenHousehold } from '@/tools/multi-program-screen/run-screen.js';

const CENTS_PER_DOLLAR = 100;
const FULL_WIDTH = 100;
const MAXIMUM_INCOME_CENTS = 50_000_000;
const SIZES = Array.from({ length: 8 }, (_, index) => index + 1);

/** A yearly limit to the whole dollar, as programs publish them. */
const limit = (cents: number | null) => money(Math.round((cents ?? 0) / CENTS_PER_DOLLAR) * CENTS_PER_DOLLAR);

function answer(program: ProgramResult) {
  if (program.availability === 'available') {
    return program.confidence === 'likely' ? 'May be worth checking' : 'Close to the limit';
  }
  return program.overLimit ? 'Over the limit this screen uses' : 'Unknown';
}

function reason(program: ProgramResult) {
  if (program.availability === 'available') {
    return program.confidence === 'likely'
      ? `Income is at or under 85% of the ${limit(program.limitCents)} limit (${program.limitPct}% of poverty).`
      : `Income is within the ${limit(program.limitCents)} limit (${program.limitPct}% of poverty), but above 85% of it.`;
  }
  if (program.overLimit) return `Income is over the ${limit(program.limitCents)} limit (${program.limitPct}% of poverty). JAWN marks this unknown, because the agency decides.`;
  return program.unknownBecause ?? 'No sourced figure for this program.';
}

function LimitBars({ programs, incomeCents }: { programs: ProgramResult[]; incomeCents: number }) {
  const withLimits = programs.filter((program) => program.limitCents !== null);
  if (withLimits.length === 0) return <p>No program here has a sourced limit, so there is nothing to draw.</p>;
  const top = Math.max(incomeCents, ...withLimits.map((program) => program.limitCents ?? 0), 1);
  const width = (cents: number) => `${Math.max(0, Math.min(FULL_WIDTH, (cents / top) * FULL_WIDTH))}%`;
  return (
    <div className="limit-bars">
      {withLimits.map((program) => (
        <div className="screen-bar limit-bar" key={program.id}>
          <div className="screen-bar-label">{program.name}</div>
          <div className="screen-bar-track check-track" aria-hidden="true">
            <div className={`screen-bar-fill ${program.availability === 'available' ? '' : 'limit-over'}`} style={{ width: width(program.limitCents ?? 0) }} />
            <div className="limit-income" style={{ left: width(incomeCents) }} />
          </div>
          <div className="screen-bar-value">{limit(program.limitCents)}</div>
        </div>
      ))}
    </div>
  );
}

export default function MultiProgramScreen() {
  const sample = SAMPLE_HOUSEHOLD as ScreenHousehold;
  const [household, setHousehold] = useState<ScreenHousehold>(sample);
  const [incomeText, setIncomeText] = useState(String(sample.incomeCents / CENTS_PER_DOLLAR));
  const [incomeError, setIncomeError] = useState<string | null>(null);
  const result = useMemo(() => multiProgramScreen(household), [household]);
  const set = (next: Partial<ScreenHousehold>) => {
    setHousehold((current) => {
      const merged = { ...current, ...next };
      return { ...merged, children: Math.min(merged.children, merged.householdSize - 1) };
    });
  };
  const childCounts = Array.from({ length: household.householdSize }, (_, index) => index);
  const usesChip = result.programs.some((program) => program.id === 'chip');

  return (
    <>
      <header className="page-head">
        <p className="eyebrow"><Link href="/tools" data-testid="link-tool-back">Tools</Link></p>
        <h1>Multi-program screen</h1>
        <p className="lede">
          Check one household’s income against the limits for SNAP, Medicaid or CHIP, home energy help and SSI.
          See which programs may be worth applying for.
        </p>
        <p>
          The screen is the calculator from <span translate="no">JAWN</span>, my benefits software. It says “unknown”
          when it has no sourced limit for a program, instead of guessing, and it gives no dollar amount it has no
          rule for. Compare the federal rules with Pennsylvania’s to see the difference a State’s choices make.
        </p>
        <ToolNotice>
          A fictional household. My code runs in your browser on the 2026 poverty guidelines for the 48 States and
          the District of Columbia. It compares yearly income with each program’s income limit and nothing else: no assets, deductions,
          immigration rules or other tests. It is not an application or a benefits decision, and nothing you enter
          leaves this browser.
        </ToolNotice>
      </header>

      <section className="screen-step" aria-labelledby="step-1">
        <StepHeading id="step-1" number={1}>The household</StepHeading>
        <div className="screen-case">
          <div className="screen-form">
            <Choice<RuleSetId>
              label="Rules"
              options={RULE_SETS.map((set) => ({ value: set.id, label: set.label }))}
              value={household.ruleSet}
              onChange={(ruleSet) => { set({ ruleSet }); }}
              testId="button-rule-set"
            />
            <Choice<number>
              label="People in the household"
              options={SIZES.map((size) => ({ value: size, label: String(size) }))}
              value={household.householdSize}
              onChange={(householdSize) => { set({ householdSize }); }}
              testId="button-household-size"
            />
            <Choice<number>
              label="Children under 19"
              options={childCounts.map((count) => ({ value: count, label: String(count) }))}
              value={household.children}
              onChange={(children) => { set({ children }); }}
              testId="button-children"
            />
            <Choice<AgeGroup>
              label="Oldest member"
              options={AGE_GROUPS.map((group) => ({ value: group.id, label: group.label }))}
              value={household.oldest}
              onChange={(oldest) => { set({ oldest }); }}
              testId="button-oldest"
            />
            <AmountField
              label="Household income for the year"
              hint="Before taxes, everyone in the household"
              text={incomeText}
              error={incomeError}
              onChange={(text) => {
                setIncomeText(text);
                const cents = readDollars(text, MAXIMUM_INCOME_CENTS);
                setIncomeError(cents === null ? 'Enter whole dollars from $0 to $500,000.' : null);
                if (cents !== null) set({ incomeCents: cents });
              }}
              testId="input-income"
            />
          </div>
          {incomeError && <p className="screen-problem">Fix the marked field. The screen below is for the last complete entry.</p>}
          <p className="screen-result" data-testid="text-poverty">
            {money(household.incomeCents)} is {Math.round(result.percentOfPoverty ?? 0)}% of the {money(result.povertyCents)} poverty
            guideline for {peopleIn(household.householdSize)}.
          </p>
          <p className="screen-source">Source: <SourceLink source={POVERTY_SOURCE} />.</p>
        </div>
      </section>

      <section className="screen-step" aria-labelledby="step-2">
        <StepHeading id="step-2" number={2}>What the screen found</StepHeading>
        <ul className="program-results" aria-live="polite">
          {result.programs.map((program) => (
            <li key={program.id} className={`program-result is-${program.availability === 'available' ? program.confidence : 'unknown'}`} data-testid={`result-${program.id}`}>
              <h3>{program.name}</h3>
              <p className="program-answer">{answer(program)}</p>
              <p>{reason(program)}</p>
              {program.note && <p className="screen-figure-note">{program.note}</p>}
              {program.sources.length > 0 && (
                <p className="screen-source">
                  Source: {program.sources.map((source, index) => <span key={source.url}>{index > 0 ? '; ' : ''}<SourceLink source={source} /></span>)}.
                </p>
              )}
            </li>
          ))}
        </ul>
        {usesChip && (
          <p className="screen-figure-note">
            With children in the household, <span translate="no">JAWN</span> screens the children’s coverage, CHIP, in
            place of adult Medicaid.
          </p>
        )}
        <p data-testid="text-total">
          {result.totalAnnualValue === null
            ? 'No dollar total. JAWN gives a value only where a rule sets one, and none of these do.'
            : `Estimated value: ${money(result.totalAnnualValue * CENTS_PER_DOLLAR)} a year.`}
        </p>
      </section>

      <section className="screen-step" aria-labelledby="step-3">
        <StepHeading id="step-3" number={3}>Income against each limit</StepHeading>
        <figure className="screen-figure" aria-labelledby="limits-caption">
          <figcaption id="limits-caption" className="screen-caption">
            Each bar is a yearly income limit. The line marks this household’s {money(household.incomeCents)}.
          </figcaption>
          <LimitBars programs={result.programs} incomeCents={household.incomeCents} />
        </figure>
      </section>
    </>
  );
}
