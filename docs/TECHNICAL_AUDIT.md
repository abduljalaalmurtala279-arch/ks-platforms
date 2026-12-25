# KS Platforms Technical Audit

Audit date: 2026-12-25

## Scope and evidence

- This is the existing KS repository on `ks-development`; no repository or Supabase project was created.
- The continuation attachment contained the instruction text only. Its two referenced screenshots were not attached, so screenshot-specific claims are unverified.
- `ks-platform-docs.zip` is present and unchanged. `.env.local` remains ignored; secret values were not inspected or printed.
- Read-only Supabase connector checks returned project ref `pyboxohxkxqboekuvdms`, status `ACTIVE_HEALTHY`, PostgreSQL 17.12, zero `public` tables and zero remote migrations. No remote schema or data was changed.
- The existing local migrations remain unapplied: `20260518090000_ks_tenant_foundation.sql` and `20261225100000_theme_and_school_branding.sql`.

## Verified implementation

| Area | Status | Evidence and limits |
| --- | --- | --- |
| Frontend foundation | Working | React 19, TypeScript 7, Vite 8; `npm run build` passes. |
| Unit tests | Passing | 13 tests pass, covering access checks, exact-host tenant matching, palettes, finance semantic colors, class subject allocation and Science/Arts pathway rules. |
| Workspace shell | Implemented | Platform, school and student navigation shells are present. Many routes still render capability descriptions rather than operational workflows. |
| Palette comparison | Implemented locally | Three centralized KS palettes and appearance selection are previewed in Platform Design Settings. Save is browser-local in demo mode; database persistence depends on the unapplied migration. |
| School branding | Partially implemented | Tenant-keyed branding editor, logo upload client, preview, appearance mode and login host lookup are coded. Live persistence, Storage policies and host resolution are unverified because the database is empty. |
| Student records | Partially implemented | Student list and registration/edit forms exist. Demo operations use browser storage; a Supabase repository path exists but is untested. Passport storage and student account linking are incomplete. |
| Staff and teachers | Partially implemented | Staff workflows and repository paths exist; live persistence and access checks are unverified. |
| Classes, subjects and sessions | Partially implemented | Class/arm, subject and session screens exist. Demo operations use browser storage. Supabase paths depend on pending schema. |
| Teacher assignments | Partially implemented | Assignment screen and repository path exist. Teacher-scoped access has not been exercised against PostgreSQL. |
| Subject allocation | Partially implemented | Class allocation matrix supports common subjects and SS Science/Arts lanes, with required/optional state and pathway-filtering tests. Demo changes are browser-local. The Supabase repository path targets `class_subjects`, but no matching remote table exists yet. |
| Student pathway changes | Partially implemented | SS student changes record an effective date, reason and old/new pathway in the local demo history; the live path calls the drafted permission-checking RPC. Gender is not read by this workflow. PostgreSQL, RLS and audit behavior remain unverified until the migration is validated and applied. |
| Platform administration | Incomplete | Design settings are present; onboarding, school directory, subscription lifecycle, platform payments, usage, domains, reports and audit workflows are not operational. |
| Results | Not implemented | No assessment entry, Master List, review, approval, publication, broadsheet or PDF workflows. |
| Student portal | Shell only | No live student access, published results, verification, assignments or private resource workflows. |
| Finance and payments | Not implemented | No fee ledger, invoices, part-payments, receipts, reconciliation or server-side Paystack verification. |
| Announcements, resources and reports | Not implemented | Navigation exists, but operational and permission-scoped workflows are absent. |

## Security and data status

- Frontend configuration uses publishable-key environment variables. No service-role key is referenced by frontend code.
- Authentication, host resolution, membership and permission checks are coded, but no live user workflow was verified.
- Local migration drafts include school-scoped tables, RLS policies, role grants and audit functions. They have not been executed or validated against PostgreSQL; tenant isolation and role enforcement therefore remain unverified.
- Demo role selection and browser-storage records are explicitly marked as local demo behavior. They do not represent production users or school data.
- Platform Super Admin does not receive school record access from the frontend role model by default. Database behavior still needs validation.
- No remote migration, insert, update or delete was run. No Netlify deployment was attempted. No eResults resources were accessed.

## Verification gaps and blockers

- Docker, `psql` and Supabase CLI are unavailable in this environment, so local migration execution and PostgreSQL/RLS integration tests could not run.
- Supabase reports an empty `public` schema and zero migrations; app workflows cannot be live-connected until schema changes are reviewed and the user approves remote application.
- No browser end-to-end runner is configured. A local browser visual check timed out in the Windows automation helper; responsive behavior and full user workflows remain unverified. The pre-existing Vite process is still running, but this turn could not confirm the page over HTTP because loopback access was restricted.
- No payment provider credentials or server-side payment service are configured.

## Next implementation order

1. Validate the two local migrations in an isolated PostgreSQL/Supabase environment; do not apply them remotely before the user reviews the exact files, impact and commands.
2. Verify audited student pathway changes and finish student subject enrolment against validated schema.
3. Build assignment and results workflows, including score submission, Master List checks, approval and publication.
4. Add authenticated student portal reads restricted to the student's own school and published results.
5. Implement append-only school fees, payments, receipts and reconciliation; keep platform subscriptions separate.
6. Complete platform onboarding, subscription administration, announcements, resources and reports with RLS integration tests.
