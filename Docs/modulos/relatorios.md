# Modulo: Relatorios

## Objetivo

Gerar e manter historico de relatorios operacionais do patrimonio.

## Tela

- Rota: `/app/relatorios`
- Pagina: `apps/web/src/pages/ReportsPage.tsx`

## Tipos de Relatorio

- Bens
- Departamentos
- Manutencoes
- Inventarios
- Transferencias
- Auditoria

## Recursos Implementados

- Historico de relatorios gerados.
- Geracao por tipo.
- Download em PDF.
- Download em CSV.
- Exportacao tipo Excel pelo frontend quando disponivel na UI.

## API

- `GET /api/reports`
- `POST /api/reports/generate`
- `GET /api/reports/:id/download`

## Modelos

- `GeneratedReport`
- `Asset`
- `Department`
- `Maintenance`
- `Inventory`
- `Movement`
- `AuditLog`

## Pontos de Atencao

O PDF do backend lista dados serializados em formato simples. Melhorias futuras podem incluir templates por tipo de relatorio, tabelas formatadas e filtros avancados persistidos.
