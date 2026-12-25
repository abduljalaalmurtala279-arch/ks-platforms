# KS SaaS Development Status

## Architecture

- React, TypeScript and Vite frontend, organized by feature under `src/features`.
- Supabase Auth and PostgreSQL. Browser code uses only the public client configuration.
- Every school record carries `school_id`; database policies and permission checks are the tenant boundary.
- Platform administration, school management and student portal use separate workspaces. Platform administrator status does not grant access to school records.
- Verified school domains are resolved by exact hostname. No subdomain slug guessing is used in the browser.
- Netlify is a future hosting target. No deployment has been made.

## Implemented so far

### Phase 1 — Application shell

- Responsive KS-branded sidebar, top bar, role workspace navigation and page layout.
- White interface with green and dark-green tokens, mobile navigation, empty/loading/error states.
- Local demo role switcher, separate from normal Supabase authentication.
- Hostname normalization and exact school-domain matching utilities.
- KS Creator palette comparison now previews Graphite/Cobalt/Silver, Charcoal/Teal/Champagne, and Navy/Gold/Warm Off-white on the same mock components. Option C is the initial platform setting; preview/save is clearly local-demo-only when demo mode is on.
- Central brand, finance, result and notification tokens were added. The platform theme setting has a versioned RLS migration.

### Phase 2 — Authentication and tenant foundation

- Supabase email/password sign-in and session restoration.
- Access lookup checks platform administrator membership separately from school membership.
- School access uses `resolve_school_for_host`, active membership, and a server-side permission RPC.
- A local migration creates initial schools, verified domains, profiles, roles, permission catalog, memberships, school role grants, academic catalogue, student records and audit log tables with RLS.
- Role permission grants start empty. School access is fail-closed until an authorized onboarding process configures them.
- Migration has not been applied to the remote Supabase project.

### Phase 3 — School operations (partial)

- Student list, search, status filters, registration form, edit form and school-scoped Supabase repository.
- Registration number uniqueness is enforced in the proposed database schema per school.
- Local demo records are synthetic and stored in browser local storage.
- Class and subject catalogue screens support JSS1–JSS3 and SS1–SS3, class arms, and general/shared/science/arts subject categories.
- Staff and teacher profile directory supports registration, qualifications, specialisation, department and active/inactive/on-leave status.
- Academic session and term screens support school-configured sessions, a single current session, and an ordered term sequence.
- Teacher assignment screen assigns active teachers to a class arm, subject and session, with duplicate prevention and school-scoped queries.
- The local migration defines school-scoped staff, teacher assignments, pathway history, student subject enrolments and a guarded audited pathway-change function.
- Subject allocation rules, passport/document upload and student account linking remain outstanding.
- A tenant branding editor supports logo upload to the public school-logo bucket, primary/secondary/accent colour preview, and Light/Dark/System preference. Supabase persistence and Storage RLS are wired but await the local migration’s PostgreSQL validation and remote approval.

## Pending phases

1. Finish Phase 3: classes/arms, subjects and pathway allocations, staff, teachers and assignments.
2. Finish Phase 4: student assignment creation, delivery and submissions.
3. Phase 5: assessment configuration, score submissions, Master List, compilation, review, approval, publication and history.
4. Phase 6: school-branded student portal, secure sign-in, published results and verification workflow.
5. Phase 7: fee schedules, invoices, append-only payments, receipts and reports. Paystack is deferred until server-side configuration and settlement rules are verified.
6. Phase 8: announcements, notifications, resources and analytics.
7. Phase 9: security review, end-to-end workflows and responsive quality checks.

## Important implementation constraints

- Do not run `supabase db push` or apply any migration remotely without presenting the plan and obtaining approval.
- Do not allow subscription expiry to delete school data.
- Do not grant platform administrators implicit access to confidential school records.
- Do not infer permissions from role names. Configure role permissions explicitly and deny by default.
- Do not invent grading, approval, result reopening, fee allocation or payment business rules.
- No eResults resources are used. Do not deploy to Netlify without explicit approval.

## Verification

- `npm test`: hostname normalization and exact domain matching tests.
- `npm run build`: TypeScript project build and Vite production bundle.
- Supabase database execution has not been tested locally because Docker/PostgreSQL is not available in the environment. Review the migration before any database application.
- Current project inspection through the Supabase connector confirmed project `pyboxohxkxqboekuvdms` is active, and found no existing public tables, migration records, Storage buckets or public/storage policies.
- The supplied continuation attachment included text only. The two referenced screenshots were not available in the attachment folder and could not be audited.
