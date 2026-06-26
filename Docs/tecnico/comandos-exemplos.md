# Exemplos de Comandos

Este documento mostra exemplos práticos dos comandos mais usados no Patrimônio360. A ideia é servir como referência rápida para quem está começando ou quer lembrar o fluxo certo sem abrir vários arquivos.

## Instalação Inicial

```bash
npm install
```

Instala as dependências do monorepo.

```bash
npm run setup
```

Faz a preparação inicial do projeto, aplica o schema do Prisma e executa o bootstrap seguro do banco.

## Desenvolvimento

```bash
npm run dev
```

Sobe API e frontend juntos para desenvolvimento local.

```bash
npm run agent:restart
```

Reinicia os serviços locais gerenciados pelo agente do projeto.

```bash
npm run agent:status
```

Mostra o estado atual da API, do frontend e dos logs do agente.

```bash
npm run agent:stop
```

Para os serviços gerenciados pelo agente.

## Banco De Dados

```bash
npm run db:push
```

Sincroniza o schema Prisma com o SQLite local sem apagar dados.

```bash
npm run db:reset
```

Apaga e recria o banco local. Use apenas com `ALLOW_DB_RESET=true`.

```bash
ALLOW_DB_RESET=true npm run db:reset
```

Exemplo de reset explícito no terminal.

```bash
npm run db:seed
```

Cria ou valida apenas os dados iniciais seguros do sistema.

```bash
npm run db:purge-mocks
```

Remove apenas fingerprints legados de dados mockados quando a flag de segurança estiver ativa.

## Usuários E Agentes

```bash
npm run agent:user
```

Cria um usuário real de forma interativa, pedindo órgão, nome, email, cargo, perfil e senha.

```bash
npm run agent:admin
```

Atalho compatível para o mesmo fluxo de criação de usuário, com escolha de perfil.

```bash
npm run agent:users
```

Lista usuários do sistema sem expor senhas, hashes ou segredos.

```bash
npm run agent:users -- --reset-password
```

Abre o fluxo controlado para redefinir a senha de um usuário existente.

## Build E Testes

```bash
npm run build
```

Gera o build da API e do frontend.

```bash
npm run test
```

Executa a suíte de testes do backend.

```bash
npm run build -w @patrimonio360/web
```

Compila apenas o frontend.

```bash
npm run build -w @patrimonio360/api
```

Compila apenas a API.

## Exemplos Rápidos

```bash
npm install
npm run db:push
npm run agent:restart
```

Fluxo comum para subir o projeto depois de clonar o repositório.

```bash
npm run db:seed
npm run dev
```

Fluxo comum quando o banco já foi preparado e você só quer desenvolver.

## Observações

- Em Linux e VPS, os comandos são os mesmos.
- O arquivo `.env` da API deve ser criado a partir de `apps/api/.env.example`.
- Não use `db:reset` em banco que você queira preservar.
- Os agentes operam com dados reais e não devem ser usados para inserir mocks no sistema.
