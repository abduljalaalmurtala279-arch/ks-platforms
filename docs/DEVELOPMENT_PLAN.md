# Development Plan

## 1. Architecture

### Frontend

Use React, TypeScript, and Vite. Organize code by product area under `src/features`, with shared components and app-level routing under `src/app` and `src/components`. Keep the interface responsive and use a clean white base with green and dark-green accents.

### Supabase backend

Use Supabase Auth for identity, PostgreSQL for application data, and Supabase backend services for trusted operations. Keep schema and policy changes in ordered SQL files under `supabase/migrations`. Place backend functions under `supabase/functions` when server-side work is required. Frontend code must use only public client configuration; privileged credentials must stay server-side.

### Multi-tenancy and authorization

Represent school ownership explicitly on school-owned data. Enforce tenant access in PostgreSQL with Row Level Security, rather than relying on client-side filtering. Define account-to-school membership and role permissions before writing policies. Platform-level Super Admin access must have a distinct authorization boundary from school access. Student Portal access must resolve to the student's school and permitted student records.

### Results

Keep results within the School Management dashboard. Support the requested sequence: teacher score submission, Master List, compilation, approval, and publication. The exact status transitions, who can perform each action, and correction/reopening rules remain to be specified before implementation.

### Deployment

Prepare the Vite app for Netlify and use environment-specific configuration for Supabase. No deployment is part of the current work.

## 2. Proposed structure

```text
src/
  app/                 routing, providers, application shell
  components/          shared interface components
  features/
    platform-admin/    private platform administration
    school-dashboard/  school management shell and navigation
    student-portal/    school-specific student experience
    results/           score submission through publication
    students/
    staff/
    academics/         classes, arms, subjects, sessions, allocation
    assignments/
    finance/           fees, payments, receipts
    announcements/
    reports/
  lib/                 Supabase client and shared utilities
  types/
supabase/
  migrations/
  functions/
docs/
```

## 3. Implementation sequence

1. Confirm the role and permission matrix, school membership rules, and student account linking approach.
2. Define the relational schema, tenant ownership rules, and RLS policies. Review the Super Admin boundary before creating privileged operations.
3. Add the Vite/React/TypeScript application shell, responsive design tokens, routing, and Supabase client configuration.
4. Implement authentication and role-aware entry points for Platform Super Admin, School Management, and Student Portal.
5. Build school setup and core records: students, staff, teachers, classes, arms, subjects, sessions, and configurable Science/Arts allocation.
6. Build results workflow and school-facing finance, fee, payment, and receipt features.
7. Add assignments, announcements, reports, and remaining dashboard views.
8. Configure and review Netlify build/deployment settings. Deploy only when explicitly requested.

## 4. Decisions required before implementation

These are missing requirements, not assumptions to bake into code:

- Exact roles, permissions, and whether one person may hold multiple roles or belong to multiple schools.
- How student and parent/guardian identities are provisioned and linked.
- Platform Super Admin account creation and recovery process.
- Required grading scale, result calculation rules, approval authority, publication rules, and post-publication correction process.
- Which finance, reporting, and notification workflows are required beyond the listed features.
- Any Nigerian curriculum, term structure, grading conventions, or data retention requirements the product must support.

## 5. Separation and secret handling

Keep this as its own project and repository, with a separate Supabase project and Netlify site when those are created. Do not reuse eResults files, database, credentials, or deployment configuration. Do not commit `.env` files or expose Supabase service-role keys in the browser.
