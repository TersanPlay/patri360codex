# Modelo de Dados

O schema esta em `apps/api/prisma/schema.prisma` e usa Prisma com SQLite.

## Entidades Centrais

- `Tenant`: orgao/instancia. Relaciona usuarios, departamentos, bens, configuracoes e auditoria.
- `User`: usuario com `role`, credenciais, MFA, tokens de reset, transferencias e relatorios.
- `Department`: lotacao administrativa com codigo, tipo, responsavel, localizacao e bens.
- `Asset`: bem patrimonial com codigo, categoria, status, conservacao, valor, departamento, arquivos, movimentacoes, manutencoes e itens de inventario.
- `AssetFile`: fotos e documentos vinculados ao bem.
- `Movement`: historico definitivo de cadastro, transferencia e baixa.

## Fluxos Operacionais

- `TransferRequest`: solicitacao formal de transferencia com status `PENDENTE`, `APROVADA`, `REJEITADA` ou `CANCELADA`.
- `Maintenance`: ordem de manutencao com tipo, urgencia, status, custo, prazo, tecnico e resolucao.
- `MaintenanceFile`: anexos da manutencao.
- `Inventory`: ciclo de inventario fisico com responsavel, datas e status.
- `InventoryItem`: conferencia de cada bem, com situacao principal, comentario e quatro grupos de condicoes em JSON string.
- `GeneratedReport`: historico de relatorios gerados.
- `Setting`: configuracoes por secao e chave.
- `AuditLog`: eventos administrativos e operacionais.

## Multi-Tenant Futuro

A maioria dos modelos operacionais possui `tenantId` direto ou indireto por relacionamento com `Asset`. A UI ainda opera um orgao unico, mas o isolamento por tenant ja orienta consultas e auditoria.

## Campos JSON em String

Em `InventoryItem`, os campos abaixo armazenam arrays serializados:

- `operationalConditions`
- `physicalConditions`
- `administrativeConditions`
- `technicalComplements`

Esses campos sao parseados no serializer para chegar ao frontend como arrays.
