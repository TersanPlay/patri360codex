# Modulo: Transferencias

## Objetivo

Formalizar a movimentacao de bens entre departamentos, com solicitacao, aprovacao, rejeicao, cancelamento, historico e termo em PDF.

## Tela

- Rota: `/app/transferencias`
- Pagina: `apps/web/src/pages/TransfersPage.tsx`

## Recursos Implementados

- Listagem com filtros por status, busca, origem, destino e periodo.
- Paginacao operacional de 10 registros por pagina.
- Criacao de solicitacao.
- Status `PENDENTE`, `APROVADA`, `REJEITADA` e `CANCELADA`.
- Aprovacao e rejeicao por perfil autorizado.
- Ao aprovar, atualiza o departamento do bem e cria `Movement`.
- Cancelamento de solicitacao pendente pelo solicitante, Admin ou Gestor.
- Termo/recibo de transferencia em PDF com origem, destino, solicitante, avaliador, datas, motivo, parecer e assinaturas.

## API

- `GET /api/transfers?page=1&pageSize=10`
- `POST /api/transfers`
- `POST /api/transfers/:id/approve`
- `POST /api/transfers/:id/reject`
- `POST /api/transfers/:id/cancel`
- `GET /api/transfers/:id/receipt`

### Filtros

`GET /api/transfers` aceita `status`, `search`, `fromDepartmentId`, `toDepartmentId`, `dateFrom`, `dateTo`, `page` e `pageSize`.

A resposta retorna `data` e `meta`, onde `meta` contem `page`, `pageSize`, `total` e `pageCount`.

## Modelos

- `TransferRequest`
- `Asset`
- `Department`
- `Movement`
- `User`
- `AuditLog`

## Permissoes

Todos os usuarios autenticados podem solicitar. Admin e Gestor podem aprovar ou rejeitar.

O cancelamento e permitido apenas quando a solicitacao esta `PENDENTE` e somente para o solicitante, Admin ou Gestor.

## Regras Operacionais

- O departamento destino deve ser diferente da origem atual do bem.
- Apenas solicitacoes `PENDENTE` podem ser aprovadas, rejeitadas ou canceladas.
- A movimentacao real do bem ocorre somente na aprovacao.
- Rejeicao e cancelamento preservam o departamento atual do bem.
- Eventos relevantes sao registrados na auditoria: solicitacao, aprovacao, rejeicao e cancelamento.
