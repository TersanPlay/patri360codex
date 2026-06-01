# Modulo: Dashboard Principal

## Objetivo

Concentrar indicadores operacionais e atalhos para leitura rapida do estado patrimonial.

## Telas e Componentes

- Rota: `/app/dashboard`
- Pagina: `apps/web/src/pages/DashboardPage.tsx`
- Cards: `apps/web/src/components/dashboard`

## Recursos Implementados

- Metricas de bens totais, bens ativos, transferencias pendentes e manutencoes urgentes.
- Distribuicao de bens por departamento com grafico doughnut.
- Fila de manutencoes com ate 10 registros, 4 por pagina, setas e avanco automatico.
- Movimentacoes recentes com ate 10 registros, setas e avanco automatico.
- Processo de inventario com grafico semi radial por departamento.
- Busca global no header.
- Atualizacao via WebSocket em `/ws/dashboard`, com fallback de polling.
- URL do WebSocket montada pelo host atual do frontend, com suporte a `VITE_WS_BASE` e proxy `/ws` no Vite.

## API

- `GET /api/dashboard`
- `GET /api/search?q=...`
- WebSocket: `/ws/dashboard`

## Dados Envolvidos

- `Asset`
- `Department`
- `Movement`
- `Maintenance`
- `TransferRequest`
- `Inventory`
- `InventoryItem`

## Pontos de Atencao

O dashboard e composto por consultas agregadas. Mudancas de schema em bens, inventarios, transferencias ou manutencoes podem exigir ajuste em `apps/api/src/services/dashboard.ts`.
