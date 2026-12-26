// The cross-enrollment summary of the tax credits and benefits screening: every benefits program the one tax site
// visit checks, side by side, with the result, what the family does next and where one program's result opens
// another. It runs no rule of its own. Each answer comes from the same program checks the results screen shows
// (snapScreen, medicaidAndChip, wic, liheap, schoolMeals, summerEbt and tanf), run on the same intake answers, and
// a check the taxpayer did not consent to stays unchecked. The links between programs are the federal ones:
// - Once the family gets SNAP, a child gets free school meals with no application (42 U.S.C. 1758(b)(4), 7 CFR 245.6).
// - Once the family gets SNAP, or the child is certified for school meals, the child is enrolled in Summer EBT (7 CFR 292.2).
// - Getting SNAP or Medicaid meets WIC's income test (7 CFR 246.7(d)(2)(vi)); the WIC clinic still checks nutrition risk.
// Each link holds once the family gets the first program, so the words say "once": a likely result is not enrollment.
// - Getting SNAP meets the federal LIHEAP limits (42 U.S.C. 8624(b)(2)(A)).
// tests/tools-cross-enrollment.test.mjs checks it.
import { someOf, someOfPeople } from './households-by-program.js';
import { medicaidAndChip } from './medicaid-and-chip.js';
import { schoolMeals, summerEbt } from './school-meals-and-summer-ebt.js';
import { tanf } from './tanf.js';
import { liheap, wic } from './wic-and-liheap.js';

/** The programs in the order the results screen shows their checks, with the consent each check rests on. */
export const PROGRAMS = [
  { id: 'snap', program: 'SNAP food benefits' },
  { id: 'medicaidAndChip', program: 'Medicaid and CHIP health coverage' },
  { id: 'wic', program: 'WIC nutrition help' },
  { id: 'liheap', program: 'LIHEAP help with energy bills' },
  { id: 'schoolMeals', program: 'Free or reduced price school meals' },
  { id: 'summerEbt', program: 'Summer EBT food money for children' },
  { id: 'tanf', program: 'TANF cash assistance' },
];

/** The federal links between programs, each with the law behind it. */
export const LINK_SOURCES = {
  schoolMeals: { label: '42 U.S.C. 1758(b)(4)', url: 'https://www.govinfo.gov/link/uscode/42/1758', detail: 'direct certification for school meals' },
  summerEbt: { label: '7 CFR 292.2', url: 'https://www.ecfr.gov/current/title-7/section-292.2', detail: 'streamlined certification for Summer EBT' },
  wic: { label: '7 CFR 246.7(d)(2)(vi)', url: 'https://www.ecfr.gov/current/title-7/section-246.7#p-246.7(d)(2)(vi)', detail: 'adjunctive income eligibility for WIC' },
  liheap: { label: '42 U.S.C. 8624(b)(2)(A)', url: 'https://www.govinfo.gov/link/uscode/42/8624', detail: 'categorical eligibility for LIHEAP' },
};

const MONEY = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const dollars = (cents) => MONEY.format(Math.round(cents / 100));
const lowerFirst = (words) => `${words.charAt(0).toLowerCase()}${words.slice(1)}`;
const plural = (count, one, many) => (count === 1 ? one : many);

/**
 * Which result enrolls a child in Summer EBT with no application: SNAP, or the child's certification for free or
 * reduced price school meals (7 CFR 292.2), or null when neither does.
 */
function streamlinedWords(streamlined, snapKeys) {
  if (streamlined.length === 0) return null;
  return streamlined.some((person) => snapKeys?.includes(person.key))
    ? 'Once the family gets SNAP, the child is enrolled with no application.'
    : 'Once the school certifies the child for free or reduced price meals, the child is enrolled with no application.';
}

/** The reason for a "can't tell" in the summary; the program's own section below gives the exact one. */
const CANT_TELL = 'see the check below for what is missing';

/** A row for a program that was not checked, and why. */
function unchecked(id, outcome, answer, nextStep) {
  return { id, outcome, answer, nextStep, opensFrom: null };
}

/**
 * The people a result names, by name when it is one or two people from the household step, such as "Maya, age 4", or else the
 * counted words. The taxpayer and spouse keep the counted words, since their labels read "The filer".
 */
const namedOr = (people, counted) => (people.length > 0 && people.length <= 2 && people.every((person) => person.label && person.key?.startsWith('person-'))
  ? people.map((person) => person.label).join(' and ')
  : counted);
/** Who may get WIC, by name when it is one or two people. */
const wicAnswer = (likely, served) => namedOr(likely, `${someOfPeople(likely.length, served)} WIC serves`);

/** The Medicaid and CHIP answer where a program covers a pregnancy that Medicaid leaves out for income or for immigration status. It reads on after "May qualify:". */
function pregnancyAnswer(program, turnsOnStatus, likely, inPregnancy, people) {
  const covered = someOfPeople(inPregnancy, people);
  if (turnsOnStatus) return likely > 0 ? `${someOfPeople(likely, people)}, and ${program.name} may cover the pregnancy` : `Medicaid turns on immigration status, and ${program.name} may cover ${covered}`;
  if (likely === 0) return `the family's income is over the Medicaid limit, but ${program.name} may cover ${covered}`;
  if (program.onlyWith === null) return someOfPeople(likely, people);
  return likely === inPregnancy ? `${someOfPeople(likely, people)}, if they have ${program.onlyWith}` : `${someOfPeople(likely, people)}, counting the pregnancy only with ${program.onlyWith}`;
}

/**
 * Every program the visit checks, with its outcome: 'likely', 'not_likely', 'cant_tell', 'not_consented',
 * 'needs_place' or 'not_held' (a program the screen holds no rules for in that jurisdiction). A check runs only on a consent to use that names it, exactly as the results screen's checks do.
 *
 * @param {{
 *   input: import('./households-by-program.js').ScreeningIncome | null,
 *   who: import('./household.js').HouseholdEvaluation | null,
 *   jurisdiction: string,
 *   county: string,
 *   uses: Record<string, boolean> | null,
 *   snap: { likely: boolean, notLikely: { answer: string, nextStep: string } | null, benefitCents: number, otherIncome: boolean, expeditedDays: number | null, memberKeys: string[], noncitizen?: boolean },
 *   referralAgency: string | null,
 * }} visit
 */
export function crossEnrollment({ input, who, jurisdiction, county, uses, snap, referralAgency }) {
  const consented = (id) => uses?.[id] === true;
  const placed = input !== null && who !== null && jurisdiction !== '';
  // The other checks count SNAP as known only when wages are all the income and no member may be an ineligible
  // non-citizen (7 CFR 273.4, 273.11(c)), as the results screen's checks do.
  const snapCounts = snap.likely && !snap.otherIncome && !snap.noncitizen;
  const snapKnown = consented('snap') ? { snapKeys: snapCounts ? snap.memberKeys : [] } : { snapKeys: null };
  const referred = (program) => (referralAgency ? `Referral ready for ${referralAgency}, on the signed consent to disclose.` : `The household applies with the ${program} agency where they live.`);
  const medicaidPeople = consented('medicaidAndChip') && placed ? medicaidAndChip(input, who, jurisdiction).people : null;

  const rows = PROGRAMS.map(({ id, program }) => {
    if (!consented(id)) return { program, ...unchecked(id, 'not_consented', 'the taxpayer did not sign for this check', 'The taxpayer can sign a consent to use for this check.') };
    if (id !== 'snap' && !placed) return { program, ...unchecked(id, 'needs_place', 'the intake does not say where the household lives', 'Add where the household lives on the household step.') };
    return { program, ...rowFor(id) };
  });

  function rowFor(id) {
    if (id === 'snap') {
      if (snap.noncitizen) return { id, outcome: 'cant_tell', answer: 'a member may not be an eligible non-citizen, which changes who and what SNAP counts', nextStep: referred('SNAP'), opensFrom: null };
      if (!snap.likely) return unchecked(id, 'not_likely', snap.notLikely.answer, snap.notLikely.nextStep);
      const amount = `${snap.otherIncome ? 'on wages alone, about' : 'about'} ${dollars(snap.benefitCents)} a month`;
      const fast = snap.expeditedDays ? `, possibly within ${snap.expeditedDays} days` : '';
      return { id, outcome: snap.otherIncome ? 'cant_tell' : 'likely', answer: `${amount}${fast}`, nextStep: referred('SNAP'), opensFrom: null };
    }
    if (id === 'medicaidAndChip') {
      const likely = medicaidPeople.filter((person) => person.result === 'medicaid' || person.result === 'chip').length;
      const cantTell = medicaidPeople.filter((person) => person.result === 'cant_tell').length;
      // An adult over the Medicaid limit whom the jurisdiction's Basic Health Program may cover still has somewhere to apply.
      const others = medicaidPeople.filter((person) => person.otherProgram);
      const other = others[0]?.otherProgram ?? null;
      const otherWho = someOfPeople(others.length, medicaidPeople.length);
      const applyForOther = other && `Apply for ${other.name} at ${other.applyAt}.`;
      // CHIP over the Medicaid limit in pregnancy is a program with its own name and place to apply, and it turns on other
      // insurance, which the intake does not ask.
      const inPregnancy = medicaidPeople.filter((person) => person.pregnancyProgram);
      const pregnancy = inPregnancy[0]?.pregnancyProgram ?? null;
      if (pregnancy) {
        // A program for an open status question stands beside Medicaid, which that person may still get.
        const statusOpen = pregnancy.statusRule !== undefined;
        // Income over every Medicaid limit rules Medicaid out for that person before status does.
        const turnsOnStatus = statusOpen && !inPregnancy.every((person) => person.overMedicaid);
        const turnsOnInsurance = pregnancy.onlyWith !== null || (statusOpen && pregnancy.insuranceRule !== null);
        const apply = `Apply for ${pregnancy.name} at ${pregnancy.applyAt}`;
        // When everyone the answer counts rests on that program, the family needs no second place to apply.
        const onlyThis = !turnsOnStatus && medicaidPeople.every((person) => person.pregnancyProgram || (statusOpen ? person.result === 'not_likely' : person.result !== 'medicaid' && person.result !== 'chip'));
        const note = pregnancy.statusNote ? ` ${pregnancy.statusNote.short}` : '';
        const forFamily = `${apply}.${turnsOnInsurance ? ' Say what other health insurance you have.' : ''}${note}`;
        const forVolunteer = `${apply}.${turnsOnInsurance ? ' The application asks about other health insurance.' : ''}${note}`;
        const referral = onlyThis && !referralAgency ? '' : `${referred('Medicaid')} `;
        return {
          id, outcome: likely > 0 ? 'likely' : 'cant_tell', opensFrom: null,
          answer: pregnancyAnswer(pregnancy, turnsOnStatus, likely, inPregnancy.length, medicaidPeople.length),
          nextStep: referral ? `${referral}For the pregnancy: ${lowerFirst(forVolunteer)}` : forVolunteer,
          plan: onlyThis ? forFamily : `${PLAN_STEPS.medicaidAndChip} For the pregnancy, ${lowerFirst(forFamily)}`,
        };
      }
      if (likely > 0) {
        return {
          id, outcome: 'likely', answer: `${someOfPeople(likely, medicaidPeople.length)}${other ? `, and ${other.name} may cover ${otherWho}` : ''}`,
          nextStep: `${referred('Medicaid')}${other ? ` For an adult over the Medicaid limit: ${lowerFirst(applyForOther)}` : ''}`, opensFrom: null,
          ...(other ? { plan: `${PLAN_STEPS.medicaidAndChip} For an adult over the Medicaid limit, apply for ${other.name} at ${other.applyAt}.` } : {}),
        };
      }
      if (other) return { id, outcome: 'cant_tell', answer: `income is over the Medicaid limit, but ${other.name} may cover ${otherWho}`, nextStep: applyForOther, opensFrom: null, plan: applyForOther };
      return unchecked(id, cantTell > 0 ? 'cant_tell' : 'not_likely', cantTell > 0 ? CANT_TELL : 'no one fits a group with income under its limit', 'The Medicaid agency decides.');
    }
    if (id === 'wic') {
      const medicaidKeys = medicaidPeople ? medicaidPeople.filter((person) => person.result === 'medicaid').map((person) => person.key) : null;
      const result = wic(input, who, jurisdiction, { snapKeys: snapKnown.snapKeys, medicaidKeys });
      if (result.people.length === 0) return unchecked(id, 'not_likely', 'no one is pregnant, breastfeeding, up to 6 months after a pregnancy ended, an infant or a child under 5', 'Nothing to do now. A pregnancy or a new baby changes this.');
      const likely = result.people.filter((person) => person.result === 'wic');
      const through = likely.filter((person) => snapKnown.snapKeys?.includes(person.key) || medicaidKeys?.includes(person.key));
      if (likely.length === 0) {
        const cantTell = result.people.some((person) => person.result === 'cant_tell');
        return unchecked(id, cantTell ? 'cant_tell' : 'not_likely', cantTell ? CANT_TELL : 'family income is over the WIC limit', 'The WIC clinic decides.');
      }
      const programs = [...new Set(through.map((person) => (snapKnown.snapKeys?.includes(person.key) ? 'SNAP' : 'Medicaid')))].join(' or ');
      return {
        id,
        outcome: 'likely',
        answer: wicAnswer(likely, result.people.length),
        nextStep: 'The family contacts the WIC clinic, which checks nutrition risk and decides.',
        opensFrom: through.length > 0 ? `Once they get ${programs}, that meets WIC's income test.` : null,
      };
    }
    if (id === 'liheap') {
      const result = liheap(input, who, jurisdiction, consented('snap') ? snapCounts : null);
      const answers = { within: 'within the federal income limit', through_snap: 'within the federal limits through SNAP', not_likely: 'over the federal income limit', cant_tell: CANT_TELL };
      const outcome = { within: 'likely', through_snap: 'likely', not_likely: 'not_likely', cant_tell: 'cant_tell' }[result.result];
      return {
        id, outcome, answer: answers[result.result],
        nextStep: outcome === 'not_likely' ? 'The LIHEAP agency decides.' : 'The household applies with the LIHEAP agency where they live, which sets its own limits.',
        opensFrom: result.result === 'through_snap' ? 'Once someone gets SNAP, the household meets the federal LIHEAP limits.' : null,
      };
    }
    if (id === 'schoolMeals') {
      const result = schoolMeals(input, who, jurisdiction, snapKnown);
      if (result.people.length === 0) return unchecked(id, 'not_likely', 'no child goes to a school that serves meals', 'Nothing to do now.');
      const likely = result.people.filter((person) => person.result === 'free' || person.result === 'reduced-price');
      const direct = likely.filter((person) => person.certification === 'required');
      if (likely.length === 0) {
        const cantTell = result.people.some((person) => person.result === 'cant_tell');
        return unchecked(id, cantTell ? 'cant_tell' : 'not_likely', cantTell ? CANT_TELL : 'family income is over the reduced price limit', 'The school district decides.');
      }
      return {
        id,
        outcome: 'likely',
        answer: `${namedOr(likely, someOf(likely.length, result.people.length, plural(result.people.length, 'child checked', 'children checked')))}, for ${likely.every((person) => person.result === 'free') ? 'free' : 'free or reduced price'} meals`,
        nextStep: direct.length === likely.length ? 'No application once the family gets SNAP: the school district certifies from SNAP records.' : 'The family fills out the school meals application.',
        opensFrom: direct.length > 0 ? 'Once the family gets SNAP, the child gets free meals with no application.' : null,
      };
    }
    if (id === 'summerEbt') {
      const result = summerEbt(input, who, jurisdiction, snapKnown);
      if (result.people.length === 0) return unchecked(id, 'not_likely', 'no child of school age to check', 'Nothing to do now.');
      const likely = result.people.filter((person) => person.result === 'eligible');
      const streamlined = likely.filter((person) => person.streamlined);
      if (likely.length === 0) {
        const cantTell = result.people.some((person) => person.result === 'cant_tell');
        return unchecked(id, cantTell ? 'cant_tell' : 'not_likely', cantTell ? CANT_TELL : 'family income is over the limit', `${result.jurisdiction.name}'s agency decides.`);
      }
      return {
        id,
        outcome: 'likely',
        answer: `${namedOr(likely, someOf(likely.length, result.people.length, plural(result.people.length, 'child checked', 'children checked')))}, for summer ${result.summer}`,
        nextStep: `${result.jurisdiction.name}'s agency decides whether it takes part. ${streamlined.length === likely.length ? 'No application where it does.' : 'The family applies where it does.'}`,
        opensFrom: streamlinedWords(streamlined, snapKnown.snapKeys),
      };
    }
    const result = tanf(input, who, jurisdiction, county);
    const answers = {
      may_be_eligible: 'within the limits', only_if_recent: 'only if the family got TANF in the last 4 months', not_likely: 'family income is over the limits',
      cant_tell: CANT_TELL, no_minor_child: 'no child or pregnant woman in the family', needs_county: 'the intake gives no county', not_held: 'this tool does not have the TANF income limits for this jurisdiction yet',
    };
    const outcome = { may_be_eligible: 'likely', only_if_recent: 'cant_tell', not_likely: 'not_likely', no_minor_child: 'not_likely', not_held: 'not_held' }[result.result] ?? 'cant_tell';
    const grant = result.result === 'may_be_eligible' && result.maximumGrantCents !== null ? `, a grant of up to ${dollars(result.maximumGrantCents)} a month` : '';
    const nextStep = { likely: referred('TANF'), not_held: 'The household can ask the TANF agency where they live.' }[outcome] ?? 'The TANF agency decides.';
    return { id, outcome, answer: `${answers[result.result]}${grant}`, nextStep, opensFrom: null };
  }

  const count = (outcome) => rows.filter((row) => row.outcome === outcome).length;
  const checked = rows.filter((row) => !['not_consented', 'needs_place', 'not_held'].includes(row.outcome)).length;
  return {
    rows,
    checked,
    consented: rows.filter((row) => row.outcome !== 'not_consented').length,
    likely: count('likely'),
    cantTell: count('cant_tell'),
    links: rows.filter((row) => row.opensFrom !== null).map((row) => ({ id: row.id, program: row.program, words: row.opensFrom, source: LINK_SOURCES[row.id] })),
  };
}

/** What the family's plan tells the family to do for each program, in words for the family to read at home. */
const PLAN_STEPS = {
  snap: 'Apply at the SNAP office where you live.',
  medicaidAndChip: 'Apply at the Medicaid office where you live or at HealthCare.gov.',
  wic: 'Call the WIC clinic where you live and ask for a visit.',
  liheap: 'Apply at the LIHEAP (energy help) office where you live.',
  schoolMeals: "Fill out the school meals form from your child's school.",
  summerEbt: 'If Summer EBT runs where you live, apply with the office that runs it.',
  tanf: 'Apply at the TANF (cash help) office where you live.',
};
/** The same step when another program's result does the work, so the family fills out no application. */
const PLAN_STEPS_WITH_NO_APPLICATION = {
  schoolMeals: 'Once you get SNAP, your child gets free school meals. You do not need to apply.',
  summerEbt: 'If Summer EBT runs where you live, your child is signed up once you get SNAP or free or reduced price school meals.',
};
export const needsNoApplication = (row) => row.nextStep.includes('No application');
export const planStep = (row) => row.plan ?? ((needsNoApplication(row) && PLAN_STEPS_WITH_NO_APPLICATION[row.id]) || PLAN_STEPS[row.id]);

/** The line over the summary: how many programs the one visit checked and how many the family may get. */
export function summaryLead({ checked, consented, likely, cantTell }, total = PROGRAMS.length) {
  if (consented === 0) return 'No benefits checks ran because the taxpayer did not consent to the site using return information for them. The tax return still goes ahead.';
  if (checked === 0) return 'The taxpayer signed a consent to use, but none of the selected checks could run. Each row explains why.';
  const may = likely === 0 ? 'none looks likely' : `the family may qualify for ${likely}`;
  const unsure = cantTell > 0 ? `, and the screen can't tell yet for ${cantTell}` : '';
  return `The intake checked ${checked} of ${total} benefits ${plural(total, 'program', 'programs')}: ${may}${unsure}.`;
}
