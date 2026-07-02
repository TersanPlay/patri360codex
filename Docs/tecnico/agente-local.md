# Agente Local de Desenvolvimento

O agente local do Patrimonio360 e um fluxo sob demanda para o chat/desenvolvimento. Ele usa scripts Node multiplataforma, funcionando em Windows, Linux desktop e VPS Linux. Ele nao instala inicializacao automatica no sistema operacional. Quando o usuario pedir para "rodar o agente", "reiniciar frontend e backend" ou "subir os servicos", a acao esperada e executar o reinicio controlado.

## O que ele faz

- Encerra API e frontend antigos do Patrimonio360 nas portas configuradas.
- Tambem limpa o frontend legado em `5173`, quando estiver ativo.
- Sobe uma API nova em `http://127.0.0.1:4000/api`.
- Sobe um frontend novo em `http://127.0.0.1:5174`.
- Aguarda health check da API e do frontend.
- Grava logs em `runtime/agent/logs`.

## Comandos

```bash
npm run agent:user
npm run agent:admin
npm run agent:users
npm run agent:restart
npm run agent:status
npm run agent:once
npm run agent:stop
```

Os comandos acima sao os oficiais e chamam agentes Node multiplataforma em `scripts/*.mjs`. Eles substituem os antigos scripts PowerShell para manter o mesmo fluxo no Windows, Linux e VPS.

## Criar Usuario Real

```bash
npm run agent:user
```

Executa o agente interativo de provisionamento. Ele pede os dados reais do orgao e usuario, pergunta o tipo `ADMIN`, `GESTOR` ou `USUARIO`, solicita senha forte sem eco no terminal, atualiza `apps/api/.env`, cria o usuario em modo create-only, limpa fingerprints mockados antigos, reinicia API/frontend e valida login com o perfil escolhido.

Se o email informado ja existir, o agente recusa a operacao e nao altera senha, role, nome, cargo ou status da conta existente. `npm run agent:admin` continua disponivel por compatibilidade e aponta para o mesmo fluxo com pergunta de tipo.

## Listar usuarios, ativar/desativar e redefinir senha

```bash
npm run agent:users
npm run agent:users -- --json
npm run agent:users -- --activate
npm run agent:users -- --deactivate
npm run agent:users -- --reset-password
```

Lista usuarios com campos seguros: nome, email, perfil, cargo, telefone, ativo/inativo, MFA, orgao, criacao e atualizacao. O agente nunca imprime `passwordHash`, `mfaSecret`, tokens, `JWT_SECRET`, senhas do `.env` ou senha antiga.

As opcoes `--activate` e `--deactivate` sao interativas. O operador escolhe o usuario por email ou ID, confere nome/perfil/orgao e confirma digitando `ATIVAR` ou `DESATIVAR`. A desativacao bloqueia o login do usuario, registra auditoria `DEACTIVATE_AGENT` e impede desativar o ultimo administrador ativo do orgao. A ativacao registra auditoria `ACTIVATE_AGENT`.

O reset de senha e interativo. O operador escolhe o usuario por email ou ID, confirma a operacao e preenche os campos ocultos `Nova senha` e `Confirmar nova senha`. A senha e validada pela politica do tenant, gravada apenas como hash e auditada como `PASSWORD_AGENT_RESET`.

## Reinicio padrao pelo chat

```bash
npm run agent:restart
```

Esse e o comando principal do agente. Ele finaliza servicos antigos e sobe uma execucao nova do backend e do frontend.

## Status

```bash
npm run agent:status
```

Mostra o modo sob demanda, PIDs conhecidos, health da API, health do frontend em `5174`, possivel frontend legado em `5173` e ultimas linhas do log.

## Checagem sem reinicio forcado

```bash
npm run agent:once
```

Executa uma checagem imediata. Se API ou frontend estiverem fora do ar e as portas estiverem livres, sobe o servico faltante.

## Parar ambiente

```bash
npm run agent:stop
```

Para os processos gerenciados e libera as portas locais usadas pelo Patrimonio360.

## Portas e ambiente

- API: `4000`;
- frontend novo: `5174`;
- frontend legado limpo no restart: `5173`;
- `WEB_ORIGIN=http://localhost:5174`;
- `DATABASE_URL=file:<repo>/apps/api/prisma/dev.db`.
- em VPS, o padrao recomendado e acessar por tunel SSH: `ssh -L 5174:127.0.0.1:5174 -L 4000:127.0.0.1:4000 usuario@servidor`.

## Flags uteis

```bash
npm run agent:restart -- --web-host 0.0.0.0
npm run agent:restart -- --api-port 4000 --web-port 5174
npm run agent:user -- --self-test
npm run agent:users -- --self-test
npm run agent:users -- --activate
npm run agent:users -- --deactivate
```

Use `--web-host 0.0.0.0` apenas quando firewall, dominio e acesso externo estiverem controlados.

## Logs

- `runtime/agent/logs/agent.log`;
- `runtime/agent/logs/api.log`;
- `runtime/agent/logs/web.log`.

`runtime/` e ignorado pelo Git porque contem estado local de execucao.
