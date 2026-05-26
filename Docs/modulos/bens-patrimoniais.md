# Modulo: Bens Patrimoniais

## Objetivo

Controlar o ciclo de vida dos bens, desde cadastro ate baixa, anexos, movimentacoes e relacoes com manutencao e inventario.

## Telas

- Lista: `/app/bens`
- Cadastro wizard: `/app/bens/novo`
- Detalhe: `/app/bens/:id`

## Recursos Implementados

- Listagem com filtros por busca, status, departamento, categoria, conservacao, fornecedor, valor, aquisicao e anexos.
- Cadastro por wizard.
- Edicao completa.
- Baixa patrimonial.
- Upload de fotos e documentos.
- Galeria/lista de anexos no detalhe.
- Historico de movimentacoes.
- Transferencia contextual.

## API

- `GET /api/assets`
- `POST /api/assets`
- `GET /api/assets/:id`
- `PUT /api/assets/:id`
- `DELETE /api/assets/:id`
- `POST /api/assets/:id/upload`
- `POST /api/assets/:id/transfer`

## Modelos

- `Asset`
- `AssetFile`
- `Movement`
- `Department`
- `Maintenance`
- `InventoryItem`

## Auditoria

Criacao, edicao, upload, transferencia e baixa geram eventos.
