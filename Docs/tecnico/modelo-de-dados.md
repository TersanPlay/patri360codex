# Modelo de Dados

O schema esta em `apps/api/prisma/schema.prisma` e usa Prisma com SQLite.

## Entidades Centrais

- `Tenant`: orgao/instancia. Relaciona usuarios, departamentos, bens, configuracoes e auditoria.
- `User`: usuario com `role`, credenciais, MFA, tokens de reset, transferencias e relatorios.
- `Department`: lotacao administrativa com codigo, tipo, responsavel, localizacao, bens e contador de sequencia de inventario.
- `AssetCategory`: categoria patrimonial oficial com nome, codigo, descricao e status ativo/inativo.
- `AssetCodeSequence`: controle do maior sequencial patrimonial global usado pelo orgao.
- `Asset`: bem patrimonial com codigo, categoria textual de snapshot, categoria oficial opcional, status, conservacao, valor, departamento, arquivos, movimentacoes, manutencoes e itens de inventario.
- `AssetFile`: fotos e documentos vinculados ao bem.
- `Movement`: historico definitivo de cadastro, transferencia e baixa.

## Fluxos Operacionais

- `TransferRequest`: solicitacao formal de transferencia com status `PENDENTE`, `APROVADA`, `REJEITADA` ou `CANCELADA`.
- `Maintenance`: ordem de manutencao com tipo, urgencia, status, custo, prazo, tecnico e resolucao.
- `MaintenanceFile`: anexos da manutencao.
- `Inventory`: ciclo de inventario fisico com responsavel, departamento, sequencia oficial, datas e status.
- `InventoryItem`: conferencia de cada bem, com situacao principal, comentario e quatro grupos de condicoes em JSON string.
- `GeneratedReport`: historico de relatorios gerados.
- `Setting`: configuracoes por secao e chave.
- `Backup`: historico de backups SQLite, tipo, status, tamanho, arquivo e usuario responsavel.
- `AuditLog`: eventos administrativos e operacionais.
- `ContactMessage`: mensagens recebidas pelo formulario publico da landing page.

## Multi-Tenant Futuro

A maioria dos modelos operacionais possui `tenantId` direto ou indireto por relacionamento com `Asset`. A UI ainda opera um orgao unico, mas o isolamento por tenant ja orienta consultas e auditoria.

## Campos JSON em String

Em `InventoryItem`, os campos abaixo armazenam arrays serializados:

- `operationalConditions`
- `physicalConditions`
- `administrativeConditions`
- `technicalComplements`

Esses campos sao parseados no serializer para chegar ao frontend como arrays.

## Nome e sequencia de inventario

Novos registros de `Inventory` sao sempre criados para um departamento. O frontend envia apenas `departmentId`; o backend gera `name` no padrao `DepartamentoSanitizado-NumeroSequencial-DDMMAAAA` e grava `sequence`.

A integridade e protegida por unicidade de `tenantId + name` e `tenantId + departmentId + sequence`. O campo `Department.inventorySequence` guarda o maior numero reservado para aquele departamento, evitando reutilizacao caso inventarios antigos sejam removidos. Inventarios legados podem permanecer com `departmentId` e `sequence` vazios para compatibilidade historica.

Para impedir duplicidade operacional, `Inventory.activeDepartmentKey` e preenchido com uma chave unica enquanto o inventario esta `EM_ANDAMENTO` ou legado `ATIVO`. Ao concluir ou cancelar, essa chave volta para `null`, permitindo um novo inventario no mesmo departamento.

## Categorias e codigo patrimonial

Novos bens devem informar `categoryId`. O backend busca a `AssetCategory` ativa, grava `Asset.categoryId`, preserva `Asset.category` como snapshot textual e gera `Asset.code` no formato:

```text
PAT-CM-2026-INF-000001
```

A sigla `PAT` vem de `Setting.sistema.codigoPrefixo`. A sigla do orgao vem do nome configurado em `perfil.orgao` ou do `Tenant.name`; orgaos com "Camara Municipal" usam `CM`, e os demais usam iniciais sanitizadas.

`AssetCodeSequence` usa `scope = GLOBAL` para manter uma sequencia numerica continua por `tenantId`. Ao criar um bem, o sequencial e incrementado em transacao e nao volta a ser usado, mesmo quando a categoria ou o ano mudam. Registros antigos por categoria/ano podem permanecer como legado, mas a nova geracao usa apenas o contador global.

Categorias desativadas preservam bens historicos, mas nao podem gerar novos codigos patrimoniais.

Filtros e relatorios devem preferir `categoryId` para categorias oficiais. O campo textual `Asset.category` permanece como snapshot e fallback para bens legados ou registros ainda nao vinculados a `AssetCategory`.
