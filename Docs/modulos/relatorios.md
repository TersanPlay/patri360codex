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
- Previa formatada na UI com resumo, colunas oficiais e ate 60 linhas visiveis.
- Download em PDF institucional gerado no backend.
- Download em CSV gerado no backend.
- Exportacao Excel `.xlsx` real gerada no backend.
- Historico baixa novamente o arquivo no mesmo formato registrado.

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
