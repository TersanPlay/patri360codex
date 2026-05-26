# Execucao Local e Scripts

## Requisitos

- Node.js instalado.
- Dependencias instaladas com `npm install`.
- Banco SQLite configurado via Prisma.

## Setup Inicial

```bash
npm run setup
```

O script executa instalacao de dependencias, `db:push` e `db:seed`.

## Desenvolvimento

```bash
npm run dev
```

Servicos locais:

- Frontend: `http://localhost:5173`
- API: `http://localhost:4000/api`

## Banco

```bash
npm run db:push
npm run db:seed
```

`db:push` aplica o schema Prisma no SQLite local. `db:seed` recria os dados iniciais.

## Build e Testes

```bash
npm run build
npm run test
```

Tambem e possivel executar por workspace:

```bash
npm run build -w @patrimonio360/web
npm run test -w @patrimonio360/api
```

## Usuarios Seed

- Admin: `admin@patri360.local` / `Admin123!`
- Gestor: `gestor@patri360.local` / `Gestor123!`
- Usuario: `usuario@patri360.local` / `Usuario123!`

## Observacoes

- Uploads ficam sob `apps/api/uploads` durante desenvolvimento.
- O backend serve arquivos em `/uploads`.
- O cookie de sessao usa o nome configurado em `apps/api/src/config.ts`.
