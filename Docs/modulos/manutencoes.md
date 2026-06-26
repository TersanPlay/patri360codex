# Modulo: Manutencoes

## Objetivo

Controlar manutencoes preventivas, corretivas, preditivas e calibracoes, com prazos, custos, responsavel tecnico, anexos e encerramento formal.

## Tela

- Rota: `/app/manutencoes`
- Pagina: `apps/web/src/pages/MaintenancePage.tsx`

## Recursos Implementados

- Criar manutencao.
- Listar e filtrar por busca, bem, departamento, status, urgencia, responsavel tecnico e periodo de prazo.
- Paginacao operacional de 10 registros por pagina.
- Editar manutencao.
- Concluir ou cancelar com resolucao tecnica obrigatoria.
- Upload de anexos.
- Painel de custos por status, tipo, urgencia e mes.
- Lista/calendario por prazo.
- Integracao com dashboard pela fila de manutencoes.

## API

- `GET /api/maintenance?page=1&pageSize=10`
- `POST /api/maintenance`
- `PUT /api/maintenance/:id`
- `POST /api/maintenance/:id/upload`

### Filtros

`GET /api/maintenance` aceita `search`, `assetId`, `departmentId`, `status`, `urgency`, `technician`, `dateFrom`, `dateTo`, `page` e `pageSize`.

A resposta retorna `data` e `meta`, onde `meta` contem `page`, `pageSize`, `total` e `pageCount`.

## Modelos

- `Maintenance`
- `MaintenanceFile`
- `Asset`
- `User`
- `AuditLog`

## Regras Operacionais

- Ao abrir manutencao ativa, o bem fica como `MANUTENCAO`.
- Status terminais: `CONCLUIDA` e `CANCELADA`.
- Para concluir ou cancelar, a resolucao tecnica e obrigatoria.
- Manutencoes `CONCLUIDA` ou `CANCELADA` nao contam como abertas.
- Quando nao houver manutencao ativa vinculada ao bem, o bem retorna para `ATIVO`.
- Eventos relevantes sao registrados na auditoria: criacao, edicao, upload e encerramento/cancelamento.
