# KS results and finance database proposal

`results-finance-schema-proposal.sql` is a review artifact. It is not a migration and has not been run against any database.

## Proposed changes

- Add tenant-scoped assessment schemes, configured score components and component score rows. Existing `result_submissions` and `student_scores` remain in place; a nullable scheme reference is added for new workflows.
- Add immutable Master List versions, generated student codes, trait ratings and workflow audit rows.
- Add permission-checked functions for saving/submitting/reviewing scores, approving and publishing a complete Master List, setting report traits and returning only the authenticated student's published result.
- Add a `reserve_school_payment` function that locks the invoice row and counts verified plus pending amounts before inserting a separate payment attempt. The local initializer first asks Paystack to verify old pending references; age alone never releases a reservation.
- Keep the existing invoice balance column and payment reconciliation and receipt triggers unchanged.

## Existing records and runtime effects

The DDL is additive. It contains no `DROP`, `DELETE` or `TRUNCATE`, and it does not backfill or reset invoice balances. It does not replace existing RLS policies or payment triggers. New result score writes and publication actions are performed through permission-checked functions. A successful payment status update still invokes the existing invoice reconciliation and receipt triggers.

At runtime, `reserve_school_payment` inserts one pending payment row. If Paystack later verifies an old attempt as exactly `failed` or `abandoned`, the Edge Function updates that payment's status to `failed`; it does not delete the row. A verified payment remains append-only and reconciles through the existing trigger.

## Rollback

Before any production use, disable calls to the new functions and revert the Edge Function. Do not delete payment or result rows created after activation. New tables and functions should be retained if they contain records; they can be removed only after a separate reviewed data-retention plan. The additive DDL itself has no automatic rollback that drops populated tables.

## Local verification and remaining integration

The proposal was applied and exercised in isolated embedded PostgreSQL (PGlite) databases using fixtures for the referenced KS tables. Checks passed for teacher score entry and submission, an authorized return and resubmission, approval, Master List publication, student-scoped result retrieval, two partial-payment reservations, and rejecting a reservation above the remaining amount. Result-code generation uses PostgreSQL UUID generation.

This is a local functional test against schema fixtures, not a migration against a disposable copy of the actual Supabase project. It does not prove the remote schema matches the fixtures, validate Supabase Auth/RLS behavior end to end, or test concurrent sessions against Supabase PostgreSQL. Paystack webhook duplicate verification and database receipt-trigger behavior were not exercised by this proposal test. No remote migration or Edge Function deployment was performed. The current application does not yet call the result workflow RPCs, and the deployed Paystack functions remain unchanged.
