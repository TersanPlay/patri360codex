# Politica Zero Mock

O Patrimonio360 nao deve criar dados operacionais ficticios no runtime, no seed ou no setup local. Dados reais de departamentos, bens, inventarios, transferencias, manutencoes e relatorios entram pela UI/API ou por um importador oficial futuro.

## Seed Seguro

`npm run db:seed` e apenas bootstrap:

- cria ou valida o orgao informado em `SEED_TENANT_NAME` e `SEED_TENANT_DOCUMENT`;
- cria ou valida o administrador informado em `SEED_ADMIN_*`;
- nao apaga dados existentes;
- nao cria bens, departamentos, inventarios, relatorios ou auditoria de demonstracao;
- nao imprime senha, hash, token ou segredo em logs.

## Variaveis Obrigatorias

Configure `apps/api/.env` com base em `apps/api/.env.example`:

- `JWT_SECRET`;
- `SEED_TENANT_NAME`;
- `SEED_TENANT_DOCUMENT`;
- `SEED_ADMIN_NAME`;
- `SEED_ADMIN_EMAIL`;
- `SEED_ADMIN_PASSWORD`.

O seed recusa placeholders conhecidos, emails locais/de teste e senhas fracas.

## Criacao de Usuario Real

Use o agente interativo:

```bash
npm run agent:user
```

O agente solicita `Orgao`, `Documento/CNPJ`, `Nome do usuario`, `Email institucional`, `Cargo/funcao`, `Tipo de usuario` (`ADMIN`, `GESTOR` ou `USUARIO`) e a senha manualmente. A senha e digitada sem eco no terminal, confirmada, validada pela politica forte e gravada nas chaves `PROVISION_USER_*` no `.env`.

O provisionamento e create-only: se `PROVISION_USER_EMAIL` ja existir, a execucao falha com mensagem clara e nao altera senha, role, nome, cargo ou status do usuario existente. O agente tambem valida CNPJ quando houver 14 digitos, recusa documentos placeholder, atualiza `JWT_SECRET` quando ausente/inseguro, executa o provisionador real, executa a limpeza segura de fingerprints antigos e valida login sem imprimir senha ou segredo.

`npm run agent:admin` permanece como alias compativel do mesmo fluxo, mas ele tambem pergunta o tipo de usuario.

Para listar usuarios, ativar/desativar contas ou redefinir uma senha localmente, use `npm run agent:users`. Esse agente nao recupera senhas antigas, nao imprime hashes e so permite criar uma nova senha por campos ocultos no terminal.

## Dados de Teste

Dados artificiais sao permitidos somente dentro dos testes automatizados, em banco isolado de `NODE_ENV=test`. Eles nao devem aparecer em `seed.ts`, telas de login, documentacao operacional ou banco de desenvolvimento real.

## Limpeza do Seed Antigo

Para remover fingerprints conhecidos do seed antigo:

```bash
ALLOW_MOCK_DATA_PURGE=true npm run db:purge-mocks
```

Sem `ALLOW_MOCK_DATA_PURGE=true`, a limpeza e recusada.
