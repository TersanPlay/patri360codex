# Patrimonio360

Sistema SaaS para gerenciamento inteligente de bens publicos.

## Stack

- Frontend: React, Vite, TypeScript e Tailwind CSS.
- Backend: Node.js, Express, Prisma e SQLite.
- Autenticacao: JWT em cookie HttpOnly com perfis Admin, Gestor e Usuario.

## Como Rodar

Antes do setup, copie `apps/api/.env.example` para `apps/api/.env` e preencha `JWT_SECRET` e as variaveis `SEED_*` com dados reais do orgao.

Para uma primeira instalacao guiada em Windows, Linux ou VPS Linux, com clone pelo Git, preparacao do banco e uso dos agentes locais, leia [Primeiro acesso com agentes locais](Docs/tecnico/primeiro-acesso-com-agentes.md).

```bash
npm run setup
npm run dev
```

URLs locais:

- Landing e app: `http://localhost:5173`
- API: `http://localhost:4000/api`

## Politica Zero Mock

`npm run db:seed` executa apenas bootstrap seguro: cria ou valida o orgao e o usuario administrador a partir de variaveis de ambiente. O seed nao cria departamentos, bens, inventarios, manutencoes, relatorios ou auditoria de demonstracao.

Para remover fingerprints conhecidos do seed antigo:

```bash
ALLOW_MOCK_DATA_PURGE=true npm run db:purge-mocks
```

Para criar um usuario real de forma interativa, sem sobrescrever contas existentes:

```bash
npm run agent:user
```

O agente pede os dados reais do orgao e do usuario, pergunta o tipo `ADMIN`, `GESTOR` ou `USUARIO`, solicita a senha manualmente sem eco no terminal, atualiza `apps/api/.env`, cria a conta em modo create-only, limpa mocks antigos e valida o login. Se o email ja existir, ele recusa e nao altera senha, perfil, nome, cargo ou status.

## Scripts Uteis

```bash
npm run db:push
npm run db:push:force
npm run db:reset
npm run db:seed
npm run db:purge-mocks
npm run build
npm run test
npm run agent:user
npm run agent:admin
npm run agent:users
npm run agent:restart
npm run agent:status
```

`npm run db:push` sincroniza o schema Prisma sem apagar dados locais. Se o Prisma bloquear a operacao por risco de perda de dados, revise a mudanca antes de usar `npm run db:push:force`.

`npm run db:reset` apaga e recria o SQLite local, portanto exige confirmacao explicita:

```bash
ALLOW_DB_RESET=true npm run db:reset
```

No PowerShell:

```powershell
$env:ALLOW_DB_RESET="true"; npm run db:reset; Remove-Item Env:\ALLOW_DB_RESET
```

## Agente Local de Desenvolvimento

Para reiniciar API e frontend sob demanda durante o desenvolvimento:

```bash
npm run agent:restart
```

O agente Node finaliza servicos antigos do Patrimonio360, limpa o frontend legado em `5173`, sobe a API em `4000`, o frontend em `5174` e grava logs em `runtime/agent/logs`. Em VPS Linux, prefira acessar por tunel SSH em vez de expor o Vite diretamente.

Para listar usuarios locais sem expor senhas ou hashes:

```bash
npm run agent:users
```

Para redefinir uma senha com campos seguros `Nova senha` e `Confirmar nova senha`:

```bash
npm run agent:users -- --reset-password
```
