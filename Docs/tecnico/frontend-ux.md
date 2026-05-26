# Frontend e UX

O frontend esta em `apps/web` e usa React, Vite, TypeScript, Tailwind CSS, Recharts, Chart.js, jsPDF e QRCode.

## Shell Autenticado

`AppShell.tsx` concentra:

- sidebar com modulos;
- header sticky;
- busca global;
- botao "Novo bem";
- notificacoes, ajuda e menu do usuario;
- outlet das paginas autenticadas.

## Design System Local

Componentes base ficam em `apps/web/src/components/ui`:

- `Button`
- `Field` e `Input`
- `Select` customizado
- `Dialog`
- `Panel`
- `Badge`
- `Skeleton`

## Padrao Visual

- Fundo: `#fdfdfd`.
- Texto principal: grafite.
- Acento: teal/esmeralda (`#0f766e` e variacoes).
- Borda: `border-line`.
- Painel: `glass-panel` com blur sutil, exceto menus que precisam ser opacos.
- Radius de cards e botoes: ate 8px.

## Graficos

- `DepartmentDistributionCard`: doughnut via Chart.js.
- `RecentMovementsCard`: carousel de movimentacoes.
- `MaintenanceQueueCard`: fila paginada de manutencoes.
- `InventoryProgressCard`: semi radial via Recharts, com gradientes e selecao por departamento.

## Responsividade

O header esconde blocos secundarios em telas menores para preservar a busca e a acao principal. A sidebar vira menu off-canvas em mobile.
