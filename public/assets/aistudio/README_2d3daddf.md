# Reference files for Google AI Studio

Upload these with **PROMPT 1** (Family_Expense_Manager_AI_Studio_Prompt.md) and tell the model:
"Use the attached files as the source of truth. Do not change the rules in ref_calc_rules.ts."

| File | Purpose |
|---|---|
| `ref_seed_data.json` | Settings, share options, members, accounts (with sample opening balances), all 43 categories, 12 sample entries, sample budgets |
| `ref_entries_sample.csv` | The same 12 entries as CSV (for the import feature) |
| `ref_calc_rules.ts` | Pure functions for set-aside, balances, totals, validation, budget status and alerts, matching the Excel workbook |
| `ref_calc_test.ts` | Test: loads the seed data, checks 21 expected values (run with `node ref_calc_test.ts`, Node 22+) |
| `ref_expected_results.json` | The expected output of that test |
| `Family_Expense_Manager_SAMPLE.xlsx` | The working Excel version (layout and sheets as design reference) |
| Your Money Manager screenshots | Layout inspiration only. Attach them if you want, and say "style reference, do not copy" |

Status: `ref_calc_test.ts` passes all 21 checks (income 63,000; expenses 11,450; fund balance 4,400; all accounts 2,05,550).
