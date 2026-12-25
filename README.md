# ks-platforms

## KS School Management Platform

A multi-tenant school management platform for Nigerian schools. This repository is independent of the eResults project.

## Stack

- React, TypeScript, and Vite
- Supabase Auth, PostgreSQL, Row Level Security, and backend services
- Netlify for deployment (deployment is not configured or performed yet)

## Product areas

- Private Platform Super Admin dashboard
- School Management dashboard
- School-specific Student Portal
- Results: teacher score submission, Master List, compilation, approval, and publication
- Students, staff, teachers, classes, arms, subjects, academic sessions, assignments, finance, fees, payments, receipts, announcements, and reports
- Configurable Science and Arts subject allocation

## Security direction

School-owned records must be scoped to a school and protected by PostgreSQL Row Level Security. Authorization rules and account-to-school relationships must be defined before feature implementation. Never place service-role credentials or other secrets in frontend code. Keep local environment files out of version control; `.env.example` contains names only.

## Development status

The application scaffold and local Supabase configuration are in place. Dependencies are installed and the production build passes. The Supabase CLI link is recorded for project `pyboxohxkxqboekuvdms`; no migrations or database changes have been run. Netlify is not connected and nothing has been deployed.

See [docs/DEVELOPMENT_PLAN.md](docs/DEVELOPMENT_PLAN.md) for the architecture and implementation sequence.
