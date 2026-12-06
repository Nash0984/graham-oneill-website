"""Puts the official yearly figures into the loaded rules for the federal batch Graham approved on 2026-12-06.

The proof task (2026-12-06) found loaded federal EITC, poverty guideline, SSI and SNAP rules whose figures differ from
the IRS, HHS, SSA and FNS publications. Graham approved this first batch on 2026-12-06 ("Yes" to building the federal
EITC, FPL, SSI and SNAP figures as new dated versions in one PR). The figures and quotes are in
official-yearly-figures-2026-12-06.json, read from the primary sources that day.

Two kinds of change:
1. A rule with no year of its own (the workbook gave no date, so it loaded from October 1, 2025 with no end) becomes a
   chain of dated versions, one per fiscal or calendar year, each with the official figure and quote. The workbook's
   figure stays as the version for the year it belongs to, so past dates keep their figure.
2. A rule already scoped to one year (its id or dates name the year) keeps its dates and takes that year's official
   figure. Its notes keep the workbook's figure.

Run on the rule files in place:
    python3 scripts/rules-loading/official_yearly_figures.py artifacts/personal-portfolio/src/tools/rules-engine/loaded-rules
build_loaded_rules.py calls apply_official_yearly_figures() too, so a rebuild keeps the change. Running twice changes
nothing: a rule that already carries this change is skipped.
"""
from __future__ import annotations

import copy
import json
import math
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from build_loaded_rules import ascii_text, sha256  # noqa: E402

DATA = json.loads((Path(__file__).parent / 'official-yearly-figures-2026-12-06.json').read_text(encoding='utf-8'))
APPROVED_AT = '2026-12-06'
VERIFIED_BY = "Graham O'Neill, approved 2026-12-06 (federal batch of the proof task's differing values)"
REASON = 'Official yearly figure from the primary source, on Graham\'s yes of 2026-12-06 to the federal batch.'
MARK = 'official yearly figures 2026-12-06'

SNAP, FPL, SSI, EITC, CAL = DATA['snap'], DATA['fpl'], DATA['ssi'], DATA['eitc'], DATA['california_caleitc_yctc_max_income']
SNAP_YEARS = ['FY2024', 'FY2025', 'FY2026', 'FY2027']
CHILDREN = {'0': '0', '1': '1', '2': '2', '3': '3_or_more'}


# ---------------------------------------------------------------- sources for one year's figure

def money(n: float) -> str:
    return f'${n:,.2f}' if n != int(n) else f'${int(n):,}'


def pick_quote(quotes: list[str], figure: float | None) -> str:
    """The quote that shows the figure, or else the first quote (the publication's own dating sentence)."""
    if figure is not None:
        want = {f'{figure:,.2f}', f'{int(figure):,}'} if figure == int(figure) else {f'{figure:,.2f}'}
        for q in quotes:
            if any(re.search(r'\$\s?' + re.escape(w) + r'(?![\d,])', q) for w in want):
                return ascii_text(q)
    dated = [q for q in quotes if re.search(r'effective|applicable|taxable years beginning', q, re.I)]
    return ascii_text((dated or quotes)[0])


def snap_source(fy: str, figure: float | None) -> dict:
    y = SNAP[fy]
    q = pick_quote(y['quotes'], figure)
    return {'citation': f'USDA FNS, SNAP {fy} Cost-of-Living Adjustments memo (48 States and DC)', 'snippet': q,
            'snippetHash': sha256(q), 'url': y['url'], 'tier': 0, 'verifiedBy': VERIFIED_BY, 'verifiedAt': APPROVED_AT}


def fpl_source(year: str, figure: float | None) -> dict:
    y = FPL[year]
    q = pick_quote(y['quotes'], figure)
    fr = y['federal_register']
    return {'citation': f'HHS poverty guidelines {year}, {fr["citation"]} ({fr["published"]}), 48 contiguous States and DC',
            'snippet': q, 'snippetHash': sha256(q), 'url': y['url'], 'tier': 0, 'verifiedBy': VERIFIED_BY,
            'verifiedAt': APPROVED_AT}


def ssi_source(year: str, figure: float | None) -> dict:
    y = SSI[year]
    q = pick_quote(y['quotes'], figure)
    return {'citation': f'SSA {year} COLA fact sheet; 20 CFR 416.410 and 416.1112(c)(3)', 'snippet': q,
            'snippetHash': sha256(q), 'url': y['url'], 'tier': 0, 'verifiedBy': VERIFIED_BY, 'verifiedAt': APPROVED_AT}


def eitc_source(year: str, figure: float | None) -> dict:
    y = EITC[year]
    q = pick_quote(y['quotes'], figure)
    return {'citation': f'IRC Sec. 32(b) and (i); {y["source"]}', 'snippet': q, 'snippetHash': sha256(q),
            'url': y['url'], 'tier': 0, 'verifiedBy': VERIFIED_BY, 'verifiedAt': APPROVED_AT}


def cal_source(year: str) -> dict:
    q = ascii_text(CAL[year]['quote'])
    return {'citation': f'Cal. Rev. & Tax. Code Sec. 17052 and 17052.1; FTB CalEITC eligibility page, tax year {year}',
            'snippet': q, 'snippetHash': sha256(q), 'url': CAL['url'], 'tier': 0, 'verifiedBy': VERIFIED_BY,
            'verifiedAt': APPROVED_AT}


def fy_dates(fy: str) -> dict:
    y = int(fy[2:])
    return {'from': f'{y - 1}-10-01', 'to': f'{y}-09-30'}


def cy_dates(year: str) -> dict:
    return {'from': f'{year}-01-01', 'to': f'{year}-12-31'}


# ---------------------------------------------------------------- building the new records

def shown(r: dict) -> str:
    """The workbook's figure, as the notes describe it."""
    if r['kind'] == 'test':
        return 'the figure in its logic'
    v = r.get('value')
    if r.get('unit') == 'cents' and isinstance(v, (int, float)):
        return money(v / 100)
    return json.dumps(v) if not isinstance(v, str) else v


def version(old: dict, dates: dict, source: dict, note: str, value=None, expr=None, title=None) -> dict:
    new = copy.deepcopy(old)
    new['effective'] = dict(dates)
    if value is not None:
        new['value'] = value
    if expr is not None:
        new['expr'] = expr
    if title is not None:
        new['title'] = ascii_text(title)
    new['source'] = source
    new['notes'] = ascii_text(note)
    new.update({'changedBy': "Graham O'Neill", 'changedAt': APPROVED_AT, 'reason': REASON})
    return new


def series(old: dict, years: list[str], dates_of, figure_of, source_of, title_of=None, expr_of=None, value_of=None) -> list[dict]:
    """One dated version a year. The workbook figure is kept in the notes; the version whose year it matches says so."""
    out = []
    was, was_dates = shown(old), json.dumps(old['effective'])
    raw = old.get('value')
    for y in years:
        fig = figure_of(y)
        val = value_of(fig) if value_of else None
        matched = (val is not None and val == raw)
        note = (f'Version for {y}: {money(fig) if isinstance(fig, (int, float)) else fig}. '
                + ('The workbook figure, kept for the year it belongs to. ' if matched else '')
                + f'The workbook row ({MARK}) had {was}, dated {was_dates}; Graham approved the official yearly figures '
                  f'on {APPROVED_AT}. {old.get("notes", "")}')
        out.append(version(old, dates_of(y), source_of(y, fig), note, value=val,
                           expr=expr_of(fig) if expr_of else None, title=title_of(y, fig) if title_of else None))
    return out


def in_place(old: dict, year_label: str, value, source: dict, title: str | None = None, expr=None) -> list[dict] | None:
    if value == old.get('value') and (expr is None or expr == old.get('expr')):
        return None  # the workbook already has the official figure for this year
    note = (f'Changed to the official {year_label} figure ({MARK}); the workbook row had {shown(old)}. '
            f'Graham approved this on {APPROVED_AT}. {old.get("notes", "")}')
    return [version(old, old['effective'], source, note, value=value, expr=expr, title=title)]


def replace_number(expr, old: int, new: int):
    if isinstance(expr, dict):
        return {k: replace_number(v, old, new) for k, v in expr.items()}
    if isinstance(expr, list):
        return [replace_number(v, old, new) for v in expr]
    return new if (isinstance(expr, (int, float)) and not isinstance(expr, bool) and expr == old) else expr


def fpl_year_for(fy: str) -> str:
    """SNAP and its QC tables use the poverty guidelines of the calendar year before the fiscal year ends."""
    return str(int(fy[2:]) - 1)


# ---------------------------------------------------------------- the rules in this batch

def plan(r: dict) -> list[dict] | None:
    i = r['id']
    m = re.fullmatch(r'workbook\.zen_decision_table\.(gross|net)_hh([1-8])\.us', i)
    if m:
        key = 'gross_monthly_income_limit_130' if m[1] == 'gross' else 'net_monthly_income_limit_100'
        n = m[2]
        return series(r, SNAP_YEARS, fy_dates, lambda fy: SNAP[fy][key][n], snap_source, value_of=lambda f: f * 100,
                      title_of=lambda fy, f: f'SNAP {m[1]} monthly income limit, household of {n}, {fy} ({money(f)})')
    m = re.fullmatch(r'workbook\.qc_policy_thresholds\.snap\.std_deduction_cents_hh([1-8])\.us', i)
    if m:
        n = int(m[1])
        size = '1-3' if n <= 3 else ('6+' if n >= 6 else str(n))
        return series(r, SNAP_YEARS, fy_dates, lambda fy: SNAP[fy]['standard_deduction'][size], snap_source,
                      value_of=lambda f: f * 100,
                      title_of=lambda fy, f: f'SNAP standard deduction, household of {n}, {fy} ({money(f)})')
    m = re.fullmatch(r'workbook\.qc_policy_thresholds\.general\.fpl_(100|130|138)_monthly_cents_hh([1-8])\.us', i)
    if m:
        pct, n = int(m[1]), m[2]

        def fig(fy):  # the table's own method: the annual guideline x percent / 12, to the cent
            return round(FPL[fpl_year_for(fy)]['household_size'][n] * pct / 100 / 12, 2)
        return series(r, SNAP_YEARS[1:], fy_dates, fig, lambda fy, f: fpl_source(fpl_year_for(fy), None),
                      value_of=lambda f: int(round(f * 100)),
                      title_of=lambda fy, f: f'{pct}% of the poverty guideline, monthly, household of {n}, {fy} '
                                             f'({fpl_year_for(fy)} guidelines, {money(f)})')
    m = re.fullmatch(r'workbook\.fiscal_year_config\.fy2027\.max_allotment\.hh([1-8])\.us', i)
    if m:
        f = SNAP['FY2027']['maximum_allotment'][m[1]]
        return in_place(r, 'FY2027', f * 100, snap_source('FY2027', f))
    if i in ('workbook.fiscal_year_config.fy2026.snap_additionalpersonallotment.us',
             'workbook.snap_fallback.snap_additional_person_allotment_fallback.us'):
        f = SNAP['FY2026']['maximum_allotment']['each_additional']
        return in_place(r, 'FY2026', f * 100, snap_source('FY2026', f))
    if i == 'workbook.constants.snap_shelter_deduction_cap_monthly.us':
        return series(r, SNAP_YEARS[1:], fy_dates, lambda fy: SNAP[fy]['excess_shelter_deduction_cap'], snap_source,
                      value_of=lambda f: f, title_of=lambda fy, f: f'SNAP excess shelter deduction cap, monthly, {fy} ({money(f)})')
    if i in ('workbook.constants.snap_minimum_benefit.us', 'workbook.constants.snap_minimum_benefit_dollars.us'):
        return series(r, SNAP_YEARS[1:], fy_dates, lambda fy: SNAP[fy]['minimum_benefit_1_2_person'], snap_source,
                      value_of=lambda f: f, title_of=lambda fy, f: f'SNAP minimum benefit, 1 and 2 person households, {fy} ({money(f)})')

    # SSI: amounts change every January.
    ssi_years = ['2024', '2025', '2026']
    simple = {
        'workbook.constants.ssi_individual_benefit_rate.us': ('fbr_individual_monthly', 1, 'SSI federal benefit rate, individual, monthly'),
        'workbook.constants.ssi_couple_benefit_rate.us': ('fbr_couple_monthly', 1, 'SSI federal benefit rate, couple, monthly'),
        'workbook.constants.ssi_student_earned_income_exclusion_monthly.us': ('seie_monthly_limit', 1, 'SSI student earned income exclusion, monthly limit'),
        'workbook.constants.ssi_student_earned_income_exclusion_annual.us': ('seie_annual_limit', 1, 'SSI student earned income exclusion, annual limit'),
        'workbook.qc_policy_thresholds.ssi.fbr_individual_cents.us': ('fbr_individual_monthly', 100, 'SSI federal benefit rate, individual, monthly'),
    }
    if i in simple:
        key, scale, label = simple[i]
        return series(r, ssi_years, cy_dates, lambda y: SSI[y][key], ssi_source, value_of=lambda f: f * scale,
                      title_of=lambda y, f: f'{label}, {y} ({money(f)})')
    m = re.fullmatch(r'workbook\.fiscal_year_config\.fy(2025|2026)\.ssi_federalbenefitrate(couple)?\.us', i)
    if m:
        fy, key = int(m[1]), ('fbr_couple_monthly' if m[2] else 'fbr_individual_monthly')
        before, after = str(fy - 1), str(fy)
        label = 'couple' if m[2] else 'individual'
        note = (f'The workbook row ({MARK}) gave {shown(r)} for all of FY{fy}; SSI amounts change in January, so FY{fy} '
                f'runs {money(SSI[before][key])} for October to December {before} and {money(SSI[after][key])} from '
                f'January {after}. Graham approved the official yearly figures on {APPROVED_AT}. {r.get("notes", "")}')
        return [version(r, {'from': f'{fy - 1}-10-01', 'to': f'{fy - 1}-12-31'}, ssi_source(before, SSI[before][key]), note,
                        value=SSI[before][key] * 100, title=f'SSI federal benefit rate, {label}, FY{fy}, October to December {before}'),
                version(r, {'from': f'{fy}-01-01', 'to': f'{fy}-09-30'}, ssi_source(after, SSI[after][key]), note,
                        value=SSI[after][key] * 100, title=f'SSI federal benefit rate, {label}, FY{fy}, January to September {after}')]
    if i == 'ontology.ssi_federal_fbr_ceiling':
        def expr_of(y):
            e = replace_number(r['expr'], 94300, SSI[y]['fbr_individual_monthly'] * 100)
            return replace_number(e, 141500, SSI[y]['fbr_couple_monthly'] * 100)
        return [version(r, cy_dates(y), ssi_source(y, SSI[y]['fbr_individual_monthly']),
                        f'Version for {y}: ${SSI[y]["fbr_individual_monthly"]} individual, ${SSI[y]["fbr_couple_monthly"]:,} couple. '
                        + ('The workbook figures (2024), kept for that year. ' if y == '2024' else '')
                        + f'Graham approved the official yearly figures on {APPROVED_AT} ({MARK}). {r.get("notes", "")}',
                        expr=expr_of(y),
                        title=f'The federal benefit rate (FBR) is the maximum SSI payment: ${SSI[y]["fbr_individual_monthly"]}/month '
                              f'for an individual and ${SSI[y]["fbr_couple_monthly"]:,}/month for an eligible couple ({y} rates)')
                for y in ssi_years]
    if i == 'ontology.ssi_student_earned_income':
        out = []
        q2023 = ascii_text(next(q for q in SSI['2024']['quotes'] if '2,220' in q))
        out.append(version(r, cy_dates('2023'),
                           {'citation': 'SSA 2024 COLA fact sheet (2023 column); 20 CFR 416.1112(c)(3)', 'snippet': q2023,
                            'snippetHash': sha256(q2023), 'url': SSI['2024']['url'], 'tier': 0, 'verifiedBy': VERIFIED_BY,
                            'verifiedAt': APPROVED_AT},
                           f'Version for 2023: $2,220 a month, $8,950 a year. The workbook figures, kept for 2023 ({MARK}). '
                           f'Graham approved the official yearly figures on {APPROVED_AT}. {r.get("notes", "")}'))
        for y in ssi_years:
            mo, yr = SSI[y]['seie_monthly_limit'], SSI[y]['seie_annual_limit']
            out.append(version(r, cy_dates(y), ssi_source(y, mo),
                               f'Version for {y}: ${mo:,} a month, ${yr:,} a year. The workbook row had $2,220 and $8,950 '
                               f'(the 2023 figures). Graham approved the official yearly figures on {APPROVED_AT} ({MARK}). {r.get("notes", "")}',
                               expr=replace_number(r['expr'], 2220, mo),
                               title=f'A student under age 22 regularly attending school may exclude up to ${mo:,} per month '
                                     f'of earned income, with an annual maximum of ${yr:,} ({y})'))
        return out

    # Federal EITC, by tax year.
    m = re.fullmatch(r'workbook\.federal_eitc\.(single|married_filing_jointly|head_of_household)\.([0-3])\.'
                     r'(max_agi|phase_out_start|earned_income_threshold|max_credit)\.us', i)
    m2 = re.fullmatch(r'workbook\.eitc_ty2025_thresholds\.(single|married_filing_jointly|head_of_household|qualifying_surviving_spouse)'
                      r'\.([0-3])\.(phase_out_start|phase_out_end|phase_in_end|max_credit)\.us', i)
    if m or m2:
        status, n, field = (m or m2).groups()
        if r['effective'].get('from') != '2025-01-01':
            return None
        filers = 'married_filing_jointly' if status == 'married_filing_jointly' else 'all_other_filers'
        key = {'max_agi': f'completed_phaseout_{filers}', 'phase_out_end': f'completed_phaseout_{filers}',
               'phase_out_start': f'threshold_phaseout_{filers}', 'earned_income_threshold': 'earned_income_amount',
               'phase_in_end': 'earned_income_amount', 'max_credit': 'maximum_credit'}[field]
        f = EITC['2025']['by_qualifying_children'][CHILDREN[n]][key]
        return in_place(r, 'tax year 2025', f * 100, eitc_source('2025', f))
    m = re.fullmatch(r'workbook\.(eitc_rates|eitc_bracket_params|eitc_screening_ty)(2024|2025|2026)?\.?(2024|2025|2026)?\.?([0-3])\.max_credit\.us', i)
    if m:
        year = m[2] or m[3]
        f = EITC[year]['by_qualifying_children'][CHILDREN[m[4]]]['maximum_credit']
        return in_place(r, f'tax year {year}', f * 100, eitc_source(year, f))
    if i == 'workbook.yaml.tax_eitc_max_credit_3plus_children_cents.us':
        f = EITC['2025']['by_qualifying_children']['3_or_more']['maximum_credit']
        return in_place(r, 'tax year 2025', f * 100, eitc_source('2025', f))
    if i == 'workbook.constants.eitc_max_investment_income.us':
        return series(r, ['2024', '2025', '2026'], cy_dates, lambda y: EITC[y]['investment_income_limit'], eitc_source,
                      value_of=lambda f: f, title_of=lambda y, f: f'EITC investment income limit, tax year {y} ({money(f)})')
    m = re.fullmatch(r'workbook\.constants\.eitc_ty(2024|2025)_income_limit\.us', i)
    if m:
        f = EITC[m[1]]['by_qualifying_children']['3_or_more']['completed_phaseout_married_filing_jointly']
        return in_place(r, f'tax year {m[1]} (married filing jointly, 3 or more children, the top limit)', f, eitc_source(m[1], f))
    if i == 'fr_tax_eitc_agi_ceiling':
        def fig(y):
            return EITC[y]['by_qualifying_children']['3_or_more']['completed_phaseout_all_other_filers']
        return [version(r, cy_dates(y), eitc_source(y, fig(y)),
                        f'Version for tax year {y}: {money(fig(y))}. '
                        + ('The workbook figure, kept for tax year 2024. ' if y == '2024' else '')
                        + f'The workbook row had $59,899 (tax year 2024), dated from 2025-10-01. Graham approved the official '
                          f'yearly figures on {APPROVED_AT} ({MARK}). {r.get("notes", "")}',
                        expr=replace_number(r['expr'], 5989900, fig(y) * 100),
                        title=f'EITC AGI Income Ceiling (IRC Sec. 32(b)(2)(A)) - 3+ Children Single Filer, tax year {y}')
                for y in ['2024', '2025', '2026']]
    if i == 'fr_tax_eitc_max_credit_3plus_children':
        def fig(y):
            return EITC[y]['by_qualifying_children']['3_or_more']['maximum_credit']
        return [version(r, cy_dates(y), eitc_source(y, fig(y)),
                        f'Version for tax year {y}: {money(fig(y))}. The workbook row had $8,050 for tax year 2025 and cited '
                        f'Rev. Proc. 2024-61; the 2025 figure is $8,046 in Rev. Proc. 2024-40. Graham approved the official '
                        f'yearly figures on {APPROVED_AT} ({MARK}). {r.get("notes", "")}',
                        expr=replace_number(r['expr'], 805000, fig(y) * 100),
                        title=f'EITC Maximum Credit - 3 or More Qualifying Children (IRC Sec. 32(b)(1); {EITC[y]["source"].split(",")[0]}), tax year {y}')
                for y in ['2025', '2026']]

    # Poverty guideline constants named for 2025 that held the 2024 figures.
    g = FPL['2025']
    sizes = [g['household_size'][str(n)] for n in range(1, 9)]
    fixed = {
        'workbook.constants.fpl_2025_base_amounts.us': (sizes, sizes[0]),
        'workbook.constants.fpl_2025_additional_person.us': (g['each_additional_person'], g['each_additional_person']),
        'workbook.constants.fpl_2025_annual_single.us': (sizes[0], sizes[0]),
        'workbook.constants.fpl_2025_annual_per_person.us': (g['each_additional_person'], g['each_additional_person']),
        'workbook.constants.fpl_2025_monthly_additional_person.us': (math.ceil(g['each_additional_person'] / 12), None),
        'workbook.constants.fpl_cy2025_citation.us': (f'{g["federal_register"]["citation"]} (Jan 17, 2025) - Annual Update of HHS Poverty Guidelines', None),
    }
    if i in fixed:
        val, fig = fixed[i]
        return in_place(r, '2025 poverty guideline', val, fpl_source('2025', fig))
    if i == 'workbook.constants.fpl_2025_monthly_base_amounts.us':
        rows = ' '.join(f'{math.ceil(a / 12)}, // {n} person{"s" if n > 1 else ""} ({a:,} / 12, rounded up)'
                        for n, a in enumerate(sizes, 1))
        return in_place(r, '2025 poverty guideline', f'[ {rows} ]', fpl_source('2025', None))

    # California CalEITC and Young Child Tax Credit: titles held unfilled template text.
    if i in ('fr_state_ca_tax_eitc_agi_ceiling', 'fr_state_ca_tax_ctc_yctc_agi_ceiling'):
        credit = 'CalEITC' if 'eitc' in i else 'Young Child Tax Credit'
        cite = 'Cal. Rev. & Tax. Code Sec. 17052(b)' if 'eitc' in i else 'Cal. Rev. & Tax. Code Sec. 17052.1'
        old_cents = r['expr']['args'][1]
        out = []
        for y in ['2024', '2025']:
            f = CAL[y]['max_income']
            out.append(version(r, cy_dates(y), cal_source(y),
                               f'Version for tax year {y}: {money(f)}, the FTB maximum income shared by CalEITC, YCTC and FYTC. '
                               f'The workbook row named the limit with unfilled template text and held {money(old_cents / 100)} '
                               f'for tax year 2024. Graham approved the official yearly figures on {APPROVED_AT} ({MARK}).',
                               expr=replace_number(r['expr'], old_cents, f * 100),
                               title=f'California {credit} - AGI Ceiling {money(f)}, tax year {y} ({cite})'))
        return out
    return None


def already_done(group: list[dict]) -> bool:
    return any(MARK in (x.get('notes') or '') for x in group)


def apply_official_yearly_figures(records: list[dict]) -> list[dict]:
    """Replaces each rule in the batch with its new versions, in place. Returns one row per rule changed."""
    changed = []
    i = 0
    while i < len(records):
        r = records[i]
        group = [x for x in records if x['id'] == r['id'] and x['jurisdiction'] == r['jurisdiction']]
        if len(group) != 1 or already_done(group):  # a rule with several versions is not in this batch
            i += 1
            continue
        new = plan(r)
        if not new:
            i += 1
            continue
        if 'to' not in r['effective']:
            # The workbook row had no end, so the newest version has none either: it stays in force until a newer
            # year is added, and build_loaded_rules.py then ends it the day before that year starts.
            new[-1]['effective'].pop('to', None)
        records[i:i + 1] = new
        changed.append({'id': r['id'], 'program': r['program'], 'before': shown(r), 'before_dates': r['effective'],
                        'versions': [{'effective': x['effective'], 'value': x.get('value'), 'title': x['title']} for x in new]})
        i += len(new)
    return changed


def main():
    folder = Path(sys.argv[1])
    all_changed = []
    for path in sorted(folder.glob('*.json')):
        body = json.loads(path.read_text(encoding='utf-8'))
        changed = apply_official_yearly_figures(body['rules'])
        if changed:
            path.write_text(json.dumps(body, indent=2, ensure_ascii=True) + '\n', encoding='ascii')
            all_changed += changed
    json.dump(all_changed, sys.stdout, indent=1)
    print(f'\n{len(all_changed)} rules changed', file=sys.stderr)


if __name__ == '__main__':
    main()
