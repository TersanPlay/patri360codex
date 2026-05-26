# Modulo: Manutencoes

## Objetivo

Controlar manutencoes preventivas e corretivas, prazos, custos, responsavel tecnico, anexos e conclusao.

## Tela

- Rota: `/app/manutencoes`
- Pagina: `apps/web/src/pages/MaintenancePage.tsx`

## Recursos Implementados

- Criar manutencao.
- Listar e filtrar por status e urgencia.
- Editar manutencao.
- Concluir com resolucao tecnica.
- Upload de anexos.
- Painel de custos por status, tipo, urgencia e mes.
- Lista/calendario por prazo.
- Integracao com dashboard pela fila de manutencoes.

## API

- `GET /api/maintenance`
- `POST /api/maintenance`
- `PUT /api/maintenance/:id`
- `POST /api/maintenance/:id/upload`

## Modelos

- `Maintenance`
- `MaintenanceFile`
- `Asset`
- `User`
- `AuditLog`

## Regras Operacionais

Ao abrir manutencao, o bem pode ser marcado como `MANUTENCAO`. Ao concluir a ultima manutencao aberta de um bem, ele retorna para `ATIVO`.
