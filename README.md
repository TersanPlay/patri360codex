# Patrimônio360

Sistema SaaS para gerenciamento inteligente de bens públicos.

## Stack

- Frontend: React, Vite, TypeScript e Tailwind CSS.
- Backend: Node.js, Express, Prisma e SQLite.
- Autenticação: JWT em cookie HttpOnly com perfis Admin, Gestor e Usuário.

## Como rodar

```bash
npm run setup
npm run dev
```

URLs locais:

- Landing e app: `http://localhost:5173`
- API: `http://localhost:4000/api`

Usuários de seed:

- Admin: `admin@patri360.local` / `Admin123!`
- Gestor: `gestor@patri360.local` / `Gestor123!`
- Usuário: `usuario@patri360.local` / `Usuario123!`

## Scripts úteis

```bash
npm run db:push
npm run db:seed
npm run build
npm run test
```
