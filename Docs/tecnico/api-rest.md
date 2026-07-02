# API REST

A API e montada em `apps/api/src/app.ts`. Todas as rotas abaixo usam prefixo `/api`.

## Rotas Publicas

- `GET /health`: verifica status da API.
- `POST /contact`: registra mensagem publica da landing page.
- `POST /auth/login`: login com email e senha.
- `POST /auth/mfa/verify-login`: segunda etapa de login MFA.
- `POST /auth/password-reset/request`: envia instrucoes de reset por email quando a conta existe.
- `POST /auth/password-reset/confirm`: confirma reset com token.

## Rotas Autenticadas

- `POST /auth/logout`
- `GET /auth/me`
- `POST /auth/mfa/setup`
- `POST /auth/mfa/confirm`
- `POST /auth/mfa/disable`
- `GET /dashboard`
- `GET /search?q=...`
- `GET|POST|PUT|DELETE /departments`
- `GET|POST|PUT|DELETE /categories`
- `GET /categories/:id/next-code`
- `GET|POST|PUT|DELETE /assets`
- `GET|POST|PUT /maintenance`
- `GET|POST /transfers`
- `GET|POST /inventories`
- `GET|POST /qr`
- `GET|POST /reports`
- `GET /reports/options`
- `GET|PUT /settings`
- `GET /email/status`
- `POST /email/test`
- `GET /audit`
- `GET|POST /backups`
- `GET /backups/:id/download`
- `POST /backups/:id/restore`
- `DELETE /backups/:id`
- `PUT /backups/settings`
- `GET|POST|PUT|PATCH|DELETE /users`
- `GET /permissions`

## Uploads

- `POST /assets/:id/upload`: recebe ate 8 arquivos, limite de 8 MB por arquivo.
- `POST /maintenance/:id/upload`: recebe ate 8 arquivos, limite de 8 MB por arquivo.

Os arquivos sao gravados em `uploads/bens/{tenantId}/{assetId}` ou `uploads/manutencoes/{tenantId}/{maintenanceId}`.

## RBAC

O middleware `requireRole` controla acoes restritas. Exemplos:

- Criar/editar bens: Admin e Gestor.
- Baixar bem: Admin.
- Criar/editar departamentos: Admin e Gestor.
- Excluir logicamente departamento: Admin.
- Aprovar/rejeitar transferencias: Admin e Gestor.
- Salvar configuracoes: Admin.
- Backup e restauracao: Admin.
- Auditoria: Admin e Gestor.

## Inventarios

`POST /api/inventories` cria inventarios departamentais. O payload deve enviar `departmentId`; o campo `name`, caso enviado por clientes antigos, e ignorado. A API gera o identificador oficial no formato `DepartamentoSanitizado-NumeroSequencial-DDMMAAAA` e retorna `departmentId`, `department`, `sequence` e `activeDepartmentKey` na resposta.

Cada departamento pode ter apenas um inventario ativo (`EM_ANDAMENTO` ou legado `ATIVO`). Quando ja houver inventario ativo para o departamento, a API retorna `409`. `POST /api/inventories/:id/finish` conclui o ciclo e `POST /api/inventories/:id/cancel` cancela o ciclo; ambos liberam o departamento para nova criacao.

## Categorias e codigo patrimonial

`POST /api/assets` exige `categoryId` para novos bens e ignora codigo manual enviado pelo cliente. A API gera o codigo no formato `PAT-CM-ANO-CODIGO-SEQUENCIAL`, usando `sistema.codigoPrefixo`, a sigla do orgao e uma sequencia numerica global permanente por orgao.

`GET /api/categories/:id/next-code` retorna o proximo codigo previsto sem reservar a sequencia. A reserva definitiva acontece somente no cadastro do bem. O numero final nao reinicia por categoria nem por ano. Categorias inativas nao podem ser usadas em novos bens, e o codigo de uma categoria com bens vinculados nao pode ser alterado.

## Auditoria

Acoes importantes chamam `auditLog`, incluindo login/logout, contato publico, criacao/edicao/baixa de bens, upload, inventario, manutencao, transferencias, configuracoes e relatorios.

`GET /api/audit` aceita filtros server-side:

- `search`: busca por acao, entidade, registro, usuario ou metadados.
- `action`: filtra por acao.
- `entity`: filtra por entidade.
- `userId`: filtra por usuario.
- `dateFrom` e `dateTo`: periodo do evento.
- `sensitive`: `true` para eventos sensiveis ou `false` para eventos nao sensiveis.
- `page` e `pageSize`: paginacao, com padrao de 25 e maximo de 100.
- `take`: compatibilidade antiga para listar os ultimos eventos.

A resposta usa `{ data, meta, facets }`. `facets` retorna acoes, entidades e usuarios disponiveis para montar filtros no frontend.

Eventos sensiveis incluem login/logout, senha, MFA, backup, restore, categorias, baixa/exclusao logica, transferencia, manutencao, inventario e configuracoes.

Relatorios de auditoria usam `POST /api/reports/generate` com `type: "audit"` e aceitam os mesmos filtros, incluindo `userId` e `sensitive`.

Backups registram eventos `BACKUP_CREATE`, `BACKUP_AUTOMATIC_CREATE`, `BACKUP_RESTORE`, `BACKUP_DELETE` e `BACKUP_RETENTION_PURGE`.

Categorias e codigos patrimoniais registram `CATEGORY_CREATE`, `CATEGORY_UPDATE`, `CATEGORY_DISABLE` e `ASSET_CODE_GENERATE`.

Usuarios removidos por `DELETE /api/users/:id` recebem exclusao logica: saem da listagem administrativa, ficam inativos e nao podem autenticar, mas permanecem no banco para preservar historicos e auditoria.
