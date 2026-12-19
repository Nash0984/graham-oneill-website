// The offline copy of the form checker: one HTML file with its styles inside and no script, so it opens from a
// download with no network and no browser storage. Each check is a question with its answers as boxes a visitor
// can tick against the form in front of them, and the model form is plain HTML fields to type into and print. The site build writes it to OFFLINE_FILE.
import {
  AUDIENCES,
  CHECKED_ON,
  GLOSSARY,
  CHECKS,
  MODEL_FORM,
  SOURCES,
  STATUS_LABELS,
  VERDICTS,
  longDate,
  LETTER,
  NEED_FORM,
  PROGRAMS,
  buildLetter,
  medicaidCitation,
  needCitation,
  ruleCitation,
  rulingCitation,
  type Check,
  type Link,
  type Verdict,
} from './form-checker.ts';

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
// Matches any one of the five HTML-special characters: in "Tom & <b>", it matches "&", "<" and ">";
// plain text such as "Rule 273.24" has no match. Tester: https://regex101.com/?regex=%5B%26%3C%3E%22%27%5D&testString=Tom%20%26%20%3Cb%3E
const escape = (text: string) => text.replace(/[&<>"']/g, (character) => ESCAPES[character]);
const link = ({ label, url }: Link) => `<a href="${escape(url)}">${escape(label)}</a>`;
const status = (value: Verdict) => `<span class="status status-${value}">${escape(STATUS_LABELS[value])}</span>`;

const STYLES = `
:root { color-scheme: light dark; --bg: #f0f0ec; --surface: #fff; --text: #2e2e2a; --muted: #5d5d52; --rule: #cac9c0; --link: #633a32; --focus: #005ea2;
  --follows: #446443; --asks-more: #914734; --leaves-out: #6b5947; --mixed: #37493b; }
@media (prefers-color-scheme: dark) {
  :root { --bg: #1b1b18; --surface: #262622; --text: #f0f0ec; --muted: #cac9c0; --rule: #5d5d52; --link: #f7bca2; --focus: #73b3e7;
    --follows: #b7d4b4; --asks-more: #f3966d; --leaves-out: #e6c690; --mixed: #c5d8c8; }
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font: 1.0625rem/1.55 "Source Sans 3", "Segoe UI", system-ui, sans-serif; }
main { width: min(100% - 2rem, 62rem); margin: 0 auto; padding: 1.5rem 0 3rem; }
/* Same type families as grahamoneill.com; with no internet the file falls back to Georgia and the system sans. */
h1, h2, h3 { font-family: "Source Serif 4", Georgia, serif; font-weight: 600; line-height: 1.2; }
a { color: var(--link); text-underline-offset: .2em; overflow-wrap: anywhere; }
:focus-visible { outline: 3px solid var(--focus); outline-offset: 3px; }
.questions div { padding: .6rem 0; border-top: 1px solid var(--rule); }
.check { margin: 1.5rem 0; padding-top: 1rem; border-top: 2px solid var(--text); }
.check h3 { margin: 0 0 .3rem; font-size: 1.2rem; }
.hint, .rule-words { color: var(--muted); }
.check fieldset { margin: .5rem 0; padding: 0; border: 0; }
.check legend { font-weight: 700; }
.answers, .key { margin: .3rem 0; padding: 0; list-style: none; }
.answers li { display: flex; flex-wrap: wrap; align-items: center; gap: .25rem 1rem; min-height: 44px; border-bottom: 1px solid var(--rule); }
.answers label { display: inline-flex; gap: .5rem; align-items: center; }
.answers input { width: 1.25rem; height: 1.25rem; flex: none; accent-color: var(--text); }
.key { display: flex; flex-wrap: wrap; gap: .5rem; }
small { color: var(--muted); }
dt { font-weight: 700; } dd { margin: 0 0 .5rem; }
.notice { padding: .6rem 0; border-top: 1px solid var(--rule); border-bottom: 1px solid var(--rule); }
.status { display: inline-block; padding: .05rem .5rem; border: 2px solid currentColor; border-radius: 999px; font-weight: 700; font-size: .9rem; white-space: nowrap; }
.status-follows { color: var(--follows); } .status-asks-more { color: var(--asks-more); } .status-leaves-out { color: var(--leaves-out); border-style: dashed; } .status-mixed { color: var(--mixed); border-style: dotted; } .status-unsure { color: var(--muted); border-style: double; border-width: 3px; }
details { margin: .75rem 0; padding: .25rem 0; border-top: 1px solid var(--rule); border-bottom: 1px solid var(--rule); }
summary { display: list-item; min-height: 44px; padding: .6rem 0; cursor: pointer; font-weight: 700; }
.model { margin-top: 1rem; padding: 1rem 0; border-top: 6px solid var(--text); border-bottom: 2px solid var(--text); }
.model h2 { margin-top: 0; }
.model fieldset { margin: .9rem 0; padding: 0; border: 0; }
.model legend { font-weight: 700; padding: 0; }
.model label { display: block; margin: .3rem 0; }
.model input[type="text"], .model textarea { width: 100%; min-height: 44px; padding: .4rem; font: inherit; color: var(--text); background: var(--bg); border: 1px solid var(--muted); }
.model .line { display: block; min-height: 2rem; border-bottom: 1px solid var(--text); }
.model .two { display: grid; gap: .5rem 1rem; }
@media (min-width: 40em) { .model .two { grid-template-columns: 1fr 1fr; } }
.choices label { display: inline-flex; gap: .35rem; align-items: center; min-height: 44px; margin-right: 1rem; }
/* Same check and radio size as the web page: 20px boxes in rows at least 44px tall. */
.model input[type="radio"], .model input[type="checkbox"] { width: 1.25rem; height: 1.25rem; flex: none; accent-color: var(--text); }
.model fieldset > label:has(> input[type="radio"], > input[type="checkbox"]) { display: flex; gap: .5rem; align-items: center; min-height: 44px; margin: 0; }
@media print {
  :root { color-scheme: light; --bg: #fff; --surface: #fff; --text: #000; --muted: #000; --rule: #000; }
  body { background: #fff; color: #000; font-size: 9pt; line-height: 1.25; }
  main > :not(.model) { display: none; }
  main { width: 100%; padding: 0; }
  .model { margin: 0; padding: 0; border: 0; }
  .model fieldset { margin: .35rem 0; padding: .2rem .5rem; }
  .model input[type="text"], .model textarea { min-height: 0; border: 0; border-bottom: 1px solid #000; background: #fff; color: #000; }
  .choices label, .model label { min-height: 0; margin: .1rem 0; }
  .model fieldset > label:has(> input[type="radio"], > input[type="checkbox"]) { min-height: 0; margin: .1rem 0; }
  .model input[type="radio"], .model input[type="checkbox"] { width: auto; height: auto; }
  .model fieldset:nth-of-type(3) { columns: 2; }
  .no-print { display: none; }
  @page { size: letter; margin: .5in; }
}`;

function checkSection(check: Check) {
  const answers = check.ask.answers.map((answer) => {
    const result = answer.status ? status(answer.status) : answer.required ? '' : '<small>No change to the result</small>';
    return `<li><label><input type="${check.ask.type === 'radio' ? 'radio' : 'checkbox'}" name="${escape(check.id)}" value="${escape(answer.id)}"> ${escape(answer.label)}</label> ${result}</li>`;
  }).join('\n');
  const required = check.ask.answers.filter((answer) => answer.required).length;
  const signerNote = check.ask.type === 'checkbox'
    ? `<p>If the form names all ${required} kinds of signer the rule lists, the result is ${status('follows')}. If it leaves any of them off, the result is ${status('leaves-out')}.</p>`
    : '';
  return `<section class="check" id="check-${escape(check.id)}" aria-labelledby="question-${escape(check.id)}">
<h3 id="question-${escape(check.id)}">${escape(check.ask.question)}</h3>
<p class="hint">${escape(check.ask.hint)}</p>
<fieldset><legend>${escape(check.name)}: what the form says</legend>
<ul class="answers">
${answers}
</ul></fieldset>
${signerNote}
<p><strong>What the rule says.</strong> ${escape(check.plain)}</p>
<p class="rule-words">From the ${escape(PROGRAMS[check.programs[0]].name)} rule: ${escape(check.rule)} (${link(ruleCitation(check))})</p>${rulingNote(check)}${medicaidRule(check)}
</section>`;
}

/** A court ruling that changed the rule's text, with a link to the order. */
function rulingNote(check: Check) {
  const citation = rulingCitation(check);
  if (!check.ruling || !citation) return '';
  return `\n<p>${escape(check.ruling.text)} (${link(citation)})</p>`;
}

/** The Medicaid wording of a check that serves both programs. */
function medicaidRule(check: Check) {
  const citation = medicaidCitation(check);
  if (!check.medicaid || !citation) return '';
  return `\n<p>${escape(check.medicaid.plain)}</p>\n<p class="rule-words">From the Medicaid rule: ${escape(check.medicaid.rule)} (${link(citation)})</p>`;
}

function modelForm() {
  const durations = MODEL_FORM.durations.map((label) => `<label><input type="radio" name="how-long" value="${escape(label)}"> ${escape(label)}</label>`).join('');
  const frail = MODEL_FORM.frailCategories.map((label) => `<label><input type="checkbox" name="medicaid"> ${escape(label)}</label>`).join('');
  const signers = MODEL_FORM.signers.map((label) => `<label><input type="radio" name="signer" value="${escape(label)}"> ${escape(label)}</label>`).join('');
  return `<section class="model" aria-labelledby="model-title">
<h2 id="model-title">${escape(MODEL_FORM.title)}</h2>
<p><strong>${escape(MODEL_FORM.note)}</strong></p>
<div class="two">
<label>Person's name <input type="text" name="person" autocomplete="off"></label>
<label>Case number, if known <input type="text" name="case" autocomplete="off"></label>
</div>
<fieldset class="choices"><legend>${escape(MODEL_FORM.question)}</legend>
<label><input type="radio" name="answer" value="yes"> Yes</label><label><input type="radio" name="answer" value="no"> No</label></fieldset>
<fieldset class="choices"><legend>If yes, for how long?</legend>${durations}</fieldset>
<label>Condition or limits (optional). ${escape(MODEL_FORM.conditionHint)}<textarea name="condition" rows="2"></textarea></label>
<fieldset><legend>Medicaid (optional). ${escape(MODEL_FORM.frailQuestion)}</legend>${frail}</fieldset>
<fieldset><legend>Who is signing? Pick one.</legend>${signers}
<label>Other medical staff the agency accepts <input type="text" name="other-signer" autocomplete="off"></label></fieldset>
<div class="two">
<label>Name <input type="text" name="signer-name" autocomplete="off"></label>
<label>Title and organization <input type="text" name="signer-title" autocomplete="off"></label>
<label>Phone <input type="text" name="signer-phone" autocomplete="off"></label>
<label>Date <input type="text" name="signer-date" autocomplete="off"></label>
</div>
<p>Signature <span class="line" aria-hidden="true"></span></p>
<p>${escape(MODEL_FORM.otherWays)} Based on ${escape(SOURCES.rule.label)}(c)(2) and (l).</p>
</section>`;
}

/** The page section each way in points to, where it is not the name itself. */
const ANCHORS: Record<string, string> = { need: 'need-form' };

function needForm() {
  const items = NEED_FORM.items.map((item) => {
    const programs = item.programs.map((program) => PROGRAMS[program].name).join(' and ');
    const cites = item.cites.map((cite) => link(needCitation(cite))).join(', ');
    return `<li><strong>${escape(item.label)}</strong> (${escape(programs)}). ${escape(item.note)} (${cites})</li>`;
  }).join('\n');
  return `<h2 id="need-form">${escape(NEED_FORM.title)}</h2>
<p>${escape(NEED_FORM.intro)}</p>
<ul class="need-list">
${items}
</ul>
<p>${escape(NEED_FORM.none)}</p>
<p>${escape(NEED_FORM.ask)}</p>`;
}

// The shared letter intro says "Fill it in here", which is true on the page. This file has no script and no fields,
// so its letter is printed and filled in by hand.
const OFFLINE_LETTER_INTRO = LETTER.intro.replace('Fill it in here, then print it.', 'Print it, then fill in the blanks by hand.');

function letterSection() {
  const lines = buildLetter({ name: '', programs: ['snap', 'medicaid'], groups: [], duration: '', note: '' });
  const body = lines.map((line) => `<p>${escape(line)}</p>`).join('\n');
  return `<h2 id="letter">${escape(LETTER.title)}</h2>
<p>${escape(OFFLINE_LETTER_INTRO)} Delete the sentence for a program that does not apply.</p>
<div class="letter">
${body}
<p>Person's name: ________________ Case number, if known: ________________</p>
<p>Signature: ________________ Printed name and title: ________________ Phone: ________________ Date: ________</p>
</div>`;
}

function start() {
  const answers = AUDIENCES.map((audience) => `<div><dt>${escape(audience.who)}</dt><dd>${escape(audience.answer)} <a href="#${escape(ANCHORS[audience.target] ?? audience.target)}">${escape(audience.link)}</a></dd></div>`).join('\n');
  return `<h2>Common questions</h2>
<dl class="questions">
${answers}
</dl>`;
}

function glossary() {
  const terms = GLOSSARY.map((entry) => `<dt>${escape(entry.term)}</dt><dd>${escape(entry.meaning)}${entry.source ? ` (${link(SOURCES[entry.source as keyof typeof SOURCES])})` : ''}</dd>`).join('\n');
  return `<details><summary>Words used on this page</summary><dl>
${terms}
</dl></details>`;
}

/** The whole offline page, as one HTML document. */
export function offlinePage() {
  const why = MODEL_FORM.why.map((item) => {
    const source = 'source' in item ? ` (${link(SOURCES[item.source as keyof typeof SOURCES])}${'detail' in item ? ` ${escape(String(item.detail))}` : ''})` : '';
    return `<li><strong>${escape(item.field)}.</strong> ${escape(item.reason)}${source}</li>`;
  }).join('\n');
  const leaveOff = MODEL_FORM.leaveOff.map((item) => `<li>${escape(item)}</li>`).join('\n');
  const key = VERDICTS.map((value) => `<li>${status(value)}</li>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Medical exemption form checker | Graham O'Neill</title>
<meta name="description" content="See whether a person needs a SNAP or Medicaid medical exemption form, check a form against the federal work rules, and print a model form. Works offline.">
<style>${STYLES}</style>
</head>
<body>
<main>
<h1>Medical exemption form checker</h1>
<p>Have a SNAP or Medicaid medical exemption form in front of you? Check it against the federal rules: ${link({ label: `${SOURCES.rule.label}(c)(2) and (l)`, url: SOURCES.rule.url })} for SNAP, and ${link({ label: SOURCES.frailRule.label, url: SOURCES.frailRule.url })} and ${link({ label: SOURCES.medicaidVerify.label, url: SOURCES.medicaidVerify.url })} for Medicaid, as changed by ${link(SOURCES.frailRuling)}. It helps the person asked for the form, the provider asked to sign it, caseworkers, and outreach and agency staff. It shows the least paperwork the federal rules require, so no one fills in more than that.</p>
<p class="notice">The rules were read on their official pages on ${escape(longDate(CHECKED_ON))}. These are the federal rules, the least any form can ask for. States and some counties run SNAP and Medicaid. They can ask for more. Check with the agency that gave you the form. This copy works offline and was saved from grahamoneill.com/tools/medical-exemption-form-checker.</p>
${start()}
<h2 id="check">Check your form</h2>
<p>Answer each question about the form in front of you. Tick the answer that matches it. Each answer shows its result.</p>
<ul class="key" aria-label="The results">${key}</ul>
${CHECKS.map(checkSection).join('\n')}
${needForm()}
${letterSection()}
<h2 id="model-form">See a model form</h2>
<p>This is a model form an agency could use. Agencies decide which forms they take, so ask your worker before you use it. Fill it in here or by hand, then print it with your browser's Print command. Printing prints the form only. Nothing you type is saved or sent.</p>
${modelForm()}
<details>
<summary>Why each field is there</summary>
<ul>
${why}
</ul>
<p>What a form should leave off:</p>
<ul>
${leaveOff}
</ul>
</details>
${glossary()}
</main>
</body>
</html>
`;
}
