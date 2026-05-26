# Modulo: Transferencias

## Objetivo

Formalizar a movimentacao de bens entre departamentos, com solicitacao, aprovacao e historico.

## Tela

- Rota: `/app/transferencias`
- Pagina: `apps/web/src/pages/TransfersPage.tsx`

## Recursos Implementados

- Listagem com filtros por status e busca.
- Criacao de solicitacao.
- Status `PENDENTE`, `APROVADA`, `REJEITADA` e `CANCELADA`.
- Aprovacao e rejeicao por perfil autorizado.
- Ao aprovar, atualiza o departamento do bem e cria `Movement`.
- Termo/recibo de transferencia em PDF.

## API

- `GET /api/transfers`
- `POST /api/transfers`
- `POST /api/transfers/:id/approve`
- `POST /api/transfers/:id/reject`
- `POST /api/transfers/:id/cancel`
- `GET /api/transfers/:id/receipt`

## Modelos

- `TransferRequest`
- `Asset`
- `Department`
- `Movement`
- `User`
- `AuditLog`

## Permissoes

Todos os usuarios autenticados podem solicitar. Admin e Gestor podem aprovar ou rejeitar.
