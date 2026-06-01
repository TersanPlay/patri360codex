# Execucao Local e Scripts

## Requisitos

- Node.js instalado.
- Dependencias instaladas com `npm install`.
- Banco SQLite configurado via Prisma.
- `apps/api/.env` criado a partir de `apps/api/.env.example`.
- Windows, Linux desktop e VPS Linux sao suportados pelos agentes Node.

## Setup Inicial

```bash
npm run setup
```

O script executa instalacao de dependencias, `db:push` e `db:seed`. O `db:seed` e um bootstrap seguro: exige variaveis `SEED_*` reais e nao cria dados operacionais mockados.

`db:push` sincroniza o schema Prisma sem apagar o SQLite local. Reset de banco e uma acao separada e explicita.

## Desenvolvimento

```bash
npm run dev
```

Servicos locais:

- Frontend: `http://localhost:5173`
- API: `http://localhost:4000/api`

## Agente Local de Desenvolvimento

Para reiniciar frontend e backend sob demanda pelo chat/desenvolvimento:

```bash
npm run agent:restart
npm run agent:status
```

O agente finaliza servicos antigos do Patrimonio360, limpa o frontend legado em `5173`, sobe a API em `4000`, o frontend em `5174` e registra logs em `runtime/agent/logs`.

Mais detalhes: [Agente local de desenvolvimento](agente-local.md).

Em Linux ou VPS, os comandos sao os mesmos. Para copiar o `.env`, use `cp apps/api/.env.example apps/api/.env`. Em VPS, prefira acessar o frontend por tunel SSH: `ssh -L 5174:127.0.0.1:5174 -L 4000:127.0.0.1:4000 usuario@servidor`.

## Banco

```bash
npm run db:push
npm run db:push:force
npm run db:reset
npm run db:seed
npm run db:purge-mocks
```

`db:push` aplica o schema Prisma no SQLite local sem apagar dados. O comando manual equivalente para uma sincronizacao segura e `npx prisma db push --skip-generate` dentro de `apps/api`, seguido de `npx prisma generate`.

`db:push:force` usa `--accept-data-loss`. Use somente apos revisar o impacto e fazer backup quando houver dados importantes.

`db:reset` apaga e recria o SQLite local. Ele so executa com confirmacao explicita:

```bash
ALLOW_DB_RESET=true npm run db:reset
```

No PowerShell:

```powershell
$env:ALLOW_DB_RESET="true"; npm run db:reset; Remove-Item Env:\ALLOW_DB_RESET
```

`db:seed` cria ou valida somente o orgao e o administrador inicial com base no `.env`. `db:purge-mocks` remove fingerprints conhecidos do seed antigo apenas quando `ALLOW_MOCK_DATA_PURGE=true`.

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

## Observacoes

- Uploads ficam sob `apps/api/uploads` durante desenvolvimento.
- O backend serve arquivos em `/uploads`.
- `JWT_SECRET` e obrigatorio fora de `NODE_ENV=test`.
- Dados operacionais reais entram pela UI/API, nao pelo seed.
