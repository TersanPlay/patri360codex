# Primeiro acesso: clonando, configurando e subindo o Patrimonio360

Este guia simula a primeira vez de um dev abrindo o Patrimonio360 em uma maquina nova. O caminho serve para Windows, Linux desktop e VPS Linux, usando os mesmos agentes Node por baixo dos comandos `npm run agent:*`.

## Antes de comecar

Tenha instalado:

- Git;
- Node.js LTS, com npm;
- terminal local: PowerShell no Windows ou shell Bash/Zsh no Linux;
- em VPS Linux, acesso SSH ao servidor.

O projeto usa Node/Express/Prisma/SQLite no backend e React/Vite/Tailwind no frontend. No primeiro acesso, o banco local sera criado do zero. Depois disso, os dados operacionais reais entram pela UI/API, nao pelo seed.

## 1. Clonar o repositorio

No terminal, rode:

```bash
git clone https://github.com/TersanPlay/patri360codex.git
cd patri360codex
```

Esse passo baixa o codigo do GitHub e coloca voce dentro da pasta raiz do monorepo.

## 2. Instalar as dependencias

```bash
npm install
```

Esse comando instala as dependencias do backend e do frontend. Sem ele, os agentes nao conseguem iniciar a API nem o Vite.

## 3. Criar o arquivo de ambiente local

No Windows PowerShell:

```powershell
Copy-Item apps/api/.env.example apps/api/.env
```

No Linux ou VPS Linux:

```bash
cp apps/api/.env.example apps/api/.env
```

O arquivo `.env` e local e nao deve ser versionado. Ele guarda configuracoes sensiveis, como `JWT_SECRET`, dados do orgao e dados temporarios de provisionamento. O agente consegue gerar um `JWT_SECRET` seguro quando detectar placeholder.

## 4. Preparar o banco local pela primeira vez

```bash
npm run db:push
```

Esse comando sincroniza o schema Prisma sem apagar dados locais. Ele e o caminho recomendado para preparar ou atualizar o SQLite de desenvolvimento.

Se alguma alteracao de schema tiver risco de perda de dados, o Prisma deve bloquear a operacao. Nesse caso, revise a mudanca antes de usar `npm run db:push:force`.

Para resetar conscientemente o banco local, use o comando separado `npm run db:reset` com confirmacao explicita:

```bash
ALLOW_DB_RESET=true npm run db:reset
```

No PowerShell:

```powershell
$env:ALLOW_DB_RESET="true"; npm run db:reset; Remove-Item Env:\ALLOW_DB_RESET
```

## 5. Criar o primeiro usuario real com o agente

```bash
npm run agent:user
```

O agente vai conversar pelo terminal. Para o primeiro acesso, escolha o tipo de usuario `ADMIN`. Ele tambem aceita `GESTOR` e `USUARIO` quando voce quiser criar outras contas depois.

Durante o fluxo, informe dados reais:

- orgao;
- Documento/CNPJ;
- nome do usuario;
- email institucional;
- cargo ou funcao;
- tipo de usuario;
- senha forte, digitada duas vezes sem aparecer no terminal.

Esse agente trabalha em modo create-only. Se o email informado ja existir, ele recusa a operacao e nao altera senha, perfil, nome, cargo ou status da conta existente. Isso protege o admin atual e evita sobrescrita acidental.

Ao terminar, o agente cria o usuario real, limpa fingerprints conhecidos de mocks antigos, reinicia API/frontend e valida o login com o perfil escolhido.

## 6. Conferir se os servicos subiram

```bash
npm run agent:status
```

Voce deve ver a API com health OK e o frontend com health OK. O ambiente local padrao fica assim:

- API: `http://127.0.0.1:4000/api`;
- frontend: `http://localhost:5174`.

Em uma maquina local, abra `http://localhost:5174` e entre com o email institucional e a senha forte que voce acabou de cadastrar.

## 7. Usando em VPS Linux com seguranca

Em VPS, o padrao recomendado para desenvolvimento e manter API e frontend presos em `127.0.0.1` e acessar pelo seu computador via tunel SSH:

```bash
ssh -L 5174:127.0.0.1:5174 -L 4000:127.0.0.1:4000 usuario@servidor
```

Com o tunel ativo, abra no seu navegador local:

```text
http://localhost:5174
```

Opcao avancada: voce pode expor o Vite com host `0.0.0.0` usando `npm run agent:restart -- --web-host 0.0.0.0`, mas faca isso somente quando firewall, dominio e acesso externo estiverem controlados. Para producao real, prefira um plano proprio com build, proxy reverso e servico persistente.

## 8. Reiniciar backend e frontend durante o desenvolvimento

Quando algo ficar desatualizado, uma porta ficar presa, ou voce pedir pelo chat para reiniciar os servicos, use:

```bash
npm run agent:restart
```

Esse agente encerra execucoes antigas do Patrimonio360, limpa o frontend legado em `5173`, sobe uma API nova em `4000`, sobe o frontend em `5174` e grava logs em `runtime/agent/logs`.

Para parar o ambiente gerenciado:

```bash
npm run agent:stop
```

## O que evitar

- Nao use dados mockados para criar orgao, usuarios ou credenciais.
- Nao versione `apps/api/.env`.
- Nao use `npm run db:push:force` sem revisar o impacto da mudanca de schema.
- Nao rode `npm run db:reset` em um banco local com dados que voce deseja preservar.
- Nao reutilize email existente ao criar usuario pelo agente; use outro email institucional.
- Nao exponha uma VPS diretamente na internet sem firewall, dominio e estrategia de producao.
- Nao compartilhe senha, `JWT_SECRET`, hash, token ou qualquer segredo em commit, print ou conversa.

## Problemas comuns

- Dependencias ausentes: rode `npm install`.
- Portas ocupadas ou servicos antigos: rode `npm run agent:restart`.
- Prisma bloqueou `db:push`: revise a alteracao; se aceitar perda de dados em ambiente descartavel, use `npm run db:push:force`.
- CNPJ invalido ou placeholder: informe o documento real do orgao.
- Email duplicado: use outro email institucional; o agente nao sobrescreve usuario existente.
- API nao sobe por `JWT_SECRET`: deixe o agente gerar/atualizar um segredo seguro ou configure manualmente um valor real com 32+ caracteres em `apps/api/.env`.
- Em VPS, a tela nao abre no navegador local: confirme o tunel SSH ou use `npm run agent:status` no servidor.

## Resumo rapido

Windows PowerShell:

```powershell
git clone https://github.com/TersanPlay/patri360codex.git
cd patri360codex
npm install
Copy-Item apps/api/.env.example apps/api/.env
npm run db:push
npm run agent:user
npm run agent:status
```

Linux ou VPS Linux:

```bash
git clone https://github.com/TersanPlay/patri360codex.git
cd patri360codex
npm install
cp apps/api/.env.example apps/api/.env
npm run db:push
npm run agent:user
npm run agent:status
```
