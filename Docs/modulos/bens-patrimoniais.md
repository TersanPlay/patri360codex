# Modulo: Bens Patrimoniais

## Objetivo

Controlar o ciclo de vida dos bens, desde cadastro ate baixa, anexos, movimentacoes e relacoes com manutencao e inventario.

## Telas

- Lista: `/app/bens`
- Cadastro wizard: `/app/bens/novo`
- Detalhe: `/app/bens/:id`

## Recursos Implementados

- Listagem com filtros por busca, status, departamento, categoria cadastrada, conservacao, valor, aquisicao e anexos.
- Cadastro por wizard.
- Codigo patrimonial automatico no cadastro, baseado na categoria oficial.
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
- `AssetCategory`
- `AssetCodeSequence`
- `Department`
- `Maintenance`
- `InventoryItem`

## Categorias nos filtros

- A fonte oficial de categoria e `Asset.categoryId` / `Asset.categoryRef`.
- A tela `/app/bens` e a pagina de bens por departamento enviam `categoryId` quando a categoria foi cadastrada no modulo Categorias.
- Bens antigos sem `categoryId` continuam filtraveis por `category` textual como legado.
- Na exibicao, o sistema prefere `categoryRef.code + categoryRef.name` e usa `Asset.category` somente como fallback historico.

## Auditoria

Criacao, geracao de codigo, edicao, upload, transferencia e baixa geram eventos.
