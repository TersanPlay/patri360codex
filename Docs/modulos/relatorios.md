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
- Filtros avancados por busca, periodo, departamento, status, categoria, conservacao, urgencia, anexos, acao e entidade, conforme o tipo.
- Filtro de categoria oficial por `categoryId`, com fallback legado por `category` textual para bens antigos.
- Previa formatada na UI com resumo, colunas oficiais e ate 60 linhas visiveis.
- Download em PDF institucional gerado no backend.
- Download em CSV gerado no backend.
- Exportacao Excel `.xlsx` real gerada no backend.
- Historico baixa novamente o arquivo no mesmo formato registrado.

## Consistencia de categorias

- `GET /api/reports/options` retorna `assetCategories` com `id`, `name`, `code` e `active`.
- A UI envia `categoryId` quando o usuario seleciona uma categoria cadastrada.
- A UI envia `category` apenas quando o usuario escolhe uma opcao marcada como legado.
- Relatorios de bens e manutencoes usam a mesma regra na previa, PDF, CSV e XLSX.
- Nas linhas exportadas, categorias reais aparecem como `SIGLA - NOME`; categorias legadas mantem o texto historico.

## API

- `GET /api/reports`
- `GET /api/reports/options`
- `POST /api/reports/generate`
- `GET /api/reports/:id/download`

## Modelos

- `GeneratedReport`
- `Asset`
- `Department`
- `Maintenance`
- `Inventory`
- `TransferRequest`
- `AuditLog`

## Pontos de Atencao

O modulo ja gera arquivos reais por backend. Melhorias futuras podem incluir brasao/assinaturas oficiais, numeracao por orgao e agendamento automatico de relatorios.
