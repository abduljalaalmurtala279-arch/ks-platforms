# KS Platforms Technical Audit

Audit date: 2026-12-25

## Scope and environment

- Existing KS repository and `ks-development` branch; no new repository or Supabase project was created.
- The Supabase project reference is `pyboxohxkxqboekuvdms`. A prior read-only check reported `ACTIVE_HEALTHY`, PostgreSQL 17.12, no public tables, and no remote migrations. No database objects or records were changed in this implementation pass.
- Existing SQL migration files remain drafts and have not been run remotely. Supabase-backed workflows are not production-ready until those schemas and policies are reviewed, applied, and tested.
- `.env.local` remains ignored. Frontend code contains no service-role key.
- No eResults resources were accessed. No Git push or Netlify deployment was made.

## Verified local implementation

| Area | Local status | Scope and limits |
| --- | --- | --- |
| Frontend foundation | Working | React, TypeScript and Vite. Production build passes. |
| Test suite | Passing | 21 tests pass, including access checks, Science/Arts/Commerce allocation, demo tenant separation, teacher workload samples and per-invoice fee balance calculations. |
| Workspace shell | Working | Platform, school and student routes render inside the existing KS navigation and brand shell. |
| Dashboard | Working in local demo | Animated count-up metrics, attendance sample, fee balance, results activity, quick actions and platform tenant metrics. Demo records are explicitly labelled. |
| Students | Working in local demo | Five fictional Nigerian student records, registration numbers, class arms and pathway values. Only unchanged seed records are migrated from the older demo labels; custom local records are kept. |
| Staff and teachers | Working in local demo | Eight fictional staff and teacher records with roles, departments and employee numbers. Existing unchanged starter records are upgraded in the browser demo only. |
| Classes, arms, subjects and sessions | Working in local demo | Catalog is ordered from Playgroup and Creche through Nursery, Primary, JSS and SS. Subject views separate early years/primary, junior secondary and senior secondary; only SS exposes Science, Arts and Commerce lanes. Supabase persistence is blocked by the empty remote schema. |
| Teacher assignments | Working in local demo | Three class, subject and 2026/2027 teacher assignments are seeded for first use; new assignments are stored in this browser only. |
| Assignments | Working in local demo | Create and close/reopen class assignments; the student portal can mark a class assignment submitted. |
| Finance and fees | Working in local demo | Fee ledger, NGN totals, outstanding balances, payment recording, pending verification, receipt issuance and printable receipt view. This is not connected to a payment gateway. |
| Results management | Working in local demo | Score entry, class Master List, configurable grading bands, completeness gate, review/return, approval, publication and term total/average compilation. Only published results appear in the student portal. |
| Announcements | Working in local demo | Draft, class or school-wide audience, publish/unpublish and student portal visibility. |
| Resources | Working in local demo | School-created text resources with class or school-wide audience. File storage and scanning are not configured. |
| School reports | Working in local demo | Fee, results and attendance summaries with CSV export. Attendance remains an optional demonstration sample, not a production attendance workflow. |
| Role access | Local checks implemented | Demo role previews gate modules, direct unauthorized school URLs return to the permitted dashboard, and teacher student/results/attendance views are class or assignment scoped. Signed-in Supabase roles are checked through `has_school_permission`; database enforcement remains unverified until schema and RLS are installed. |
| Platform Super Admin | Working in local demo | School onboarding, example.ng demo subdomains, subscription status, trial/expiry, suspend/reactivate, platform payments, aggregate reports and audit records. Super Admin views show tenant aggregates, not student details. Expiry never deletes a tenant. |
| Student portal | Working in local demo | School-specific profile, subjects, assignments, published results, resources and announcements use the same school demo records as management. Subjects now follow the selected class allocation and senior stream. |
| School settings | Existing local workflow | Branding and appearance editor remains present. Supabase persistence and Storage policies are not verified. |

## Browser and workflow verification

- The live Vite preview at `http://127.0.0.1:5173` was opened in the in-app browser after changes.
- In the live browser, I checked the school dashboard, student register and registration modal, subject allocation (JSS and SS), class ordering/counts, sessions and terms, teacher assignments, teacher assignments/results, finance ledger, announcements, resources and the student portal.
- The registration modal showed Active/Inactive, the current session and the configured current term. The student portal showed English and Mathematics from the JSS2 allocation. The teacher preview showed only the assigned SS1-B Biology submission and its two class students.
- I also checked the public KS Demonstration School page, the private Platform Admin dashboard and the school directory. The Platform Admin page displayed tenant counts and lifecycle data without student or school-fee details.
- The school dashboard visibly renders the four count-up metric cards, day/week/month fee collection selector, balance summary, quick actions and recent activity list. Page entrance and card hover transitions are implemented with reduced-motion handling.
- These were read-only UI observations except for role-preview navigation. I did not publish results, verify a payment, create an account, change a term, or modify remote records during this check.
- The final production build and the 21-test suite pass.
- Browser checks used the existing local demo profile and local browser storage only.

## Production gaps

- The Supabase project has no tables or remote migrations, so student, staff, academic, finance, result, assignment, announcement, resource and platform records are not yet persisted in PostgreSQL.
- RLS, tenant isolation, membership/permission RPCs, host-to-school mapping, storage policies, and the drafted migrations still need review and database-level tests before live data is used.
- Real school registration, teacher/student account provisioning, password setup/reset and invitations are not connected to Supabase Auth. The local role picker is only a demonstration preview and does not issue credentials.
- The demo school page uses an internal slug route and placeholder `.example.ng` addresses. Domain ownership, DNS, subdomain routing and school-specific production branding have not been configured.
- School photos, stamps and signatures are browser-local demo media; production Supabase Storage buckets, access policies and upload processing are not configured.
- The Roles & Permissions screen shows effective permissions and local role preview, but editing custom school grants is not implemented or persisted.
- Online payment processing, provider webhook verification, server-side receipt reconciliation, and live subscription billing are not configured.
- File upload, malware scanning, PDF result sheets, and production report jobs are not implemented.
- School domain ownership verification and invitations are not sent by the local onboarding demo.

## Safety status

- Demo data is fictional and stored in browser local storage; it is labelled as local demonstration data and is not verified production data.
- Production workspace screens do not fall back to demo school records when `demoMode` is disabled.
- No database migration, insert, update or delete was run remotely. No deployment or Git push was made.
