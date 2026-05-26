# Modulo: Inventarios

## Objetivo

Executar inventario fisico dos bens, registrando situacao principal e condicoes detalhadas quando o bem e localizado.

## Tela

- Rota: `/app/inventarios`
- Pagina: `apps/web/src/pages/InventoriesPage.tsx`

## Recursos Implementados

- Criar inventario por todos os departamentos ou por departamento especifico.
- Selecionar inventario ativo.
- Card superior sticky em desktop/tablet.
- Conferencia por item.
- Status principal expandido:
  - `NAO_CONFERIDO`
  - `LOCALIZADO`
  - `NAO_LOCALIZADO`
  - `DIVERGENTE`
  - `TRANSFERIDO`
  - `BAIXADO`
  - `SEM_ETIQUETA`
  - `EM_ANALISE`
- Painel complementar somente para `LOCALIZADO`, com condicoes operacionais, fisicas, administrativas e complementos tecnicos.
- Comentario livre por item.
- Cards recolhiveis apos salvar conferencia.
- Acao secundaria "Ler QR" por codigo/payload colado.
- Resumo por status e botao de finalizar inventario.
- Inventario concluido fica somente leitura.

## API

- `GET /api/inventories`
- `POST /api/inventories`
- `GET /api/inventories/:id`
- `POST /api/inventories/:id/items/:itemId/check`
- `POST /api/inventories/:id/finish`

## Modelos

- `Inventory`
- `InventoryItem`
- `Asset`
- `Department`
- `User`
- `AuditLog`

## Validacoes

O backend valida a situacao principal e cada grupo complementar contra listas permitidas. Ao trocar de `LOCALIZADO` para outro status, os complementos sao limpos para evitar dados escondidos antigos.
