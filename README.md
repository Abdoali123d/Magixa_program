# MAGIXA AI

Project description: MAGIXA AI is an AI-powered company management system built with Next.js and Supabase.

## Prerequisites

- Node.js 22
- npm
- Supabase account

## Local Setup

```bash
npm ci
cp .env.example .env.local
npm run dev
```

## Security

`SUPABASE_SERVICE_ROLE_KEY` and provider API keys (GROQ_API_KEY, OPENAI_API_KEY) are **server-only** and must never be committed to the repository.

## SQL Migrations

SQL migrations 001 then 002 must be applied **in order** after a backup. Run them first on a test project before applying to production.

## Commands

- `npm run lint` — Run linter
- `npm run typecheck` — Run TypeScript type checking
- `npm test` — Run tests
- `npm run build` — Build for production

## Status

This repo is in development. Features require verification before production use.
