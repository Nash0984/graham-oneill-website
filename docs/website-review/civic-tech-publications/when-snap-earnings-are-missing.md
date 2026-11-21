# When SNAP earnings are missing, stop the estimate

**Methods note · Draft for Applied Policy Systems editorial review · November 21, 2026**

*A case from existing rules work shows how to distinguish a missing household fact from a correction or a change in policy.*

A blank box for wages doesn’t tell us someone has no wages. In a synthetic Supplemental Nutrition Assistance Program (SNAP) check, a reference calculator disclosed that it treated an omitted earnings field as zero, then returned $306 a month. That was the maximum for the fictional one-person household under the selected rule set, not an amount the household should expect. A person shouldn’t have to read a calculation trace to find out that the number at the top rests on an answer they never gave. This was a test of separate reference code, not a result from the public APS demo.

There’s a related problem when a person **does** enter zero wages but has other income. In a separate policy assistant we examined, the code passed total income as wages both when the wages field was blank and when it was explicitly zero. It then called a solver, software for checking whether a set of conditions can be satisfied. The calculator and the assistant aren’t doing the same thing: one substitutes zero; the other substitutes a different fact. But both examples show why it matters to review the facts *entering* a calculation, not just whether the calculation can run.

## Tell the reviewer what changed

The retained run used one fictional adult, $500 in monthly shelter costs, and $1,710 in monthly wages. Other modeled money fields were explicitly zero. The household wasn’t categorically eligible, had no elderly or disabled member, and was not in its first benefit month. The calculator used the federal tables for the 48 contiguous states and D.C.; the example does not validate a state’s full rules or establish eligibility for a real person.

| What changed in the retained run | What the reference calculator returned |
| --- | --- |
| September 30, 2026. Wages were $1,710 and the FY2026 gross monthly limit was $1,696. | $0: above the gross-income limit. |
| October 1, 2026. Wages stayed at $1,710; the FY2027 limit was $1,729. | $25: the modeled minimum for an eligible one-person household outside the first month. |
| October 1 again. Wages were corrected to $1,735. | $0: above the same FY2027 gross-income limit. |
| October 1 again. Wages were omitted, not confirmed as zero. | $306 with a disclosed zero assumption. This is a diagnostic result; don’t offer it as a household estimate. |
| October 1, 2027. Neither rule file covered the date. | No result. |

The [FY2026](https://www.usda.gov/sites/default/files/guidance-documents/fns.snap-cola-fy26memo.pdf) and [FY2027](https://www.usda.gov/sites/default/files/guidance-documents/fna.snap-cola2027.pdf) USDA memos let a reviewer check what actually changed. The one-person gross limit rose from $1,696 to $1,729, the net limit from $1,305 to $1,330, the standard deduction from $209 to $217, the maximum allotment from $298 to $306, and the non-initial-month minimum from $24 to $25. The excess shelter deduction cap also changed, from $744 to $769, but didn’t affect the confirmed-wage example: $500 was less than half the income remaining after the other deductions. These were updates to specific figures, not a replacement of the entire policy manual.

The October 1 result is small enough to trace by hand. The 20% earned-income deduction subtracts $342; the $217 standard deduction leaves $1,151. There’s no excess shelter deduction in this example. The net income is under $1,330. The normal allotment calculation subtracts a household share of $346, rounded up, from $306, yielding less than the applicable minimum. The calculator applies the $25 minimum. The 20% comes from [7 CFR § 273.9(d)(2)](https://www.ecfr.gov/current/title-7/section-273.9#p-273.9(d)(2)), not [paragraph (d)(1)](https://www.ecfr.gov/current/title-7/section-273.9#p-273.9(d)(1)), which covers the standard deduction. An earlier mockup pointed to the wrong paragraph. Finding a real quotation in a source is not the same as checking that the source supports the operation it was attached to.

## Show the next step before the math

For a resident, we’d lead with the field and the action, not a policy graph:

> **We can’t estimate your SNAP benefit yet.** We don’t know whether anyone in your household had wages or other earnings for the month you’re checking. Enter the amount or confirm that no one had earnings. If an amount is wrong, go back and correct it. If you can’t confirm it, you can still [contact your state SNAP office](https://www.fns.usda.gov/snap/state-directory) for help or to apply. This tool does not decide eligibility.

Give a caseworker a different view. Show the missing or disputed amount, the effective month and jurisdiction, the most recent source and period, and which fact or rule changed. Ask the worker to confirm the earnings type and amount using authorized evidence or the program’s verification process. If the evidence conflicts or the date isn’t covered, route the matter to the designated review queue. Keep any old estimate available for the audit trail, but don’t let it appear current after a correction. Don’t ask someone to send documents by unsecured email or outside the agency’s process.

## Test the input handoff, not just the calculator

In a review, compare the same input states on both September 30 and October 1. With **earnings missing**, the resident-facing result should stay unknown on both dates. With **$0 confirmed wages and $1,100 in countable unearned income**, the gross income in this example is $1,100, but the earned-income deduction is $0 on both dates. That comparison isolates the mapping error: substituting total income as wages would incorrectly turn the input to that deduction into $1,100. With **$1,710 confirmed wages**, the gross-income test changes because the rule date changes, not because the person entered something different. The explicit-zero case is a review expectation, not a result from the retained run or a tested outcome from the policy assistant.

Have someone other than the rule author write the expected result or trace from the actual source, including exceptions. With a solver, first show that the model admits the intended facts before trying to show that a competing result is impossible. Then show that the rule was applied and constrains the result you meant to test: a model can be internally consistent even when a flag it defines is false. Two checks built from the same mistranslated rule can agree and still be wrong. In a separate document-review path we examined, labels such as `SAT` and `UNSAT` came from checking document type and required fields at a confidence threshold, not from running a solver in that step. Call it a checklist result. It doesn’t establish authenticity or eligibility.

AI can help an analyst find passages or suggest test cases. It shouldn’t fill in verified facts, publish a rule, or decide benefits. Use the existing rules engine and case interface first. Put the explanation and correction path ahead of the trace, following [U.S. Web Design System alert guidance](https://designsystem.digital.gov/components/alert/). Before release, check on a phone and by keyboard that residents can find and use the correction and agency links, and ask staff to retrace the case without coaching. No resident or staff usability results are claimed here.

The release question isn’t whether a calculation produces a number. Give a person the missing-wages example without a walkthrough. Can they tell why there’s no estimate, distinguish “no wages” from “I don’t know,” and find a way to correct the answer or apply anyway? Then give a reviewer the two-date example and see whether they can retrace the change. If the existing service can already pass both checks, keep the safeguard there. If it can’t, another screen that produces a number won’t fix it.
