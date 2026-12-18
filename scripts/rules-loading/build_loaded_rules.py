"""Builds the site's loaded rule files from Graham O'Neill's rules workbook, parameter register and other rule sheets.

Run once by hand from exported copies of the sources (none of the source files are kept in this repo):

    python3 -I scripts/rules-loading/build_loaded_rules.py SOURCES_DIR OUT_DIR DOCS_DIR [PROOF_JSON]

PROOF_JSON is the proof task's results (one row per rule id: status supports, differs or no_source, with a quote and
link from the primary source). See apply_proof().

SOURCES_DIR holds:
  workbook/      one CSV per tab of JAWN_Rules_and_Methods_Structured_2026-09-16_379sheets.xlsx, named NNN-Tab-Name.csv
  drive/         the Drive exports listed in docs/loaded-rules-sources.md

Every record follows qc_platform's rule record format (server/rules/types.ts), so the files pass the same lint and
snippet hash checks and could move into qc_platform's settings/rules folder. Z3 assertions are projected with the same
operator table as qc_platform's server/rules/captured_z3.ts. Values are loaded as the sources state them; the two
changes Graham approved on 2026-12-05 are applied in apply_approved_changes().
"""

from __future__ import annotations

import ast
import csv
import hashlib
import json
import re
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from safe_paths import checked_path  # noqa: E402

DEFAULT_FROM = '2025-10-01'
DEFAULT_FROM_NOTE = (
    'The source row gives no start date; this version starts October 1, 2025, the FY2026 start date the same '
    'workbook uses for its dated rows.'
)
WORKBOOK = 'JAWN_Rules_and_Methods_Structured_2026-09-16_379sheets.xlsx'
CHECKED_BY = "Graham O'Neill: checked against the law when the rule went into the JAWN code (his message, 2026-12-05)"

# ---------------------------------------------------------------- text


ASCII_MAP = {
    '—': ' - ', '–': '-', '‒': '-', '‐': '-', '‑': '-', '−': '-',
    '‘': "'", '’': "'", '“': '"', '”': '"', '…': '...', '§': 'Sec.',
    '¶': 'para.', '≤': '<=', '≥': '>=', '×': 'x', '·': '-', '•': '-',
    '→': '->', '←': '<-', '≠': '!=', ' ': ' ', '≈': '~', '±': '+/-',
    '′': "'", '½': '1/2', '°': ' degrees', '™': '', '®': '', '©': '',
}


def ascii_text(value: object) -> str:
    """The site keeps text in plain ASCII (tests/plain-marks.test.mjs)."""
    s = '' if value is None else str(value)
    for k, v in ASCII_MAP.items():
        s = s.replace(k, v)
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode('ascii')
    s = re.sub(r'Sec\.\s*Sec\.', 'Secs.', s)
    s = re.sub(r'[ \t]+', ' ', s)
    s = s.replace('tenantId', 'jurisdictionId')
    # Rules name no other project's variables (Graham, 2026-12-06).
    s = re.sub(r' ?Closes Direction A coverage gap for [a-z-]+ variable [a-z_]+\.', '', s, flags=re.I)
    return s.strip()


def sha256(text: str) -> str:
    return hashlib.sha256(text.encode('utf-8')).hexdigest()


def slug(value: str) -> str:
    s = ascii_text(value).lower()
    s = re.sub(r'[^a-z0-9]+', '_', s).strip('_')
    return s or 'x'


def row_hash(row: dict) -> str:
    return sha256(json.dumps(row, sort_keys=True, ensure_ascii=True))


# ---------------------------------------------------------------- jurisdictions and programs

TREE = {
    'US', 'AK', 'AL', 'AR', 'AS', 'AZ', 'CA', 'CHI', 'CO', 'COOK', 'CT', 'DC', 'DE', 'FL', 'GA', 'GU', 'HI', 'IA', 'ID',
    'IL', 'IN', 'KS', 'KY', 'LA', 'MA', 'MD', 'ME', 'MI', 'MN', 'MO', 'MP', 'MS', 'MT', 'NC', 'ND', 'NE', 'NH', 'NJ',
    'NM', 'NV', 'NY', 'NYC', 'OH', 'OK', 'OR', 'PA', 'PHL', 'PR', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VA', 'VI', 'VT',
    'WA', 'WI', 'WV', 'WY',
}
STATE_NAMES = {
    'alabama': 'AL', 'alaska': 'AK', 'arizona': 'AZ', 'arkansas': 'AR', 'california': 'CA', 'colorado': 'CO',
    'connecticut': 'CT', 'delaware': 'DE', 'district of columbia': 'DC', 'florida': 'FL', 'georgia': 'GA', 'guam': 'GU',
    'hawaii': 'HI', 'idaho': 'ID', 'illinois': 'IL', 'indiana': 'IN', 'iowa': 'IA', 'kansas': 'KS', 'kentucky': 'KY',
    'louisiana': 'LA', 'maine': 'ME', 'maryland': 'MD', 'massachusetts': 'MA', 'michigan': 'MI', 'minnesota': 'MN',
    'mississippi': 'MS', 'missouri': 'MO', 'montana': 'MT', 'nebraska': 'NE', 'nevada': 'NV', 'new hampshire': 'NH',
    'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND', 'ohio': 'OH',
    'oklahoma': 'OK', 'oregon': 'OR', 'pennsylvania': 'PA', 'puerto rico': 'PR', 'rhode island': 'RI',
    'south carolina': 'SC', 'south dakota': 'SD', 'tennessee': 'TN', 'texas': 'TX', 'utah': 'UT', 'vermont': 'VT',
    'virgin islands': 'VI', 'u.s. virgin islands': 'VI', 'us virgin islands': 'VI', 'virginia': 'VA', 'washington': 'WA', 'west virginia': 'WV', 'wisconsin': 'WI',
    'wyoming': 'WY', 'american samoa': 'AS', 'northern mariana islands': 'MP', 'new york city': 'NYC',
    'philadelphia': 'PHL', 'chicago': 'CHI', 'cook county': 'COOK',
}


def jurisdiction_of(raw: str) -> str | None:
    s = ascii_text(raw).strip()
    if not s:
        return None
    low = s.lower()
    if low in ('federal', 'us', 'usa', 'us_federal_default', 'us_national', 'us_9state_smi', 'national', 'fed', 'federal (national)',
               'united states', 'federal baseline', 'all'):
        return 'US'
    if low.startswith('federal') or low.startswith('us federal') or low.startswith('national'):
        return 'US'
    up = s.upper().replace('US-', '')
    if up in TREE:
        return up
    if low in STATE_NAMES:
        return STATE_NAMES[low]
    for name, code in STATE_NAMES.items():
        if low.startswith(name):
            return code
    return None


PROGRAM_ALIASES = {
    'snap': 'SNAP', 'sna': 'SNAP', 'snap_qc': 'SNAP', 'snap_quality_control': 'SNAP', 'food_stamps': 'SNAP',
    'supplemental_nutrition_assistance_program': 'SNAP', 'medicaid': 'Medicaid', 'medical_assistance': 'Medicaid',
    'medassist': 'Medicaid', 'chip': 'CHIP', 'children_health_insurance_program': 'CHIP', 'tanf': 'TANF',
    'temporary_assistance_for_needy_families': 'TANF', 'ssi': 'SSI', 'supplemental_security_income': 'SSI',
    'wic': 'WIC', 'liheap': 'LIHEAP', 'low_income_home_energy_assistance_program': 'LIHEAP', 'ohep': 'LIHEAP',
    'ccdf': 'Child care assistance (CCDF)', 'ccap': 'Child care assistance (CCDF)',
    'child_care': 'Child care assistance (CCDF)', 'child_care_assistance': 'Child care assistance (CCDF)',
    'sebt': 'Summer EBT', 'summer_ebt': 'Summer EBT', 'nslp': 'National School Lunch Program',
    'school_meals': 'National School Lunch Program', 'lifeline': 'Lifeline',
    'section8': 'Section 8 Housing Choice Voucher', 'section_8': 'Section 8 Housing Choice Voucher',
    'eitc': 'Earned Income Tax Credit', 'earned_income_tax_credit': 'Earned Income Tax Credit',
    'ctc': 'Child Tax Credit', 'child_tax_credit': 'Child Tax Credit', 'actc': 'Child Tax Credit',
    'aotc': 'American Opportunity Tax Credit', 'aoc': 'American Opportunity Tax Credit',
    'education_credit': 'Tax Credits', 'tax_credits': 'Tax Credits', 'llc': 'Lifetime Learning Credit',
    'lifetime_learning_credit': 'Lifetime Learning Credit', 'cdcc': 'Child and Dependent Care Credit',
    'dependent_care': 'Child and Dependent Care Credit', 'savers_credit': "Saver's Credit",
    'cross_enrollment': 'Cross-program enrollment', 'cross_program_enrollment': 'Cross-program enrollment',
    'cross_program': 'Cross-program enrollment', 'vita': 'Volunteer Income Tax Assistance',
    # Labels found in these sheets that qc_platform's table does not list yet.
    'aca_aptc': 'ACA premium tax credit', 'aca': 'ACA premium tax credit', 'aptc': 'ACA premium tax credit',
    'abawd': 'SNAP', 'fpl': 'Federal poverty guidelines', 'snap_qc_platform': 'SNAP',
}
EXPLICIT_LOCAL = {
    'cook_disability_exemption': 'Cook County disability exemption',
    'cook_homeowner_exemption': 'Cook County homeowner exemption',
    'cook_senior_exemption': 'Cook County senior exemption', 'cook_senior_freeze': 'Cook County senior freeze',
    'chi_citykey': 'Chicago CityKey', 'chi_emergency_aid': 'Chicago emergency aid',
    'chi_ubr': 'Chicago Utility Billing Relief', 'phl_bsrp': 'Philadelphia Basic Systems Repair Program',
    'phl_city_id': 'Philadelphia City ID', 'phl_homestead': 'Philadelphia Homestead Exemption',
    'phl_loop': 'Philadelphia Longtime Owner Occupants Program', 'phl_splash': 'Philadelphia SPLASH utility assistance',
    'phl_tax_freeze': 'Philadelphia property tax freeze', 'phl_uesf': 'Philadelphia Utility Emergency Services Fund',
    'phl_wage_tax_refund': 'Philadelphia wage tax refund',
}
PREFIXES = {j.lower() for j in TREE} | {'fed', 'us'}


def program_of(raw: str) -> str | None:
    """Same aliasing as qc_platform's canonicalProgramOf (server/rules/inventory.ts), with the labels above added."""
    key = re.sub(r'_+', '_', re.sub(r'[ -]+', '_', ascii_text(raw).strip().lower()))
    if not key:
        return None
    if key in EXPLICIT_LOCAL:
        return EXPLICIT_LOCAL[key]
    if key == 'md_ohep' or key == 'md_liheap':
        return 'LIHEAP'
    if key.startswith('cross_enrollment'):
        return 'Cross-program enrollment'
    tax = key[4:] if key.startswith('tax_') else key
    if key in PROGRAM_ALIASES or tax in PROGRAM_ALIASES:
        return PROGRAM_ALIASES.get(key) or PROGRAM_ALIASES[tax]
    m = re.match(r'^([a-z]{2,4})_(.+)$', key)
    if m and m.group(1) in PREFIXES and m.group(2) in PROGRAM_ALIASES:
        return PROGRAM_ALIASES[m.group(2)]
    m = re.match(r'^(.+)_([a-z]{2,4})$', key)
    if m and m.group(2) in PREFIXES and m.group(1) in PROGRAM_ALIASES:
        return PROGRAM_ALIASES[m.group(1)]
    first = key.split('_')[0]
    if first in PROGRAM_ALIASES:
        return PROGRAM_ALIASES[first]
    return None


_LABELS: dict[str, str] = {}


def program_label(raw: str) -> str:
    """qc_platform's program name where it has one, else the source's own label, one spelling per label."""
    mapped = program_of(raw) or program_of(raw.split()[0] if raw.split() else '')
    if mapped:
        return mapped
    text = ascii_text(raw) or 'Policy parameters'
    return _LABELS.setdefault(text.lower().replace('_', ' '), text)


# ---------------------------------------------------------------- dates


def iso(raw: object) -> str | None:
    s = ascii_text(raw)
    if not s or s.lower() in ('ongoing', 'n/a', 'na', 'none', 'null', 'n/a*', '9999-12-31'):
        return None
    m = re.match(r'^(\d{4})-(\d{2})-(\d{2})', s)
    if m:
        return f'{m.group(1)}-{m.group(2)}-{m.group(3)}'
    m = re.match(r'^(\d{1,2})/(\d{1,2})/(\d{4})$', s)
    if m:
        return f'{m.group(3)}-{int(m.group(1)):02d}-{int(m.group(2)):02d}'
    m = re.match(r'^FY\s?(\d{4})$', s, re.I)
    if m:
        return f'{int(m.group(1)) - 1}-10-01'
    m = re.match(r'^(?:TY|CY)?\s?(\d{4})$', s, re.I)
    if m:
        return f'{m.group(1)}-01-01'
    return None


def day_before(d: str) -> str:
    from datetime import date, timedelta
    y, m, dd = map(int, d.split('-'))
    return (date(y, m, dd) - timedelta(days=1)).isoformat()


def fy_dates(fy: str | int) -> tuple[str, str]:
    y = int(str(fy).upper().replace('FY', ''))
    return f'{y - 1}-10-01', f'{y}-09-30'


def tax_year_dates(ty: str | int) -> tuple[str, str]:
    y = int(str(ty).upper().replace('TY', ''))
    return f'{y}-01-01', f'{y}-12-31'


# ---------------------------------------------------------------- values


def number(raw: object) -> float | None:
    s = ascii_text(raw).replace(',', '').replace('$', '').strip()
    if s.endswith('%'):
        s = s[:-1]
    try:
        return float(s)
    except ValueError:
        return None


def whole(n: float) -> int | float:
    return int(n) if float(n).is_integer() else round(n, 6)


def money_cents(raw: object, dollars: bool) -> int | None:
    n = number(raw)
    if n is None:
        return None
    return int(round(n * 100)) if dollars else int(round(n))


def boolean(raw: object) -> bool | None:
    s = ascii_text(raw).lower()
    if s in ('true', 'yes', 'y', 'r', '1', 'refundable', 'approved', 'approval extended'):
        return True
    if s in ('false', 'no', 'n', '0', 'nr', 'non-refundable'):
        return False
    return None


# ---------------------------------------------------------------- Z3 projection (qc_platform captured_z3.ts)


class Unsupported(Exception):
    pass


def lex(src: str) -> list[str]:
    tokens, at = [], 0
    while at < len(src):
        c = src[at]
        if c.isspace():
            at += 1
            continue
        if c == ';':
            while at < len(src) and src[at] not in '\r\n':
                at += 1
            continue
        if c in '()':
            tokens.append(c)
            at += 1
            continue
        m = re.match(r'[A-Za-z_][A-Za-z0-9_.-]*|-?\d+(?:\.\d+)?|[+*/<>=!-]+', src[at:])
        if not m:
            raise Unsupported(f'token {src[at:at + 10]!r}')
        tokens.append(m.group(0))
        at += len(m.group(0))
    return tokens


def parse_sexprs(src: str):
    tokens, pos = lex(src), 0

    def read():
        nonlocal pos
        tok = tokens[pos]
        pos += 1
        if tok != '(':
            if tok == ')':
                raise Unsupported('unmatched bracket')
            return tok
        out = []
        while tokens[pos] != ')':
            out.append(read())
        pos += 1
        return out

    forms = []
    while pos < len(tokens):
        forms.append(read())
    return forms


def lit(tok: str):
    if tok == 'true':
        return True
    if tok == 'false':
        return False
    if re.match(r'^-?\d+$', tok):
        return int(tok)
    if re.match(r'^-?\d+\.\d+$', tok):
        return float(tok)
    if not re.match(r'^[A-Za-z_][A-Za-z0-9_.-]{0,159}$', tok):
        raise Unsupported(f'name {tok!r}')
    return {'fact': tok}


def term(t):
    if isinstance(t, str):
        return lit(t)
    if not t or not isinstance(t[0], str):
        raise Unsupported('empty expression')
    op, args = t[0], t[1:]
    fixed = {'not': 1, '=>': 2, '=': 2, 'distinct': 2, '<': 2, '<=': 2, '>': 2, '>=': 2, 'div': 2, '/': 2, 'ite': 3}
    if op in fixed and len(args) != fixed[op]:
        raise Unsupported(f'{op} with {len(args)} operands')
    if not args:
        raise Unsupported(f'{op} with no operands')
    if op in ('and', 'or'):
        return {'op': op, 'args': [term(a) for a in args]}
    if op == 'not':
        return {'op': 'not', 'args': [term(args[0])]}
    if op == '=>':
        return {'op': 'or', 'args': [{'op': 'not', 'args': [term(args[0])]}, term(args[1])]}
    if op in ('=', 'distinct'):
        return {'op': 'eq' if op == '=' else 'ne', 'args': [term(args[0]), term(args[1])]}
    cmp = {'<': 'lt', '<=': 'le', '>': 'gt', '>=': 'ge'}
    if op in cmp:
        return {'op': cmp[op], 'args': [term(args[0]), term(args[1])]}
    if op in ('+', '*'):
        return {'op': 'add' if op == '+' else 'mul', 'args': [term(a) for a in args]}
    if op == 'div':
        return {'op': 'div', 'args': [term(args[0]), term(args[1])]}
    if op == '/':
        return {'op': 'rdiv', 'args': [term(args[0]), term(args[1])]}
    if op in ('min', 'max'):
        return {'op': op, 'args': [term(a) for a in args]}
    if op == '-':
        if len(args) == 1:
            x = term(args[0])
            return -x if isinstance(x, (int, float)) else {'op': 'mul', 'args': [-1, x]}
        return {'op': 'sub', 'args': [term(a) for a in args]}
    if op == 'ite':
        return {'op': 'if', 'args': [term(a) for a in args]}
    raise Unsupported(f'operator {op!r}')


def z3_expr(src: str):
    assertions = []
    for form in parse_sexprs(src):
        if not isinstance(form, list) or not form:
            raise Unsupported('bare token')
        if form[0] == 'declare-const':
            continue
        if form[0] != 'assert' or len(form) != 2:
            raise Unsupported(f'command {form[0]!r}')
        assertions.append(term(form[1]))
    if not assertions:
        raise Unsupported('no assertions')
    return clear_division(assertions[0] if len(assertions) == 1 else {'op': 'and', 'args': assertions})


# Python z3 syntax, used by the workbook's ontology tab: parsed with ast (never run).
PY_CMP = {ast.Lt: 'lt', ast.LtE: 'le', ast.Gt: 'gt', ast.GtE: 'ge', ast.Eq: 'eq', ast.NotEq: 'ne'}
PY_BIN = {ast.Add: 'add', ast.Sub: 'sub', ast.Mult: 'mul', ast.Div: 'rdiv', ast.FloorDiv: 'div'}


def py_term(node):
    if isinstance(node, ast.Constant) and isinstance(node.value, (bool, int, float)):
        return node.value
    if isinstance(node, ast.Name):
        if node.id in ('True', 'False'):
            return node.id == 'True'
        return {'fact': node.id}
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.USub):
        x = py_term(node.operand)
        return -x if isinstance(x, (int, float)) else {'op': 'mul', 'args': [-1, x]}
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.Not):
        return {'op': 'not', 'args': [py_term(node.operand)]}
    if isinstance(node, ast.BoolOp):
        return {'op': 'and' if isinstance(node.op, ast.And) else 'or', 'args': [py_term(v) for v in node.values]}
    if isinstance(node, ast.BinOp) and type(node.op) in PY_BIN:
        return {'op': PY_BIN[type(node.op)], 'args': [py_term(node.left), py_term(node.right)]}
    if isinstance(node, ast.Compare) and len(node.ops) == 1 and type(node.ops[0]) in PY_CMP:
        return {'op': PY_CMP[type(node.ops[0])], 'args': [py_term(node.left), py_term(node.comparators[0])]}
    if isinstance(node, ast.Compare):
        parts, left = [], node.left
        for op, right in zip(node.ops, node.comparators):
            if type(op) not in PY_CMP:
                raise Unsupported('comparison')
            parts.append({'op': PY_CMP[type(op)], 'args': [py_term(left), py_term(right)]})
            left = right
        return {'op': 'and', 'args': parts}
    if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
        f, a = node.func.id, node.args
        if f in ('And', 'Or') and a:
            return {'op': f.lower(), 'args': [py_term(x) for x in a]}
        if f == 'Not' and len(a) == 1:
            return {'op': 'not', 'args': [py_term(a[0])]}
        if f == 'Implies' and len(a) == 2:
            return {'op': 'or', 'args': [{'op': 'not', 'args': [py_term(a[0])]}, py_term(a[1])]}
        if f == 'If' and len(a) == 3:
            return {'op': 'if', 'args': [py_term(x) for x in a]}
        if f in ('Min', 'Max', 'min', 'max') and a:
            return {'op': f.lower(), 'args': [py_term(x) for x in a]}
    raise Unsupported(f'python node {type(node).__name__}')


def py_expr(src: str):
    text = ascii_text(src).replace('&&', ' and ').replace('||', ' or ')
    text = re.sub(r'(?<![<>=!])=(?!=)', '==', text)
    tree = ast.parse(text, mode='eval')
    return clear_division(py_term(tree.body))


# The engine's div is whole-number division that rounds down (expr.ts). The sources' "/" is real division, so a
# comparison that divides is written with both sides multiplied by the divisors, which keeps its meaning when each
# divisor is above zero. Real division anywhere else cannot be written for the engine and the row is not loaded.
CMP_OPS = ('eq', 'ne', 'lt', 'le', 'gt', 'ge')
DIVISION_NOTE = ('The source divides; the engine divides whole numbers only, so this comparison is written with both sides '
                 'multiplied by the divisor, which assumes the divisor is above zero.')
DIVIDED: list[bool] = []


def has_rdiv(e) -> bool:
    return isinstance(e, dict) and (e.get('op') == 'rdiv' or any(has_rdiv(a) for a in e.get('args', [])))


def mul(*xs):
    xs = [x for x in xs if x != 1]
    if not xs:
        return 1
    if all(isinstance(x, (int, float)) and not isinstance(x, bool) for x in xs):
        out = 1
        for x in xs:
            out *= x
        return whole(out)
    return xs[0] if len(xs) == 1 else {'op': 'mul', 'args': list(xs)}


def as_fraction(e):
    """(numerator, denominator) with no real division inside either."""
    if not isinstance(e, dict) or 'fact' in e or not has_rdiv(e):
        return e, 1
    op, args = e['op'], e['args']
    if op == 'rdiv':
        (n1, d1), (n2, d2) = as_fraction(args[0]), as_fraction(args[1])
        return mul(n1, d2), mul(d1, n2)
    if op == 'mul':
        parts = [as_fraction(a) for a in args]
        return mul(*[p[0] for p in parts]), mul(*[p[1] for p in parts])
    if op in ('add', 'sub'):
        parts = [as_fraction(a) for a in args]
        den = mul(*[p[1] for p in parts])
        terms = [mul(n, *[q[1] for j, q in enumerate(parts) if j != i]) for i, (n, _) in enumerate(parts)]
        return {'op': op, 'args': terms}, den
    raise Unsupported(f'real division inside {op}')


def clear_division(e):
    if not isinstance(e, dict) or 'fact' in e or not has_rdiv(e):
        return e
    if e['op'] in CMP_OPS:
        (n1, d1), (n2, d2) = as_fraction(e['args'][0]), as_fraction(e['args'][1])
        DIVIDED.append(True)
        return {'op': e['op'], 'args': [mul(n1, d2), mul(n2, d1)]}
    if e['op'] in ('and', 'or', 'not', 'if'):
        return {**e, 'args': [clear_division(a) for a in e['args']]}
    raise Unsupported(f'real division inside {e["op"]}')


def reads(expr) -> list[str]:
    found = set()

    def walk(e):
        if isinstance(e, dict):
            if 'fact' in e:
                found.add(e['fact'])
            for a in e.get('args', []):
                walk(a)
    walk(expr)
    return sorted(found)


def has_bool_result(expr) -> bool:
    return isinstance(expr, bool) or (isinstance(expr, dict) and expr.get('op') in (
        'and', 'or', 'not', 'eq', 'ne', 'lt', 'le', 'gt', 'ge')) or (isinstance(expr, dict) and 'fact' in expr)


# ---------------------------------------------------------------- records


class Builder:
    def __init__(self):
        self.records: list[dict] = []
        self.skipped: list[dict] = []
        self.seen_ids: dict[tuple, int] = defaultdict(int)
        self.value_index: dict[tuple, dict] = {}

    def unique_id(self, base: str, jurisdiction: str, start: str) -> str:
        rid = re.sub(r'[^a-z0-9_.]', '_', base.lower()).strip('._')
        rid = re.sub(r'_+', '_', rid)
        if not re.match(r'^[a-z]', rid):
            rid = 'r_' + rid
        rid = rid[:100]
        key = (rid, jurisdiction, start)
        self.seen_ids[key] += 1
        if self.seen_ids[key] > 1:
            rid = f'{rid[:94]}.v{self.seen_ids[key]}'
        return rid

    def skip(self, source: str, locator: str, reason: str):
        self.skipped.append({'source': source, 'locator': locator, 'reason': reason})

    def add(self, *, base_id, jurisdiction, program, kind, unit, title, citation, source_label, locator, row,
            start=None, end=None, value=None, expr=None, notes=(), tier=3, snippet=None, url=None, verified_by=None,
            verified_at=None, description=None, status='active'):
        notes = [n for n in notes if n]
        if not start:
            start = DEFAULT_FROM
            notes.append(DEFAULT_FROM_NOTE)
        if end and end < start:
            notes.append(f'The source gives an end date ({end}) before its start date; the end date is left out.')
            end = None
        citation = ascii_text(citation) or f'{source_label}, {locator} (no citation in the source row)'
        rec = {
            'id': None, 'jurisdiction': jurisdiction, 'program': program, 'kind': kind, 'unit': unit,
            'status': status, 'title': ascii_text(title)[:200] or base_id, 'effective': {'from': start},
        }
        if description:
            rec['description'] = ascii_text(description)
        if end:
            rec['effective']['to'] = end
        if kind == 'parameter':
            rec['value'] = value
        else:
            rec['expr'] = expr
            rec['inputs'] = [f'fact:{f}' for f in reads(expr)]
        src = {'citation': citation, 'tier': tier}
        if snippet:
            snip = ascii_text(snippet)
            src['snippet'] = snip
            src['snippetHash'] = sha256(snip)
        if url:
            src['url'] = url
        if verified_by:
            src['verifiedBy'] = verified_by
        if verified_at:
            src['verifiedAt'] = verified_at
        rec['source'] = src
        rec['origin'] = {
            'repository': source_label, 'sourceId': slug(source_label), 'locator': ascii_text(locator),
            'versionSha256': row_hash(row),
        }
        if notes:
            rec['notes'] = ascii_text(' '.join(notes))
        # The same value from two of Graham's sheets is one rule; the second source is named on the first record.
        if kind == 'parameter':
            vkey = (base_id_key(base_id), jurisdiction, program, unit, start, end, json.dumps(value, sort_keys=True))
            if vkey in self.value_index:
                first = self.value_index[vkey]
                also = f'Also in {ascii_text(source_label)}, {ascii_text(locator)}.'
                if also not in first.get('notes', ''):
                    first['notes'] = (first.get('notes', '') + ' ' + also).strip()
                return first
            self.value_index[vkey] = rec
        rec['id'] = self.unique_id(base_id, jurisdiction, start)
        self.records.append(rec)
        return rec


def base_id_key(base_id: str) -> str:
    return base_id


def read_csv(path: Path) -> list[dict]:
    with path.open(encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))


def tab(src: Path, number: str) -> tuple[Path, str]:
    path = next(src.glob(f'workbook/{number}-*.csv'))
    name = path.stem.split('-', 1)[1].replace('-', ' ')
    return path, name


# ---------------------------------------------------------------- workbook: Z3 rules (tab 002)


FY_CONSTANTS = {'FY2026': '2025-10-01', 'MD_FY2026': '2025-10-01', 'FED_FY2026': '2025-10-01'}


def snippet_date(snippet: str, key: str) -> str | None:
    m = re.search(key + r":\s*([^,\n}]+)", snippet)
    if not m:
        return None
    raw = m.group(1).strip()
    if raw in FY_CONSTANTS:
        return FY_CONSTANTS[raw]
    m2 = re.search(r"(\d{4}-\d{2}-\d{2})", raw)
    return m2.group(1) if m2 else None


def id_parts(axiom_id: str) -> tuple[str | None, str | None]:
    m = re.match(r'^fr_([a-z]+)_(?:cook_)?([a-z0-9]+)', axiom_id)
    if not m:
        return None, None
    j = {'fed': 'US', 'us': 'US'}.get(m.group(1), m.group(1).upper())
    return j, m.group(2)


def template_constants(src: Path) -> dict:
    """Constants that a few Z3 rows name as ${NAME}; the workbook gives their values in tab 229 (TY2024 file)."""
    path, _ = tab(src, '229')
    row = read_csv(path)[0]
    return {k: int(re.match(r'\d+', v.strip()).group(0)) for k, v in row.items()
            if k and k.endswith('_CENTS') and re.match(r'\d+', v.strip())}


def load_z3_rules(b: Builder, src: Path):
    path, name = tab(src, '002')
    label = f'{WORKBOOK}, tab {name}'
    constants = template_constants(src)
    for i, row in enumerate(read_csv(path), start=2):
        aid = row['axiom_id'].strip()
        loc = f'row {i} ({aid})'
        logic = row['z3_logic'].strip()
        if not logic:
            b.skip(label, loc, 'The row has no Z3 logic, so there is nothing for the engine to evaluate.')
            continue
        template_note, template_dates = '', None
        for name_ in re.findall(r'\$\{([A-Z0-9_]+)\}', logic):
            if name_ in constants:
                logic = logic.replace('${' + name_ + '}', str(constants[name_]))
                template_note = (f'The row names the constant {name_}; its value, {constants[name_]} cents, comes from the '
                                 'workbook tab Superseded EITC TY2024 File, so this version covers tax year 2024.')
                template_dates = tax_year_dates(2024)
        id_j, id_prog = id_parts(aid)
        j = jurisdiction_of(row['jurisdiction']) or ('COOK' if aid.startswith(('fr_chi_cook', 'fr_cook')) else id_j)
        prog = program_of(row['program_code']) or program_of(id_prog or '') or (
            'Cross-program enrollment' if aid.startswith('fr_fed_cross') else None)
        if j not in TREE:
            b.skip(label, loc, f'Jurisdiction "{row["jurisdiction"]}" is not in the jurisdiction list.')
            continue
        if not prog:
            prog = ascii_text(row['program_code']) or 'Unlabeled program'
        DIVIDED.clear()
        try:
            expr = z3_expr(logic)
        except (Unsupported, IndexError) as e:
            b.skip(label, loc, f'The Z3 logic uses a form the engine does not take ({e}).')
            continue
        snip = row['full_source_snippet']
        start = snippet_date(snip, 'effectiveDate')
        end = snippet_date(snip, 'expirationDate')
        if template_dates:
            start, end = template_dates
        notes = [row['description'], template_note, DIVISION_NOTE if DIVIDED else '']
        if row['notes']:
            notes.append(row['notes'])
        notes.append(f'Workbook source file: {row["source_file"]}. Workbook evidence label: {row["evidence_tier"]}.')
        b.add(base_id=aid, jurisdiction=j, program=prog, kind='test', unit='bool', title=row['rule_name'],
              citation=row['statutory_citation'], source_label=label, locator=loc, row=row, start=start, end=end,
              expr=expr, notes=notes, verified_by=CHECKED_BY)


# ---------------------------------------------------------------- workbook: ontology rules (tab 269)


def load_ontology_rules(b: Builder, src: Path):
    path, name = tab(src, '269')
    label = f'{WORKBOOK}, tab {name}'
    for i, row in enumerate(read_csv(path), start=2):
        rid = row['ruleId'].strip()
        loc = f'row {i} ({rid})'
        logic = row['hasLogic'].strip()
        j = jurisdiction_of(row['jurisdiction']) or ('US' if row['scope'].lower() == 'federal' else None)
        prog = program_of(row['program']) or ascii_text(row['program'])
        if not logic:
            b.skip(label, loc, 'The row has no logic.')
            continue
        if j not in TREE:
            b.skip(label, loc, f'Jurisdiction "{row["jurisdiction"]}" is not in the jurisdiction list.')
            continue
        DIVIDED.clear()
        try:
            expr = py_expr(logic)
        except (Unsupported, SyntaxError, ValueError) as e:
            b.skip(label, loc, f'The logic uses a form the engine does not take ({str(e)[:80]}).')
            continue
        if not has_bool_result(expr):
            b.skip(label, loc, 'The logic does not give a true or false result.')
            continue
        notes = [row['hasText'], DIVISION_NOTE if DIVIDED else '', f'Decides: {row["determines"]}.' if row['determines'] else '',
                 f'Modality: {row["modality"]}; domain: {row["domain"]}.',
                 f'Workbook source file: {row["source_file"]}. Workbook evidence label: {row["evidence_tier"]}.']
        cit = '; '.join(x for x in (row['statutoryCitation'], row['federalCitation']) if x.strip())
        b.add(base_id=f'ontology.{rid}', jurisdiction=j, program=prog, kind='test', unit='bool',
              title=ascii_text(row['hasText'])[:200] or rid, citation=cit, source_label=label, locator=loc, row=row,
              expr=expr, notes=notes, verified_by=CHECKED_BY)


# ---------------------------------------------------------------- workbook: parameter tabs


def param(b, *, label, loc, row, base, j, prog, unit, value, title, citation, start=None, end=None, notes=(),
          tier=3, snippet=None, url=None, verified_by=CHECKED_BY, verified_at=None):
    if value is None or value == '' or j not in TREE:
        if j not in TREE:
            b.skip(label, loc, f'Jurisdiction "{j}" is not in the jurisdiction list.')
        return None
    return b.add(base_id=base, jurisdiction=j, program=prog, kind='parameter', unit=unit, title=title,
                 citation=citation, source_label=label, locator=loc, row=row, start=start, end=end, value=value,
                 notes=notes, tier=tier, snippet=snippet, url=url, verified_by=verified_by, verified_at=verified_at)


def num_value(raw, unit, *, dollars=False, fraction=False):
    if unit == 'cents':
        return money_cents(raw, dollars)
    if unit == 'bool':
        return boolean(raw)
    if unit == 'text':
        t = ascii_text(raw)
        return t or None
    n = number(raw)
    if n is None:
        return None
    if unit == 'percent' and fraction:
        n = n * 100
    return whole(round(n, 6))


def wb_label(name):
    return f'{WORKBOOK}, tab {name}'


def table_tab(b, src, number, *, prog, base, jcol=None, jfixed='US', keycols=(), values=(), cite=None, citefixed='',
              start=None, startfixed=None, end=None, notecols=(), title_fmt=None, progcol=None, skip_row=None,
              dates=None):
    """One parameter per row and value column. values: (column, unit, key suffix, options)."""
    path, name = tab(src, number)
    label = wb_label(name)
    for i, row in enumerate(read_csv(path), start=2):
        if skip_row and skip_row(row):
            continue
        j = jurisdiction_of(row[jcol]) if jcol else jfixed
        if jcol and j is None and str(row.get('jurisdictionLayer', '')).lower() == 'federal':
            j = 'US'
        if jcol and j is None and re.search(r'NOTE', str(row[jcol])):
            b.skip(wb_label(tab(src, number)[1]), f'row {i}', 'A note row in the sheet, not a rule value.')
            continue
        p = (program_of(row[progcol]) or ascii_text(row[progcol])) if progcol else prog
        keys = [slug(str(row[k])) for k in keycols if str(row.get(k, '')).strip()]
        s = iso(row[start]) if start else startfixed
        e = iso(row[end]) if end else None
        if dates:
            s, e = dates(row)
        for col, unit, suffix, opts in values:
            raw = row.get(col, '')
            if str(raw).strip() == '':
                continue
            v = num_value(raw, unit, **opts)
            if v is None:
                v2 = ascii_text(raw)
                if not v2:
                    continue
                unit2, v = 'text', v2
            else:
                unit2 = unit
            ident = '.'.join(x for x in [base, *keys, suffix] if x)
            title = (title_fmt(row, col) if title_fmt else f'{name}: {suffix or col} {" ".join(keys)}').strip()
            notes = [f'{c}: {row[c]}.' for c in notecols if str(row.get(c, '')).strip()]
            notes.append(f'Workbook source file: {row.get("source_file", "")}.')
            param(b, label=label, loc=f'row {i}, column {col}', row=row, base=f'{ident}.{(j or "x").lower()}', j=j,
                  prog=p, unit=unit2, value=v, title=title, citation=(row.get(cite, '') if cite else '') or citefixed,
                  start=s, end=e, notes=notes)


def hh_list_params(b, *, label, loc, row, base, j, prog, raw, unit, dollars, title, citation, start, end, notes):
    """'298,546,785' or '1=238; 2=313' or 'HH<=3:209; HH<=4:223' into one parameter per household size."""
    text = ascii_text(raw)
    pairs = re.findall(r'(?:HH ?<= ?)?(?<!\d)(\d++) ?[=:] ?(\d++(?:\.\d++)?)', text)
    if not pairs:
        pairs = [(str(k), v) for k, v in enumerate([x.strip() for x in text.split(',') if x.strip()], start=1)]
    for size, val in pairs:
        v = money_cents(val, dollars) if unit == 'cents' else whole(float(val))
        param(b, label=label, loc=loc, row=row, base=f'{base}.hh{size}.{j.lower()}', j=j, prog=prog, unit=unit,
              value=v, title=f'{title}, household of {size}' if 'HH<=' not in text else f'{title}, households up to {size}',
              citation=citation, start=start, end=end, notes=notes)


def load_parameter_tabs(b: Builder, src: Path):
    pct = ('percent', {})
    frac = ('percent', {'fraction': True})
    dol = ('cents', {'dollars': True})

    def v(col, kind, suffix, opts=None):
        unit, base_opts = {'pct': pct, 'frac': frac, 'dol': dol}.get(kind, (kind, {}))
        return (col, unit, suffix, {**base_opts, **(opts or {})})

    # 018 Program Parameters
    table_tab(b, src, '018', prog=None, progcol='programCode', base='workbook.program_parameters', jcol='jurisdictionCode',
              keycols=('programCode', 'parameterKey'), values=(v('valueCents', 'cents', 'cents'), v('valuePercent', 'pct', 'pct'),
                                                v('valueText', 'text', 'text')),
              cite='statutoryCitation', start='effectiveDate', end='expiresAt', notecols=('sourcePublication', 'agiBasis'),
              title_fmt=lambda r, c: f'{r["programCode"]} {r["parameterKey"]}')
    # 029 WIC income limits
    path, name = tab(src, '029')
    for i, row in enumerate(read_csv(path), start=2):
        param(b, label=wb_label(name), loc=f'row {i}', row=row,
              base=f'workbook.wic.monthly_income_limit.hh{row["household_size"]}.us', j='US', prog='WIC', unit='cents',
              value=money_cents(row['monthly_income_limit_dollars'], True),
              title=f'WIC monthly income limit, household of {row["household_size"]} ({row["fpl_percent"]}% FPL)',
              citation=row['statutory_citation'], start=iso(row['effective_date']),
              notes=[f'Formula: {row["formula"]}.', f'Workbook source file: {row["source_file"]}.'])
    # 032 State SNAP options
    table_tab(b, src, '032', prog='SNAP', base='workbook.state_snap_options', jcol='jurisdictionCode',
              values=(v('suaCents', 'cents', 'standard_utility_allowance'), v('heatingCoolingCents', 'cents', 'heating_cooling_allowance'),
                      v('phoneCents', 'cents', 'telephone_allowance'), v('hasBbce', 'bool', 'broad_based_categorical_eligibility'),
                      v('bbceGrossLimitPct', 'pct', 'bbce_gross_income_limit_pct')),
              cite='statutoryCitation', notecols=('notes',),
              title_fmt=lambda r, c: f'{r["jurisdictionName"]} SNAP {c}')
    # 048 ABAWD waivers
    table_tab(b, src, '048', prog='SNAP', base='workbook.abawd_waivers', jcol='jurisdictionCode', keycols=('waiverNumber',),
              values=(v('fplThresholdOverridePercent', 'pct', 'fpl_threshold_override_pct'), v('isActive', 'bool', 'in_effect')),
              cite='federalCitation', start='startDate', end='endDate', notecols=('waiverName', 'waiverType', 'populationDescription'),
              title_fmt=lambda r, c: f'{r["waiverName"]}: {c}')
    # 050 and 086 hearing configuration
    for tab_no in ('050', '086'):
        table_tab(b, src, tab_no, prog=None, progcol='programCode', base='workbook.hearing_program_config', jcol='jurisdictionCode',
                  keycols=('programCode',), values=(v('statutoryWindowDays', 'days', 'hearing_request_window_days'),
                                                    v('maxContinuances', 'count', 'max_continuances'),
                                                    v('requireSeparateDecider', 'bool', 'separate_decider_required')),
                  title_fmt=lambda r, c: f'{r["programCode"]} hearing: {c}')
    # 025 jurisdiction configuration detail
    path, name = tab(src, '025')
    for i, row in enumerate(read_csv(path), start=2):
        j = jurisdiction_of(re.sub(r'Configuration$', '', row['config_name']))
        for col, unit, suf in (('bbcePercent', 'percent', 'bbce_gross_income_limit_pct'), ('assetTest', 'bool', 'asset_test_applies')):
            val = num_value(row[col], unit)
            param(b, label=wb_label(name), loc=f'row {i}, column {col}', row=row, base=f'workbook.jurisdiction_config.{suf}.{(j or "x").lower()}',
                  j=j, prog='SNAP', unit=unit, value=val, title=f'{j} SNAP {suf.replace("_", " ")}', citation='',
                  notes=[f'Workbook source file: {row["source_file"]}.'])
    # 026 and 297 notices: timely filing days
    for tab_no, key in (('026', 'noticeType'), ('297', 'noticeType')):
        path, name = tab(src, tab_no)
        for i, row in enumerate(read_csv(path), start=2):
            j = jurisdiction_of(row.get('jurisdictionCode', '')) or 'US'
            p = program_of(row.get('programCode', '')) or 'Notices'
            param(b, label=wb_label(name), loc=f'row {i}', row=row, base=f'workbook.notices.{slug(row[key])}.timely_filing_days.{j.lower()}',
                  j=j, prog=p, unit='days', value=num_value(row['timelyFilingDays'], 'days'),
                  title=f'{row.get("title") or row[key]}: days to respond', citation=row.get('formNumber', ''),
                  notes=[f'Workbook source file: {row["source_file"]}.'])
    # 033 QC risk coefficients
    table_tab(b, src, '033', prog=None, progcol='programCode', base='workbook.qc_risk_coefficients', jcol='jurisdictionCode',
              keycols=('elementCode',), values=(v('multiplier', 'json', 'multiplier'),), cite='calibrationSource',
              notecols=('rationale', 'stateErrorRateBasis'), title_fmt=lambda r, c: f'QC risk multiplier, element {r["elementCode"]}')
    # 051 FNS state options detail
    table_tab(b, src, '051', prog='SNAP', base='workbook.fns_state_options', keycols=('option_code',),
              values=(v('value_description', 'json', ''),), notecols=('option_name', 'eligibility_impact', 'benefit_impact'),
              title_fmt=lambda r, c: r['option_name'])
    # 060 FNS-380 element risk weights
    table_tab(b, src, '060', prog='SNAP', base='workbook.fns380_elements', keycols=('elementCode',),
              values=(v('riskWeight', 'count', 'risk_weight'),), cite='cfrReference',
              title_fmt=lambda r, c: f'FNS-380 element {r["elementCode"]} {r["elementName"]}: risk weight')
    # 064 policy snapshot rules: field and comparison without a value are recorded as text parameters
    path, name = tab(src, '064')
    for i, row in enumerate(read_csv(path), start=2):
        param(b, label=wb_label(name), loc=f'row {i}', row=row, base=f'workbook.policy_snapshot.{slug(row["ruleId"])}.us', j='US',
              prog=program_of(row['ruleId'].split('-')[0]) or 'Policy snapshot', unit='text',
              value=f'{row["fieldName"]} {row["operator"]}', title=f'{row["ruleId"]}: {row["fieldName"]} {row["operator"]}',
              citation=row['statutoryCitation'], start=iso(row['effectiveDate']),
              notes=['The source row names the field and the comparison but not the amount.'])
    # 069 YAML parameters
    path, name = tab(src, '069')
    for i, row in enumerate(read_csv(path), start=2):
        j = jurisdiction_of(row['jurisdiction_code'])
        p = program_of(row['program_file']) or ascii_text(row['program_file'])
        for col, unit in (('value_cents', 'cents'), ('value_percent', 'percent'), ('value_text', 'text')):
            if not row.get(col, '').strip():
                continue
            val = num_value(row[col], unit)
            if val is None:
                unit, val = 'text', ascii_text(row[col])
            param(b, label=wb_label(name), loc=f'row {i}, column {col}', row=row,
                  base=f'workbook.yaml.{slug(row["parameter_key"])}.{(j or "x").lower()}', j=j, prog=p, unit=unit, value=val,
                  title=row['description'] or row['parameter_key'], citation=row['statutory_citation'],
                  start=iso(row['start_date']), end=iso(row['end_date']),
                  notes=[f'Source publication: {row["source_publication"]}.', f'Status in the source: {row["status"]}.'],
                  )
    # 071 SNAP gross income decision table: one limit per household size
    path, name = tab(src, '071')
    for i, row in enumerate(read_csv(path), start=2):
        if not row['rule_id'].endswith('-pass'):
            continue
        param(b, label=wb_label(name), loc=f'row {i}', row=row,
              base=f'workbook.zen_decision_table.{slug(row["rule_id"].replace("-pass", ""))}.us', j='US', prog='SNAP', unit='cents',
              value=money_cents(row['limit_cents'], False), title=row['description'].replace(' - pass', '').replace(' -- pass', ''),
              citation=row['citation'], notes=[f'Table: {row["table"]}.'])
    # 074 fact-check additions (parameter rows)
    path, name = tab(src, '074')
    for i, row in enumerate(read_csv(path), start=2):
        if row.get('parameter_key'):
            for col, unit in (('value_cents', 'cents'), ('value_percent', 'percent')):
                if row.get(col, '').strip():
                    param(b, label=wb_label(name), loc=f'row {i}', row=row,
                          base=f'workbook.yaml.{slug(row["parameter_key"])}.{(jurisdiction_of(row["jurisdiction_code"]) or "x").lower()}',
                          j=jurisdiction_of(row['jurisdiction_code']), prog=program_of(row['program_file']) or row['program_file'],
                          unit=unit, value=num_value(row[col], unit), title=row['description'], citation=row['statutory_citation'],
                          start=iso(row['start_date']), end=iso(row.get('end_date', '')),
                          notes=[row['_factcheck_note'], f'Source publication: {row["source_publication"]}.'])
        elif row.get('axiom_id') and row.get('rule_name'):
            m = re.search(r'\$([\d,]+)', row['rule_name'])
            if m:
                param(b, label=wb_label(name), loc=f'row {i}', row=row, base=f'workbook.factcheck.{slug(row["axiom_id"])}.us', j='US',
                      prog='SSI', unit='cents', value=money_cents(m.group(1), True), title=row['rule_name'],
                      citation=row['statutory_citation'], start='2026-01-01', notes=[row['_factcheck_note']])
            else:
                b.skip(wb_label(name), f'row {i}', 'A fact-check note with no value to load.')
        else:
            b.skip(wb_label(name), f'row {i}', 'A flagged discrepancy note, not a rule value.')
    # 076 CCDF copay schedule
    table_tab(b, src, '076', prog='Child care assistance (CCDF)', base='workbook.ccdf_copay', jcol='jurisdictionCode',
              keycols=('incomeTierMaxPercent',), values=(v('copayRatePercent', 'pct', 'copay_rate_pct'),), cite='citation',
              title_fmt=lambda r, c: f'CCDF copay rate for income up to {r["incomeTierMaxPercent"]}%')
    # 077 NY CCDF income limits
    table_tab(b, src, '077', prog='Child care assistance (CCDF)', base='workbook.ccdf_income_limit', jcol='jurisdictionCode',
              keycols=('householdSize',), values=(v('thresholdPercent', 'pct', 'smi_pct'),), cite='cfrCitation',
              notecols=('policyReference', 'formula_note'), dates=lambda r: (fy_dates(r['fiscalYear'])[0], None),
              title_fmt=lambda r, c: f'NY child care income limit, household of {r["householdSize"]} (% of SMI)')
    # 079 CHIP income limits
    table_tab(b, src, '079', prog='CHIP', base='workbook.chip_income_limit', jcol='jurisdictionCode',
              values=(v('fplPercent', 'pct', 'fpl_pct'),), cite='citation', notecols=('notes',),
              title_fmt=lambda r, c: f'{r["jurisdictionCode"]} CHIP income limit (% FPL)')
    # 087 education credits
    table_tab(b, src, '087', prog=None, progcol='creditType', base='workbook.education_credit', keycols=('creditType',),
              values=tuple(v(c, 'cents', slug(c)) for c in ('maxCredit_cents', 'expenseLimit_cents', 'phaseOutStartSingle_cents',
                                                          'phaseOutEndSingle_cents', 'phaseOutStartMfj_cents', 'phaseOutEndMfj_cents'))
              + (v('refundablePortion', 'frac', 'refundable_portion_pct'), v('maxYears', 'count', 'max_years')),
              cite='statutoryCitation', dates=lambda r: tax_year_dates(r['taxYear']),
              title_fmt=lambda r, c: f'{r["creditType"]} TY{r["taxYear"]}: {c}')
    # 113 SNAP and TANF jurisdiction configuration
    path, name = tab(src, '113')
    for i, row in enumerate(read_csv(path), start=2):
        j = jurisdiction_of(row['jurisdictionCode'])
        lab = wb_label(name)
        if j is None:
            b.skip(lab, f'row {i}', 'A note row in the sheet, not a rule value.')
            continue
        nt = [row['notes'], f'Workbook source file: {row["source_file"]}.']
        for col, unit, suf, opts in (('standardUtilityAllowance', 'cents', 'standard_utility_allowance', {'dollars': True}),
                                     ('heatingCoolingAllowance', 'cents', 'heating_cooling_allowance', {'dollars': True}),
                                     ('phoneAllowance', 'cents', 'telephone_allowance', {'dollars': True}),
                                     ('hasBroadBasedCatEl', 'bool', 'broad_based_categorical_eligibility', {}),
                                     ('broadBasedCatElGrossLimit', 'percent', 'bbce_gross_income_limit_pct', {'fraction': True}),
                                     ('hasExpandedEligibility', 'bool', 'expanded_eligibility', {}),
                                     ('stateSupplementSSI', 'cents', 'ssi_state_supplement', {'dollars': True}),
                                     ('tanfIncomePercent', 'percent', 'tanf_income_limit_fpl_pct', {'fraction': True})):
            prog = 'TANF' if 'tanf' in suf else ('SSI' if 'ssi' in suf else 'SNAP')
            param(b, label=lab, loc=f'row {i}, column {col}', row=row, base=f'workbook.snap_tanf_config.{suf}.{(j or "x").lower()}',
                  j=j, prog=prog, unit=unit, value=num_value(row[col], unit, **opts), title=f'{row["jurisdictionName"]} {suf.replace("_", " ")}',
                  citation='', notes=nt)
        if row['tanfBenefitOverrides_by_hh_size'].strip() and j in TREE:
            hh_list_params(b, label=lab, loc=f'row {i}, column tanfBenefitOverrides_by_hh_size', row=row,
                           base='workbook.snap_tanf_config.tanf_max_benefit', j=j, prog='TANF', raw=row['tanfBenefitOverrides_by_hh_size'],
                           unit='cents', dollars=True, title=f'{row["jurisdictionName"]} TANF maximum benefit', citation='',
                           start=None, end=None, notes=nt)
    # 114 and 115 LIHEAP and CCDF configuration
    for tab_no, prog, key in (('114', 'LIHEAP', 'liheap'), ('115', 'Child care assistance (CCDF)', 'ccdf')):
        table_tab(b, src, tab_no, prog=prog, base=f'workbook.{key}_config', jcol='jurisdictionCode',
                  values=(v('incomeThresholdPercent', 'pct', 'income_limit_pct'), v('incomeThresholdType', 'text', 'income_limit_basis')),
                  cite='citation', notecols=('notes', 'annotation'),
                  title_fmt=lambda r, c, prog=prog: f'{r["jurisdictionCode"]} {prog} {"income limit (% of " + r["incomeThresholdType"] + ")" if c == "incomeThresholdPercent" else "income limit basis"}')
    # 116 fiscal year configuration
    path, name = tab(src, '116')
    for i, row in enumerate(read_csv(path), start=2):
        s, e = fy_dates(row['fiscalYear'])
        lab, nt = wb_label(name), [f'Source note: {row["source_note"]}.', f'Workbook source file: {row["source_file"]}.']
        fy = slug(row['fiscalYear'])
        for col, prog, unit, base, title, fr in (
                ('snap_maxAllotments', 'SNAP', 'cents', 'max_allotment', 'SNAP maximum allotment', None),
                ('snap_standardDeductions', 'SNAP', 'cents', 'standard_deduction', 'SNAP standard deduction', None),
                ('tanf_maxBenefits', 'TANF', 'cents', 'tanf_max_benefit', 'TANF maximum benefit', None)):
            raw = row[col]
            if re.search(r'\d', raw) and not raw.startswith('('):
                hh_list_params(b, label=lab, loc=f'row {i}, column {col}', row=row, base=f'workbook.fiscal_year_config.{fy}.{base}',
                               j='US', prog=prog, raw=raw, unit=unit, dollars=True, title=f'{title} {row["fiscalYear"]}',
                               citation='', start=s, end=e, notes=nt)
        for col, prog, unit, opts in (('snap_additionalPersonAllotment', 'SNAP', 'cents', {'dollars': True}),
                                      ('snap_shelterDeductionCap', 'SNAP', 'cents', {'dollars': True}),
                                      ('snap_minimumBenefit', 'SNAP', 'cents', {'dollars': True}),
                                      ('medicaid_expansionFPLPercent', 'Medicaid', 'percent', {'fraction': True}),
                                      ('ssi_federalBenefitRate', 'SSI', 'cents', {'dollars': True}),
                                      ('ssi_federalBenefitRateCouple', 'SSI', 'cents', {'dollars': True}),
                                      ('tanf_fplIncomePercent', 'TANF', 'percent', {'fraction': True})):
            param(b, label=lab, loc=f'row {i}, column {col}', row=row, base=f'workbook.fiscal_year_config.{fy}.{slug(col)}.us', j='US',
                  prog=prog, unit=unit, value=num_value(row[col], unit, **opts), title=f'{col} {row["fiscalYear"]}', citation='',
                  start=s, end=e, notes=nt)
    # 117 PHL BSRP 80% AMI
    table_tab(b, src, '117', prog='Philadelphia Basic Systems Repair Program', base='workbook.phl_bsrp_ami_80pct', jfixed='PHL',
              keycols=('householdSize',), values=(v('ami80pct_dollars', 'dol', 'annual_income_limit'),),
              notecols=('evidence_tier',), title_fmt=lambda r, c: f'Philadelphia BSRP income limit (80% AMI), household of {r["householdSize"]}')
    # 118 jurisdiction EITC table
    table_tab(b, src, '118', prog='Earned Income Tax Credit', base='workbook.state_eitc', jcol='jurisdictionCode', keycols=('taxYear',),
              values=(v('rateAsFraction', 'frac', 'pct_of_federal'), v('isRefundable', 'bool', 'refundable')), cite='statutoryCitation',
              dates=lambda r: (iso(r['effectiveDate']) or tax_year_dates(r['taxYear'])[0], tax_year_dates(r['taxYear'])[1]),
              notecols=('notes',), title_fmt=lambda r, c: f'{r["jurisdictionCode"]} EITC TY{r["taxYear"]}: {c}')
    # 119 State median income CY2025
    table_tab(b, src, '119', prog='State median income', base='workbook.smi_cy2025', jcol='jurisdictionCode', keycols=('householdSize',),
              values=(v('monthlyDollars', 'dol', 'monthly'),), notecols=('evidence_tier',),
              title_fmt=lambda r, c: f'{r["jurisdictionCode"]} state median income, household of {r["householdSize"]} (monthly)')
    # 121 appeal deadlines
    table_tab(b, src, '121', prog='Fair hearings', base='workbook.jurisdiction_contacts', jcol='jurisdictionCode',
              values=(v('appealDeadlineDays', 'days', 'appeal_deadline_days'),), start='effectiveDate', notecols=('source_note',),
              title_fmt=lambda r, c: f'{r["displayName"]} appeal deadline (days)')
    # 122 Federal EITC TY2025
    table_tab(b, src, '122', prog='Earned Income Tax Credit', base='workbook.federal_eitc', keycols=('filingStatus', 'qualifyingChildren'),
              values=(v('maxAgi', 'dol', 'max_agi'), v('phaseInRate', 'frac', 'phase_in_rate_pct'), v('phaseOutRate', 'frac', 'phase_out_rate_pct'),
                      v('maxCredit', 'dol', 'max_credit'), v('earnedIncomeThreshold', 'dol', 'earned_income_threshold'),
                      v('phaseOutStart', 'dol', 'phase_out_start'), v('investmentIncomeLimit', 'dol', 'investment_income_limit')),
              dates=lambda r: tax_year_dates(r['taxYear']), notecols=('evidence_tier',),
              title_fmt=lambda r, c: f'Federal EITC TY{r["taxYear"]}, {r["filingStatus"]}, {r["qualifyingChildren"]} children: {c}')
    # 123 CalEITC TY2025
    table_tab(b, src, '123', prog='Earned Income Tax Credit', base='workbook.caleitc', jfixed='CA', keycols=('minChildren',),
              values=(v('phaseInRate', 'frac', 'phase_in_rate_pct'), v('phaseInEndCents', 'cents', 'phase_in_end'),
                      v('maxCreditCents', 'cents', 'max_credit'), v('phaseOutStartCents', 'cents', 'phase_out_start'),
                      v('phaseOutEndCents', 'cents', 'phase_out_end')),
              dates=lambda r: tax_year_dates(r['taxYear']), notecols=('evidence_tier',),
              title_fmt=lambda r, c: f'CalEITC TY{r["taxYear"]}, {r["minChildren"]} children: {c}')
    # 124 SNAP fallback constants
    path, name = tab(src, '124')
    for i, row in enumerate(read_csv(path), start=2):
        s, e = fy_dates(row['fiscal_year'])
        for col in row:
            if not col.startswith('SNAP_') or not row[col].strip():
                continue
            raw = row[col]
            if ',' in raw or ':' in raw:
                hh_list_params(b, label=wb_label(name), loc=f'row {i}, column {col}', row=row, base=f'workbook.snap_fallback.{slug(col)}',
                               j='US', prog='SNAP', raw=raw, unit='cents', dollars=True, title=col, citation='', start=s, end=e,
                               notes=[row['purpose']])
            else:
                n = number(raw)
                unit = 'percent' if n is not None and n <= 2 and '.' in raw else 'cents'
                val = whole(n * 100) if n is not None else None
                param(b, label=wb_label(name), loc=f'row {i}, column {col}', row=row, base=f'workbook.snap_fallback.{slug(col)}.us', j='US',
                      prog='SNAP', unit=unit, value=val, title=col, citation='', start=s, end=e, notes=[row['purpose']])
    # 202 regulatory constants and 239 federal policy constants
    for tab_no in ('202', '239'):
        path, name = tab(src, tab_no)
        for i, row in enumerate(read_csv(path), start=2):
            raw = ascii_text(row['value'])
            n = number_parse(raw)
            prog = program_of(row['constant_name'].split('_')[0]) or 'Regulatory constants'
            if n is None and raw.startswith('['):
                vals = [x.strip() for x in raw.strip('[]').split(',') if x.strip()]
                try:
                    val, unit = [whole(float(x.replace('_', ''))) for x in vals], 'json'
                except ValueError:
                    val, unit = raw, 'text'
            elif n is None:
                val, unit = raw, 'text'
            else:
                val, unit = whole(n), 'json'
            param(b, label=wb_label(name), loc=f'row {i}', row=row, base=f'workbook.constants.{slug(row["constant_name"])}.us', j='US',
                  prog=prog, unit=unit, value=val, title=row['constant_name'], citation=row.get('citation_context', ''),
                  notes=[f'Workbook source file: {row["source_file"]}.',
                         'The source gives the value without a unit; it is kept as written.'])
    # 204 TANF need standards
    table_tab(b, src, '204', prog='TANF', base='workbook.tanf_need_standard', jcol='jurisdictionCode', keycols=('householdSize',),
              values=(v('needStandard', 'dol', 'monthly'),),
              title_fmt=lambda r, c: f'{r["jurisdictionCode"]} TANF need standard, household of {r["householdSize"]} (monthly)')
    # 205 SSI state supplements
    table_tab(b, src, '205', prog='SSI', base='workbook.ssi_state_supplement', jcol='jurisdictionCode',
              values=(v('individual', 'dol', 'individual'), v('couple', 'dol', 'couple')), cite='citation',
              title_fmt=lambda r, c: f'{r["jurisdictionCode"]} SSI state supplement, {c} (monthly)')
    # 206, 207, 209 federal EITC tables
    table_tab(b, src, '206', prog='Earned Income Tax Credit', base='workbook.eitc_rates', keycols=('taxYear', 'qualifyingChildren'),
              values=(v('rate', 'frac', 'credit_rate_pct'), v('maxCredit', 'dol', 'max_credit')), dates=lambda r: tax_year_dates(r['taxYear']),
              title_fmt=lambda r, c: f'Federal EITC TY{r["taxYear"]}, {r["qualifyingChildren"]} children: {c}')
    table_tab(b, src, '207', prog='Earned Income Tax Credit', base='workbook.eitc_ty2025_thresholds', keycols=('filingStatus', 'qualifyingChildren'),
              values=(v('phase_in_end', 'dol', 'phase_in_end'), v('phase_out_start', 'dol', 'phase_out_start'),
                      v('phase_out_end', 'dol', 'phase_out_end'), v('max_credit', 'dol', 'max_credit')),
              dates=lambda r: tax_year_dates(2025),
              title_fmt=lambda r, c: f'Federal EITC TY2025, {r["filingStatus"]}, {r["qualifyingChildren"]} children: {c}')
    table_tab(b, src, '209', prog='Earned Income Tax Credit', base='workbook.eitc_bracket_params', keycols=('taxYear', 'qualifyingChildren'),
              values=(v('rate', 'frac', 'credit_rate_pct'), v('maxCredit', 'dol', 'max_credit'), v('phaseOutStartSingle', 'dol', 'phase_out_start_single'),
                      v('phaseOutEndSingle', 'dol', 'phase_out_end_single'), v('phaseOutStartMfj', 'dol', 'phase_out_start_mfj'),
                      v('phaseOutEndMfj', 'dol', 'phase_out_end_mfj')), dates=lambda r: tax_year_dates(r['taxYear']),
              title_fmt=lambda r, c: f'Federal EITC TY{r["taxYear"]}, {r["qualifyingChildren"]} children: {c}')
    # 208 and 210 state EITC percentages
    table_tab(b, src, '208', prog='Earned Income Tax Credit', base='workbook.state_eitc_ty2024', jcol='jurisdictionCode',
              values=(v('pctOfFederal', 'frac', 'pct_of_federal'),), cite='citation_note', dates=lambda r: tax_year_dates(2024),
              title_fmt=lambda r, c: f'{r["jurisdictionCode"]} EITC TY2024 (% of federal)')
    path, name = tab(src, '210')
    for i, row in enumerate(read_csv(path), start=2):
        j = jurisdiction_of(row['abbr'])
        rate = number(row['rate'])
        param(b, label=wb_label(name), loc=f'row {i}, column rate', row=row, base=f'workbook.national_state_eitc.pct_of_federal.{(j or "x").lower()}',
              j=j, prog='Earned Income Tax Credit', unit='percent' if rate is not None else 'text',
              value=whole(rate) if rate is not None else ascii_text(row['rate']), title=f'{row["state"]} EITC (% of federal)',
              citation=row['citation'], notes=[row['note']])
        param(b, label=wb_label(name), loc=f'row {i}, column refundable', row=row, base=f'workbook.national_state_eitc.refundable.{(j or "x").lower()}',
              j=j, prog='Earned Income Tax Credit', unit='bool', value=boolean(row['refundable']), title=f'{row["state"]} EITC refundable',
              citation=row['citation'])
    # 212 jurisdiction energy programs
    table_tab(b, src, '212', prog='LIHEAP', base='workbook.energy_programs', jcol='jurisdictionCode',
              values=(v('incomeLimitValue', 'pct', 'income_limit_pct'), v('incomeLimitType', 'text', 'income_limit_basis')),
              cite='citation', notecols=('stateDisplayName', 'applicationSeason', 'components'),
              title_fmt=lambda r, c: f'{r["stateDisplayName"]}: {"income limit (% of " + r["incomeLimitType"] + ")" if c == "incomeLimitValue" else "income limit basis"}')
    # 247 EITC screening tables
    table_tab(b, src, '247', prog='Earned Income Tax Credit', base='workbook.eitc_screening_ty2025', keycols=('qualifying_children',),
              values=(v('income_limit_dollars_single_hoh', 'dol', 'income_limit_single_hoh'), v('max_credit_dollars', 'dol', 'max_credit')),
              cite='citation', dates=lambda r: tax_year_dates(2025),
              title_fmt=lambda r, c: f'EITC TY2025 screening, {r["qualifying_children"]} children: {c}')
    # 248 ACA applicable percentage table
    table_tab(b, src, '248', prog='ACA premium tax credit', base='workbook.aca_applicable_pct', keycols=('fpl_lower_bound_pct', 'fpl_upper_bound_pct'),
              values=(v('applicable_pct', 'frac', 'applicable_pct'),), cite='citation',
              title_fmt=lambda r, c: f'ACA applicable percentage, {r["fpl_lower_bound_pct"]}-{r["fpl_upper_bound_pct"]}% FPL')
    # 256 program case deadlines
    path, name = tab(src, '256')
    for i, row in enumerate(read_csv(path), start=2):
        p = program_of(row['program']) or ascii_text(row['programLabel'] or row['program'])
        for col, unit, cite in (('determinationDays', 'days', 'determinationCfr'), ('renewalPeriodDays', 'days', 'renewalCfr'),
                                ('certificationPeriodMonths', 'months', 'renewalCfr'), ('changeReportingDays', 'days', 'changeReportingCfr'),
                                ('hearingRequestDays', 'days', 'hearingCfr')):
            param(b, label=wb_label(name), loc=f'row {i}, column {col}', row=row, base=f'workbook.case_deadlines.{slug(row["program"])}.{slug(col)}.us',
                  j='US', prog=p, unit=unit, value=num_value(row[col], unit), title=f'{row["programLabel"]}: {col}',
                  citation=row[cite], notes=[f'Hearing timeframe: {row["hearingTimeframe"]}.'] if col == 'hearingRequestDays' else [])
    # 262 QC policy thresholds
    path, name = tab(src, '262')
    for i, row in enumerate(read_csv(path), start=2):
        j = jurisdiction_of(row['jurisdiction_code'])
        p = program_of(row['program_code']) or 'SNAP'
        for col, unit in (('value_cents', 'cents'), ('value_pct', 'percent')):
            if row[col].strip():
                param(b, label=wb_label(name), loc=f'row {i}, column {col}', row=row,
                      base=f'workbook.qc_policy_thresholds.{slug(row["program_code"])}.{slug(row["threshold_key"])}.{(j or "x").lower()}',
                      j=j, prog=p, unit=unit, value=num_value(row[col], unit), title=row['threshold_key'],
                      citation=row['citation_or_note'], notes=[f'Workbook source file: {row["source_file"]}.'])
    # 306 TANF adapter specs and 307 energy assistance ranges
    table_tab(b, src, '306', prog='TANF', base='workbook.tanf_adapter', jcol='jurisdictionCode',
              values=(v('incomeFPLPct', 'pct', 'income_limit_fpl_pct'), v('assetLimit', 'dol', 'asset_limit'),
                      v('timeLimitMonths', 'months', 'time_limit_months'), v('workHoursRequired', 'count', 'work_hours_weekly'),
                      v('benefitMax', 'dol', 'max_benefit_monthly')),
              title_fmt=lambda r, c: f'{r["jurisdictionCode"]} TANF: {c}')
    table_tab(b, src, '307', prog='LIHEAP', base='workbook.energy_assistance_ranges', jcol='jurisdictionCode', keycols=('field',),
              values=(v('value', 'dol', ''),), title_fmt=lambda r, c: f'{r["jurisdictionCode"]} energy assistance {r["field"]}')
    # 316 document retention
    table_tab(b, src, '316', prog=None, progcol='programCode', base='workbook.document_retention', keycols=('programCode',),
              values=(v('retentionYears', 'count', 'retention_years'),), title_fmt=lambda r, c: f'{r["programCode"]} document retention (years)')
    # 346 and 348 cost share and liability tiers
    table_tab(b, src, '346', prog='SNAP', base='workbook.hr1_cost_share', keycols=('tier',),
              values=(v('statePERRangeLow', 'frac', 'state_per_low_pct'), v('statePERRangeHigh', 'frac', 'state_per_high_pct'),
                      v('shareRatePct', 'pct', 'state_share_pct'), v('alaskaThresholdLow', 'frac', 'alaska_threshold_low_pct'),
                      v('alaskaThresholdHigh', 'frac', 'alaska_threshold_high_pct')),
              cite='citation', title_fmt=lambda r, c: f'{r["tierLabel"]}: {c}')
    table_tab(b, src, '348', prog='SNAP', base='workbook.obbb_liability', keycols=('tier',),
              values=(v('statePERCondition', 'text', 'condition'), v('liabilityFormula', 'text', 'liability'),
                      v('requiresCAP', 'bool', 'corrective_action_plan_required')),
              cite='citation', title_fmt=lambda r, c: f'{r["tierLabel"]}: {c}')
    # 080 cross-enrollment triggers
    table_tab(b, src, '080', prog='Cross-program enrollment', base='workbook.cross_enrollment_triggers', keycols=('triggerStatus',),
              values=(v('percentOfFpl', 'pct', 'pct_fpl'), v('chipEligible', 'bool', 'chip_eligible'),
                      v('marketplaceEligible', 'bool', 'marketplace_eligible'), v('programsToScreen', 'text', 'programs_to_screen')),
              cite='legalBasis', title_fmt=lambda r, c: f'Cross-enrollment trigger {r["triggerStatus"]}: {c}')
    # 099 ADA compliance deadlines
    path, name = tab(src, '099')
    for i, row in enumerate(read_csv(path), start=2):
        param(b, label=wb_label(name), loc=f'row {i}', row=row, base=f'workbook.ada_deadlines.{slug(row["population_threshold"])}.us', j='US',
              prog='Accessibility', unit='date', value=iso(row['deadline_date']), title=f'{row["regulation_name"]}: {row["population_threshold"]}',
              citation=row['regulation_name'], notes=[f'WCAG {row["wcag_version"]} level {row["target_level"]}.', row['notes']])
    # 004 case transition rules: each allowed move between case states, as text
    path, name = tab(src, '004')
    for i, row in enumerate(read_csv(path), start=2):
        param(b, label=wb_label(name), loc=f'row {i}', row=row,
              base=f'workbook.case_transitions.{slug(row["program_scope"])}.{slug(row["from_state"])}.{slug(row["event_type"])}.us',
              j='US', prog=program_label(row['program_scope']) if row['program_scope'] != 'base' else 'Case lifecycle', unit='text',
              value=f'{row["from_state"]} -> {row["event_type"]} -> {row["to_state"]}',
              title=f'Case moves from {row["from_state"]} to {row["to_state"]} on {row["event_type"]}', citation='',
              notes=[f'Workbook source file: {row["source_file"]}.'])
    # 061 jurisdiction profiles and 068 WIC adjunct jurisdictions: SNAP BBCE gross income limit
    for tab_no, jcol, cites in (('061', 'jurisdiction_code_normalized', 'snap_citation'), ('068', 'jurisdiction_code', None)):
        table_tab(b, src, tab_no, prog='SNAP', base='workbook.state_snap_options', jcol=jcol,
                  values=(v('snap_bbce_percent', 'pct', 'bbce_gross_income_limit_pct'),), cite=cites,
                  notecols=('_factcheck_note',), title_fmt=lambda r, c, jcol=jcol: f'{r[jcol]} SNAP bbce gross income limit pct')
    # 120 jurisdiction risk profiles
    table_tab(b, src, '120', prog='SNAP', base='workbook.jurisdiction_risk_profiles', jcol='jurisdictionCode',
              values=(v('highEarnerThreshold', 'json', 'high_earner_threshold'), v('shelterCheckRequired', 'bool', 'shelter_check_required'),
                      v('wageFrequencyCheck', 'bool', 'wage_frequency_check'), v('latencyDaysLimit', 'days', 'latency_days_limit'),
                      v('requireNomiCheck', 'bool', 'nomi_check_required')),
              title_fmt=lambda r, c: f'{r["jurisdictionCode"]} QC risk profile: {c}')


def number_parse(raw: str):
    s = raw.replace('_', '').replace(',', '')
    try:
        return float(s)
    except ValueError:
        return None


# ---------------------------------------------------------------- register and Drive sources


UNIT_MAP = {'cents': ('cents', 1), 'bps': ('percent', 0.01), 'ppm': ('percent', 0.0001), 'count': ('count', 1),
            'months': ('months', 1), 'years': ('count', 1), 'boolean_int': ('bool', None)}


def load_register(b: Builder, src: Path):
    path = src / 'drive' / 'parameters-449' / 'webflow_cms_parameters_449.csv'
    reg310 = set()
    rpath = next((src / 'drive' / 'register-310').glob('*.csv'), None) if (src / 'drive' / 'register-310').exists() else None
    if rpath:
        for r in read_csv(rpath):
            reg310.add((r['Jurisdiction'].strip().upper(), r['Param_Key'].strip(), r['Dimension'].strip(), r['Effective_From'][:10]))
    for i, row in enumerate(read_csv(path), start=2):
        j = jurisdiction_of(row['Jurisdiction'])
        unit, scale = UNIT_MAP[row['Unit']]
        raw = int(float(row['Integer Value']))
        val = bool(raw) if unit == 'bool' else whole(raw * scale)
        dim = row['Dimension'].strip()
        key = (row['Jurisdiction'].strip().upper(), row['Parameter Key'].strip(), dim, row['Effective From'][:10])
        in310 = key in reg310
        label = ('01_v2_Quote_Attested_Parameter_Register, tab Parameters_310' if in310
                 else 'webflow_cms_parameters_449.csv (quote-attested parameter set, 449 rows)')
        end = iso(row['Effective To'])
        notes = [f'Unit in the source: {row["Unit"]}.' if row['Unit'] in ('bps', 'ppm', 'years', 'boolean_int') else '',
                 'Also in webflow_cms_parameters_449.csv.' if in310 else '',
                 'The source gives the end as the first day the value no longer applies; the engine stores the last day it applies.']
        prog_word = row['Parameter Key'].split('_')[0]
        prog = program_of(prog_word) or program_of(row['Parameter Key']) or 'Policy parameters'
        b.add(base_id=f'register.{slug(row["Parameter Key"])}.{slug(dim)}.{(j or "x").lower()}', jurisdiction=j, program=prog,
              kind='parameter', unit=unit, title=ascii_text(row['Name']), citation=row['Citation'], source_label=label,
              locator=f'row {i} ({row["Slug"]})', row=row, start=iso(row['Effective From']), end=day_before(end) if end else None,
              value=val, notes=notes, tier=0, snippet=row['Source Quote'], url=row['Source URL'],
              verified_by='Quote-attested parameter register: each quote matched to its source page (2026-11-30)',
              verified_at='2026-11-30')


def parse_fact_value(raw: str):
    s = ascii_text(raw)
    m = re.match(r'^\$\s*([\d,]+(?:\.\d+)?)\s*(?:/\s*\w+|per \w+|a month|monthly)?$', s)
    if m:
        return 'cents', int(round(float(m.group(1).replace(',', '')) * 100))
    m = re.match(r'^([\d.]+)\s*%$', s)
    if m:
        return 'percent', whole(float(m.group(1)))
    m = re.match(r'^(\d+)\s*days?$', s, re.I)
    if m:
        return 'days', int(m.group(1))
    m = re.match(r'^(\d+)\s*months?$', s, re.I)
    if m:
        return 'months', int(m.group(1))
    if s.lower() in ('yes', 'no', 'true', 'false'):
        return 'bool', s.lower() in ('yes', 'true')
    return 'text', s


def load_fact_registers(b: Builder, src: Path):
    for folder, label in (('fact-register', 'fact_register.xlsx, sheet facts'),
                          ('snap-medicaid-master-register', 'SNAP_Medicaid_Master_Register, sheet facts')):
        path = src / 'drive' / folder / 'facts.csv'
        for i, row in enumerate(read_csv(path), start=2):
            vt = row['value_type']
            if vt.startswith('national_statistic'):
                b.skip(label, f'row {i}', 'A measured outcome (the source labels it "not a rule/threshold").')
                continue
            j = jurisdiction_of(row['jurisdiction']) or ('US' if 'federal' in row['jurisdiction'].lower() else None)
            js = [j] if j else [jurisdiction_of(x) for x in re.split(r'[,;/]', row['jurisdiction'])]
            if not js or None in js:
                b.skip(label, f'row {i}', f'Jurisdiction "{row["jurisdiction"]}" is not in the jurisdiction list.')
                continue
            unit, val = parse_fact_value(row['value'])
            for j in js:
                fact_record(b, folder, label, i, row, j, unit, val, vt)


def fact_record(b, folder, label, i, row, j, unit, val, vt):
    # fiscal_year names the period the value covers; as_of_date is the day it was checked.
    period, as_of = row['fiscal_year'].strip(), row['as_of_date'].strip()
    if re.match(r'^FY\s?\d{4}$', period, re.I):
        start, end = fy_dates(period)
    elif re.match(r'^(TY|CY)\s?\d{4}$', period, re.I):
        start, end = tax_year_dates(period[2:].strip())
    else:
        start, end = iso(as_of), None
    doc = row['source_document']
    b.add(base_id=f'drive.{slug(folder)}.{slug(row["fact"])[:70]}.{j.lower()}', jurisdiction=j,
          program=program_label(row['program']), kind='parameter', unit=unit, title=row['fact'],
          citation=row['source_citation'], source_label=label, locator=f'row {i}', row=row, start=start, end=end,
          value=val, notes=[row['notes'], f'Kind of fact in the source: {vt}.',
                            '' if doc.startswith('http') else f'Source document: {doc}.'],
          url=doc if doc.startswith('https://') else None, verified_by=CHECKED_BY)


def load_business_rules_workbook(b: Builder, src: Path):
    label = 'jawn-business-rules-workbook.xlsx, sheet parameters'
    path = src / 'drive' / 'business-rules-workbook' / 'parameters.csv'
    unit_map = {'percent': 'percent', 'cents per month': 'cents', 'cents': 'cents', 'days': 'days', 'months': 'months',
                'count': 'count', 'hours': 'count', 'boolean': 'bool'}
    for i, row in enumerate(read_csv(path), start=2):
        pid = row['Parameter ID']
        if pid.startswith('EXAMPLE'):
            continue
        j = jurisdiction_of(pid.split('.')[0]) or 'US'
        unit = unit_map.get(row['Unit'].strip().lower(), 'text')
        val = num_value(row['Value'], unit) if unit != 'text' else ascii_text(row['Value'])
        if val is None:
            unit, val = 'text', ascii_text(row['Value'] or row['Detail (tiers or other structure)'])
        prog = program_of(pid.split('.')[1] if '.' in pid else pid) or 'Policy parameters'
        param(b, label=label, loc=f'row {i} ({pid})', row=row, base=f'workbook.yaml.{slug(".".join(pid.split(".")[1:]))}.{j.lower()}',
              j=j, prog=prog, unit=unit, value=val, title=row['Title'], citation=row['Verified citation (primary source)'] or row['Source name'],
              start=iso(row['Valid from']), end=iso(row['Valid to']),
              notes=[row['Decision notes'], f'Detail: {row["Detail (tiers or other structure)"]}.' if row['Detail (tiers or other structure)'] else ''])
    rpath = src / 'drive' / 'business-rules-workbook' / 'rules.csv'
    for i, row in enumerate(read_csv(rpath), start=2):
        if row['Rule ID'].startswith('EXAMPLE'):
            continue
        b.skip('jawn-business-rules-workbook.xlsx, sheet rules', f'row {i} ({row["Rule ID"]})',
               'Written as Given/When/Then text with no expression; the engine needs logic it can evaluate.')


def load_parameters_json(b: Builder, src: Path):
    label = 'parameters.json'
    data = json.loads((src / 'drive' / 'parameters-json' / 'parameters.json').read_text(encoding='utf-8'))
    for n, p in enumerate(data, start=1):
        unit_raw = p.get('unit', '')
        for k, rec in enumerate(p.get('records', []), start=1):
            val = rec.get('value')
            if isinstance(val, bool):
                unit = 'bool'
            elif isinstance(val, (int, float)) and 'USD' in unit_raw:
                unit, val = 'cents', int(round(val * 100))
            elif isinstance(val, (int, float)) and 'percent' in unit_raw.lower():
                unit = 'percent'
            elif isinstance(val, (int, float)):
                unit = 'json'
            else:
                unit, val = ('json', val) if isinstance(val, (list, dict)) else ('text', ascii_text(val))
            end = rec.get('effective_to')
            for jraw in rec.get('jurisdiction_group', ['US']):
                j = jurisdiction_of(jraw)
                param(b, label=label, loc=f'entry {n} ({p["param_key"]}), record {k}', row={**p, 'records': [rec]},
                      base=f'drive.parameters_json.{slug(p["param_key"])}.{(j or "x").lower()}', j=j,
                      prog=program_of(p.get('program_code', '')) or 'Cross-program enrollment', unit=unit, value=val,
                      title=p.get('label', p['param_key']), citation=p.get('authority_citation', ''),
                      start=iso(rec.get('effective_from')), end=None if not end or end.startswith('9999') else iso(end),
                      url=p.get('authority_url') if str(p.get('authority_url', '')).startswith('https://') else None,
                      notes=[f'Unit in the source: {unit_raw}.', f'Verification status in the source: {rec.get("verification_status", "")}.'])


def load_waivers(b: Builder, src: Path):
    folder = src / 'drive' / 'snap-waivers'
    sets = (
        ('snap-certification-waivers-june-2025__certification-waivers.csv', 'SNAP-Certification-Waivers-June-2025.xlsx', 4,
         ('State ', 'Title', 'Implementation Date*', 'Expiration Date')),
        ('snap-ebt-waivers-092823__state-ebt-waivers.csv', 'snap-ebt-waivers-092823.xlsx, sheet state EBT waivers', 0,
         ('State', 'Waiver Type', 'Implementation', 'Expiration')),
        ('snap-ebt-waivers-092823__retailer-waivers.csv', 'snap-ebt-waivers-092823.xlsx, sheet retailer waivers', 2,
         ('State', 'Waiver Type', 'Implementation', 'Expiration')),
        ('snap-state-administration-waivers-05122025__sab-waivers-10-19.csv', 'snap-state-administration-waivers-05122025.xlsx', 0,
         ('State', 'Waiver Title', 'Implementation', 'Expiration')),
    )
    for fname, label, header_row, (scol, tcol, icol, ecol) in sets:
        with (folder / fname).open(encoding='utf-8-sig', newline='') as f:
            raw = list(csv.reader(f))
        header = raw[header_row]
        for n, cells in enumerate(raw[header_row + 1:], start=header_row + 2):
            row = dict(zip(header, cells))
            if not row.get(scol, '').strip() or not row.get(tcol, '').strip():
                continue
            j = jurisdiction_of(row[scol])
            if j is None:
                b.skip(label, f'row {n}', f'"{row[scol][:40]}" is not a jurisdiction (a note line in the sheet).')
                continue
            title = ascii_text(row[tcol])
            status = ascii_text(row.get('Status', 'Approved'))
            param(b, label=label, loc=f'row {n}', row=row, base=f'drive.snap_waivers.{slug(title)[:60]}.{j.lower()}', j=j,
                  prog='SNAP', unit='bool', value=True, title=f'{j} SNAP waiver: {title}'[:200],
                  citation=f'USDA FNS {label.split(",")[0]} (waiver list)', start=iso(row.get(icol, '')), end=iso(row.get(ecol, '')),
                  notes=[f'Status in the source: {status}.' if status else '', row.get('Waiver Type', '') if tcol != 'Waiver Type' else ''],
                  verified_by=None)


# ---------------------------------------------------------------- the two values Graham approved on 2026-12-05


def apply_approved_changes(b: Builder):
    for r in b.records:
        if r['id'] == 'fr_ar_tanf_state_time_limit':
            r['expr'] = {'op': 'le', 'args': [{'fact': 'tanfCountableMonths'}, 12]}
            r['title'] = 'Arkansas TEA - 12-Month State Time Limit (Act 266 of 2023)'
            r['effective'] = {'from': '2024-04-01'}
            snip = 'The 12-month time limits will go into effect on April 1, 2024.'
            r['source'] = {
                'citation': 'Ark. Act 266 of 2023; Arkansas DHS, TEA Work Pays time limit page',
                'snippet': snip, 'snippetHash': sha256(snip),
                'url': 'https://humanservices.arkansas.gov/divisions-shared-services/county-operations/temporary-assistance-for-needy-families/transitional-employment-assistance-tea-work-pays/tea-work-pays-time-limit/',
                'tier': 0, 'verifiedBy': "Graham O'Neill, approved 2026-12-05", 'verifiedAt': '2026-12-05',
            }
            r['notes'] = ascii_text(
                'Changed on Graham\'s yes, 2026-12-05: the workbook row said 24 months (Ark. Code Ann. Sec. 20-76-401). '
                'Act 266 of 2023 cut the TEA and Work Pays limits from 24 to 12 months, effective April 1, 2024. '
                + r.get('notes', ''))
            r['changedBy'] = "Graham O'Neill"
            r['changedAt'] = '2026-12-05'
            r['reason'] = 'Act 266 of 2023 cut the state time limit to 12 months from April 1, 2024.'
    wic = [r for r in b.records if r['id'] == 'workbook.wic.monthly_income_limit.hh1.us']
    if wic:
        old = wic[0]
        old['effective']['to'] = '2026-06-30'
        old['notes'] = (old.get('notes', '') + ' Ends June 30, 2026, when the 2026-2027 WIC income guidelines take effect.').strip()
        snip = 'These guidelines are effective July 1, 2026.'
        new = json.loads(json.dumps(old))
        new.update({
            'effective': {'from': '2026-07-01', 'to': '2027-06-30'}, 'value': 246100,
            'title': 'WIC monthly income limit, household of 1 (185% FPL), July 1, 2026 to June 30, 2027',
            'notes': ascii_text('Changed on Graham\'s yes, 2026-12-05: the workbook has the 2025-2026 figure, $2,413. '
                                '91 FR 23050, income eligibility guidelines table, 48 contiguous States, household of 1, '
                                'monthly, 185 percent: $2,461.'),
            'changedBy': "Graham O'Neill", 'changedAt': '2026-12-05',
            'reason': 'FNS published the 2026-2027 WIC income eligibility guidelines, effective July 1, 2026.',
            'source': {
                'citation': 'USDA FNS, WIC Income Eligibility Guidelines 2026-2027, 91 FR 23050 (FR Doc. 2026-08323)',
                'snippet': snip, 'snippetHash': sha256(snip),
                'url': 'https://www.federalregister.gov/documents/2026/04/29/2026-08323/special-supplemental-nutrition-program-for-women-infants-and-children-wic-20262027-income',
                'tier': 0, 'verifiedBy': "Graham O'Neill, approved 2026-12-05", 'verifiedAt': '2026-12-05',
            },
        })
        b.records.insert(b.records.index(old) + 1, new)


# ---------------------------------------------------------------- proof quotes and links (2026-12-06)

PROOF_BY = 'Proof task, 2026-12-06: quote read on the linked official page'


def value_in_quote(r: dict, quote: str) -> bool:
    """True when the quote states the rule's value, so the quote can stand as the rule's source passage."""
    if r['kind'] != 'parameter' or r['unit'] in ('bool', 'text', 'date', 'json'):
        return True
    v = r.get('value')
    if not isinstance(v, (int, float)) or isinstance(v, bool):
        return True
    nums = {n.replace(',', '').rstrip('.') for n in re.findall(r'\d[\d,]*\.?\d*', quote)}
    forms = {str(whole(v))}
    if r['unit'] == 'cents':
        forms |= {str(whole(round(v / 100, 2))), f'{v / 100:.2f}'}
    if r['unit'] == 'percent':
        forms |= {str(whole(round(v / 100, 6)))}
    return bool(forms & nums)


def apply_proof(b: Builder, path: Path) -> dict:
    rows = {x['id']: x for x in json.loads(path.read_text(encoding='utf-8'))}
    counts = defaultdict(int)
    differ = []
    for r in b.records:
        x = rows.get(r['id'])
        if not x:
            counts['not in proof'] += 1
            continue
        quote, link = ascii_text(x.get('quote', '')), x.get('link', '')
        if x['status'] == 'supports' and quote and link.startswith(('https://', 'http://')):
            if r['source'].get('snippet'):
                counts['supports, kept its own quote'] += 1
                r['notes'] = (r.get('notes', '') + f' Proof task, 2026-12-06: supports; also quoted at {link}.').strip()
            elif value_in_quote(r, quote):
                r['source'].update({'snippet': quote, 'snippetHash': sha256(quote), 'url': link, 'tier': 0,
                                    'verifiedBy': PROOF_BY, 'verifiedAt': '2026-12-06'})
                counts['supports, quote attached'] += 1
            else:
                r['source']['url'] = link
                r['notes'] = (r.get('notes', '') + f' Proof task, 2026-12-06: supports, quoting "{quote[:300]}"; '
                              'the quote does not show the stored figure, so the rule keeps its evidence tier.').strip()
                counts['supports, value not in quote'] += 1
        elif x['status'] == 'differs':
            src_val = ascii_text(x.get('source_value', ''))
            r['notes'] = (r.get('notes', '') + f' Proof task, 2026-12-06: the source differs. Source: {src_val}. '
                          f'Quote: "{quote[:300]}" ({link}). Value left as loaded until Graham decides.').strip()
            if link.startswith(('https://', 'http://')) and not r['source'].get('url'):
                r['source']['url'] = link
            differ.append({'id': r['id'], 'jurisdiction': r['jurisdiction'], 'program': r['program'],
                           'title': r['title'], 'stored': ascii_text(x.get('row_value', '')) or json.dumps(r.get('value', 'logic rule')),
                           'source_value': src_val, 'quote': quote, 'link': link, 'note': ascii_text(x.get('note', '')),
                           'from': r['origin']['repository'].split(', tab ')[-1]})
            counts['differs, noted'] += 1
        else:
            counts['no primary source found'] += 1
    return {'counts': dict(counts), 'differ': differ}


# ---------------------------------------------------------------- output

PRIORITY = ['TANF', 'LIHEAP', 'WIC', 'Child care assistance (CCDF)', 'Medicaid', 'CHIP']


def file_for(program: str) -> str:
    return {'Child care assistance (CCDF)': 'child-care-ccdf', 'Cross-program enrollment': 'cross-program-enrollment'}.get(
        program, slug(program).replace('_', '-'))


def main():
    src, out = checked_path(sys.argv[1]), checked_path(sys.argv[2])
    b = Builder()
    load_z3_rules(b, src)
    load_ontology_rules(b, src)
    load_parameter_tabs(b, src)
    load_register(b, src)
    load_fact_registers(b, src)
    load_business_rules_workbook(b, src)
    load_parameters_json(b, src)
    load_waivers(b, src)
    apply_approved_changes(b)
    proof = apply_proof(b, checked_path(sys.argv[4])) if len(sys.argv) > 4 else None
    # The federal batch of official yearly figures Graham approved on 2026-12-06 (official_yearly_figures.py).
    from official_yearly_figures import apply_official_yearly_figures
    apply_official_yearly_figures(b.records)

    # Versions of one rule in one jurisdiction run one after another: an open version ends the day before the next one
    # starts, as qc_platform's lint asks. Versions that start the same day already have their own ids.
    groups = defaultdict(list)
    for r in b.records:
        groups[(r['id'], r['jurisdiction'])].append(r)
    for g in groups.values():
        g.sort(key=lambda x: x['effective']['from'])
        for prev, nxt in zip(g, g[1:]):
            end = prev['effective'].get('to')
            if not end or end >= nxt['effective']['from']:
                prev['effective']['to'] = day_before(nxt['effective']['from'])
                why = ('it had no end date' if not end else f'its stated end, {end}, ran past that start')
                prev['notes'] = (prev.get('notes', '') + f' Ends the day before the next version starts ({nxt["effective"]["from"]}); {why}.').strip()

    by_program = defaultdict(list)
    for r in b.records:
        by_program[r['program']].append(r)
    # Labels that differ only in case or punctuation share one file name; keep them in one file.
    by_file, label_of = defaultdict(list), {}
    for p_ in PRIORITY + sorted(x for x in by_program if x not in PRIORITY):
        if p_ in by_program:
            name_ = f'{file_for(p_)}.json'
            by_file[name_].extend(by_program[p_])
            label_of.setdefault(name_, p_)
    out.mkdir(parents=True, exist_ok=True)
    manifest = []
    for name, recs_ in by_file.items():
        p = label_of[name]
        body = {'$comment': ascii_text(f'{p} rules loaded from Graham O\'Neill\'s rules workbook, parameter register and rule sheets. '
                                         'Built by scripts/rules-loading/build_loaded_rules.py; see docs/loaded-rules-sources.md.'),
                'rules': recs_}
        (out / name).write_text(json.dumps(body, indent=2, ensure_ascii=True) + '\n', encoding='ascii')
        manifest.append((name, p, len(recs_)))
    # The loader imports every file, in the order above, the way qc-platform-rules.js imports qc_platform's files.
    names = [m[0] for m in manifest]
    ident = lambda n: re.sub(r'[^A-Za-z0-9]', '_', n[:-5])
    lines = ['// Generated by scripts/rules-loading/build_loaded_rules.py. Do not edit by hand; rebuild from the sources.',
             '// Rule files loaded from Graham O\'Neill\'s rules workbook, parameter register and rule sheets, in load order:',
             '// TANF, LIHEAP, WIC, child care, Medicaid and CHIP first, then every other program by name.']
    lines += [f"import {ident(n)} from './{n}' with {{ type: 'json' }};" for n in names]
    lines += ['', '/** Every loaded rule file, by file name, in load order. */', 'export const LOADED_RULE_FILES = {']
    lines += [f"  '{n}': {ident(n)}," for n in names]
    lines += ['};', '']
    (out / 'index.js').write_text('\n'.join(lines), encoding='ascii')
    docs = checked_path(sys.argv[3]) if len(sys.argv) > 3 else out
    docs.mkdir(parents=True, exist_ok=True)
    (docs / 'loaded-rules-not-loaded.json').write_text(json.dumps(b.skipped, indent=2, ensure_ascii=True) + '\n', encoding='ascii')
    counts = defaultdict(lambda: defaultdict(int))
    for r in b.records:
        counts[r['program']][r['jurisdiction']] += 1
    (docs / 'loaded-rules-counts.json').write_text(json.dumps(
        {p: dict(sorted(c.items())) for p, c in sorted(counts.items())}, indent=2, ensure_ascii=True) + '\n', encoding='ascii')
    if proof:
        (docs / 'proof-results.json').write_text(json.dumps(proof, indent=1, ensure_ascii=True) + '\n', encoding='ascii')
        print('proof', proof['counts'])
    for m in manifest:
        print(f'{m[2]:6d}  {m[1]}  ({m[0]})')
    print('total', len(b.records), 'skipped', len(b.skipped))


if __name__ == '__main__':
    main()
