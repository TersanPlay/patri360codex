# Repository Guidelines

## Project Structure & Module Organization
Patrimonio360 is an npm workspace monorepo. `apps/api` contains the Express API, Prisma schema, SQLite seed/init scripts, REST routes, realtime server setup, and uploads. `apps/web` contains the Vite React app, Tailwind config, shared frontend types, layout components, and pages. `Docs` is the maintained product/technical documentation tree; module docs live in `Docs/modulos`, and execution/API/data-model docs live in `Docs/tecnico`.

## Build, Test, and Development Commands
Use root workspace scripts unless a task is explicitly scoped. `npm run setup` installs dependencies, applies Prisma setup, and runs the secure bootstrap. `npm run dev` starts API and web together. `npm run build` builds API and web. `npm run test` runs API tests through Vitest.

`npm run db:seed` is a secure bootstrap, not demo data generation: it must use real `SEED_*` environment variables and must not create operational mock data. Use `npm run db:purge-mocks` only for the guarded legacy mock cleanup path.

Use `npm run agent:user` when the user asks to create a real user. This interactive Node agent must work on Windows, Linux, and VPS Linux; collect real org/user data; ask for role `ADMIN`, `GESTOR`, or `USUARIO`; request the password manually without echoing it; update `.env`; run the create-only provisioner; purge legacy mock fingerprints; restart services; and validate login without printing secrets. If the email already exists, it must fail without changing the existing user's password, role, name, position, or status. `npm run agent:admin` is only a compatibility alias for the same role-prompting flow.

Use `npm run agent:users` when the user asks to list system users, activate/deactivate users, or manage local user passwords. This agent must list only safe fields and must never print `passwordHash`, `mfaSecret`, reset tokens, `JWT_SECRET`, `.env` passwords, or old passwords. Use `npm run agent:users -- --activate` and `npm run agent:users -- --deactivate` for controlled status changes with explicit typed confirmation and audit logs. Use `npm run agent:users -- --reset-password` for controlled password reset with hidden `Nova senha` and `Confirmar nova senha` fields.

For the local development agent, use `npm run agent:restart` when the user asks to run the agent, restart frontend/backend, refresh stale services, or bring the app back up from chat. This Node agent stops old Patrimonio360 services on ports `4000`, `5174`, and legacy `5173`, then starts a fresh API on `4000` and frontend on `5174`. Use `npm run agent:status` to inspect health and logs, and `npm run agent:stop` to stop the managed environment. On VPS Linux, default to SSH tunnel access rather than exposing Vite publicly.

## Coding Style & Naming Conventions
The repo uses TypeScript ESM in both workspaces. API files follow Express route/service separation under `apps/api/src/routes` and `apps/api/src/services`. Frontend pages live under `apps/web/src/pages`, with reusable UI/layout in `apps/web/src/components`. Preserve the PT-BR product language and the light `#fdfdfd` institutional glass visual direction documented in `Docs`.

## Testing Guidelines
API tests are colocated under `apps/api/src` and run with `npm run test -w @patrimonio360/api` or root `npm run test`. Web verification is primarily build/typecheck via `npm run build -w @patrimonio360/web` and browser smoke checks against the local app.

## Commit & Pull Request Guidelines
The visible history is short and uses simple messages such as `feat: expand Patrimonio360 modules and docs`. Keep commits scoped to the implemented change and mention docs updates when behavior changes.
