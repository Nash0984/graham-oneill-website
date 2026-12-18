"""Lists loaded rules that cover the same thing as a rule qc_platform already installs (same program family,
jurisdiction and topic), so both stay visible and a person can compare them.

    python3 -I scripts/rules-loading/list_overlaps.py QC_RULES_DIR LOADED_RULES_DIR OUT_MD
"""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from safe_paths import checked_path  # noqa: E402

TOPICS = [
    ('gross income limit', r'gross[ _]?income'), ('net income limit', r'net[ _]?income'),
    ('resource limit', r'resource|asset'), ('standard utility allowance', r'standard[ _]utility|\bsua\b'),
    ('heating and cooling allowance', r'heating|hcsua'), ('telephone allowance', r'phone|telephone|\btua\b'),
    ('limited utility allowance', r'limited[ _]utility|\blua\b'),
    ('broad-based categorical eligibility', r'bbce|broad[ _-]?based'), ('maximum allotment', r'max(imum)?[ _]allotment'),
    ('standard deduction', r'standard[ _]deduction'), ('shelter deduction cap', r'shelter'),
    ('minimum benefit', r'minimum[ _]benefit'), ('earned income deduction', r'earned[ _]income[ _](deduction|ded)'),
    ('ABAWD time limit', r'abawd'), ('certification period', r'certification[ _]period'),
    ('Medicaid or CHIP renewal', r'renewal|ex[ _]parte'), ('poverty guideline', r'fpl[ _]100|poverty[ _]guideline'),
    ('maximum credit', r'eitc.*max|max.*credit'), ('phase-out', r'phase[ _-]?out'),
    ('education credit', r'aotc|american opportunity|lifetime learning|\bllc\b'),
    ('QC sampling or review', r'qc[ _.]|quality control'), ('expedited service', r'expedited'),
    ('dependent care deduction', r'dependent[ _]care'), ('medical deduction', r'medical'),
]
FAMILY = {'SNAP': 'SNAP', 'SNAP-QC': 'SNAP', 'Medicaid': 'Medicaid', 'CHIP': 'CHIP', 'EITC': 'EITC',
          'Earned Income Tax Credit': 'EITC', 'education_credit': 'Education credits', 'aotc': 'Education credits',
          'llc': 'Education credits', 'American Opportunity Tax Credit': 'Education credits',
          'Lifetime Learning Credit': 'Education credits', 'Tax Credits': 'Education credits'}


def rules(folder):
    out = []
    for f in sorted(Path(folder).glob('*.json')):
        data = json.loads(f.read_text())
        for r in data.get('rules', []) if isinstance(data, dict) else []:
            out.append((f.name, r))
    return out


def topics(r):
    text = ' '.join(str(r.get(k, '')) for k in ('id', 'title')).lower()
    return {name for name, pat in TOPICS if re.search(pat, text)}


def main():
    qc, loaded, out = rules(checked_path(sys.argv[1])), rules(checked_path(sys.argv[2])), checked_path(sys.argv[3])
    index = {}
    for f, r in qc:
        fam = FAMILY.get(r['program'])
        for t in topics(r):
            index.setdefault((fam, r['jurisdiction'], t), []).append((f, r))
    pairs = []
    for f, r in loaded:
        fam = FAMILY.get(r['program'])
        if not fam:
            continue
        for t in sorted(topics(r)):
            for qf, q in index.get((fam, r['jurisdiction'], t), []):
                pairs.append((fam, r['jurisdiction'], t, r, f, q, qf))
    groups = {}
    for p in pairs:
        groups.setdefault((p[0], p[1], p[2]), []).append(p)
    lines = ['# Loaded rules that cover the same thing as a qc_platform rule', '',
             'Both rules in each pair stay in the engine. Pairs are matched by program family, jurisdiction and topic',
             '(words in the rule id and title), so a pair says the two rules are about the same thing, not that they disagree.', '',
             f'{len(groups)} topics in {len({(g[0], g[1]) for g in groups})} program and jurisdiction pairs; {len(pairs)} rule pairs.', '',
             '| Program | Jurisdiction | Topic | Loaded rules | qc_platform rules |', '|---|---|---|---|---|']
    for (fam, j, t), ps in sorted(groups.items()):
        loaded_ids = sorted({p[3]['id'] for p in ps})
        qc_ids = sorted({p[5]['id'] for p in ps})
        show = lambda ids: ', '.join(f'`{i}`' for i in ids[:6]) + (f' and {len(ids) - 6} more' if len(ids) > 6 else '')
        lines.append(f'| {fam} | {j} | {t} | {show(loaded_ids)} | {show(qc_ids)} |')
    out.write_text('\n'.join(lines) + '\n', encoding='ascii')
    print(len(groups), 'topics', len(pairs), 'pairs')


if __name__ == '__main__':
    main()


def list_conflicts(loaded_folder, out_md):
    """Rules where two of Graham's rows give different values for the same rule, jurisdiction and start date. The
    later row loads under the same id with .v2, .v3 and so on, so both stay visible."""
    recs = [r for _, r in rules(loaded_folder)]
    by = {(r['id'], r['jurisdiction'], r['effective']['from']): r for r in recs}
    rows = []
    for r in recs:
        m = re.match(r'^(.*)\.v(\d+)$', r['id'])
        if not m:
            continue
        base = by.get((m.group(1), r['jurisdiction'], r['effective']['from']))
        show = lambda x: json.dumps(x.get('value', 'logic rule'))[:60] if x else 'not found'
        rows.append(f"| `{m.group(1)}` | {r['jurisdiction']} | {show(base)} ({base['origin']['repository'][-45:]}, {base['origin']['locator'][:30]}) "
                    f"| {show(r)} ({r['origin']['repository'][-45:]}, {r['origin']['locator'][:30]}) |" if base else
                    f"| `{m.group(1)}` | {r['jurisdiction']} | not found | {show(r)} |")
    lines = ['# Same rule, different values', '',
             f'{len(rows)} rules where two rows give a different value for the same rule, jurisdiction and start date. '
             'Both load; the later row has the same id with .v2 (or .v3 and on).', '',
             '| Rule | Jurisdiction | First row | Other row |', '|---|---|---|---|'] + sorted(rows)
    Path(out_md).write_text('\n'.join(lines).replace('|', '|') + '\n', encoding='ascii')
    print(len(rows), 'conflicts')


if __name__ == '__main__' and len(sys.argv) > 4:
    list_conflicts(checked_path(sys.argv[2]), checked_path(sys.argv[4]))
