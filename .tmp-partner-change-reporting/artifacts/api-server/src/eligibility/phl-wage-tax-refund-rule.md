# Philadelphia income-based Wage Tax refund

## Scope and source

This rule covers the income-based refund for salaried and hourly wages subject
to Philadelphia Wage Tax. It does not calculate the separate refund for
required work outside Philadelphia, commissioned-employee refunds, or credits
for taxes paid to another municipality.

Philadelphia Code § 19-1508, as amended by Bill No. 200016 (which became law
March 12, 2020), sets the reduced Wage Tax rate for low-income taxpayers.
For Philadelphia residents, the City tax component is 0% from July 1, 2020
onward; the separate PICA tax under Code § 19-2803(1)(a) remains 1.5%.
For nonresidents, § 19-1508 sets the reduced Wage Tax rate at 1.5% from
July 1, 2020 onward. The total reduced rate is therefore 1.5% for both
residents and nonresidents from tax year 2021 onward.

Tax year 2020 is not calculated by this rule: the statutory reduced rate
changed during that calendar year. Claims outside the supported tax years
require staff review.

The City regulation compilation is dated October 31, 2019 and still prints
the earlier half-percentage-point rate. That rate text predates Bill No.
200016 and is superseded by the later enacted Code amendment. This rule uses
§ 19-1508 for the rates and § 19-1703(1)(d) for the petition filing limit.

Each determination is for one annual petition record. The verified record
must include the City payment date, the payment due date, and the petition
filing date. The filing limit runs three calendar years from whichever of the
payment date or due date is later. Z3 compares the petition filing date with
that deadline. Missing or invalid dates prevent an automated determination.

## Calculation

For verified Philadelphia-local Wage Tax wages and withholding:

1. Calculate tax due at the applicable reduced rate:
   `round-half-up(Philadelphia-local taxable wages × 1.5%)`.
2. Calculate the statutory excess:
   `max(0, Philadelphia Wage Tax paid − reduced-rate tax due)`.
3. Limit the result to the lower of the statutory excess, total Wage Tax paid,
   and the verified Revenue-approved refund limit.

All amounts are whole cents. Philadelphia Income Tax Regulations § 408 says
to discard a fractional cent below one-half cent and increase a fractional
cent of one-half or more to the next cent.

## Required verified facts

- Claim tax year and the tax year of the income-eligibility evidence.
- City payment date, payment due date, and petition filing date for the annual
  claim, verified against City account or filing records.
- Philadelphia residency classification. It selects the statutory rate
  components; it does not determine eligibility by itself.
- Philadelphia-local taxable wages and Philadelphia Wage Tax paid, as shown
  by the W-2 local wages and local income-tax fields.
- City-verified income eligibility for that same tax year. This is based on
  approved Pennsylvania PA Schedule SP evidence, or the City-accepted state
  income-tax-return evidence for a non-Pennsylvania filer.
- Verification that the required petition and supporting records are complete.
  Current City instructions require the W-2 (including local wage and
  Medicare-withholding information), PA-40, and PA Schedule SP; taxpayers
  outside Pennsylvania use the corresponding state-return evidence specified
  by the City.
- Current City tax compliance, available employer Wage Tax refund funds, and
  the Revenue-approved refund limit. The City Income Tax Regulations § 601
  prohibit refunds when employer funds are insufficient or the applicant is
  not compliant with City taxes and water charges.

The model does not recalculate Pennsylvania Schedule SP eligibility from an
FPL percentage. It requires a verified, year-matched City/state eligibility
determination. A nonresident's taxable base must already reflect Philadelphia
local wages; workday allocation for a separate required-remote-work claim is
outside this income-based calculation.

## Official sources

- [Philadelphia Code § 19-1508](https://codelibrary.amlegal.com/codes/philadelphia/latest/philadelphia_pa/0-0-0-298404)
- [Philadelphia Code § 19-1703](https://codelibrary.amlegal.com/codes/philadelphia/latest/philadelphia_pa/0-0-0-298610)
- [Philadelphia Code § 19-2803](https://codelibrary.amlegal.com/codes/philadelphia/latest/philadelphia_pa/0-0-0-299509)
- [Philadelphia Income Tax Regulations](https://www.phila.gov/media/20200131115216/Philadelphia-Income-Tax-Regulations-compiled-2020-january.pdf)
- [City Wage Tax employer guidance](https://www.phila.gov/services/payments-assistance-taxes/taxes/business-taxes/business-taxes-by-type/wage-tax-employers)
- [City Wage Tax refund filing deadline](https://www.phila.gov/services/payments-assistance-taxes/taxes/refunds/request-a-wage-tax-refund)
- [City income-based refund instructions](https://www.phila.gov/2026-03-30-do-you-qualify-for-phillys-income-based-wage-tax-refund)
- [City income-based refund petition forms](https://www.phila.gov/documents/income-based-wage-tax-refund-petition)
