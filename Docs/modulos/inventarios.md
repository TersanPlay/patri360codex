# Modulo: Inventarios

## Objetivo

Executar inventario fisico dos bens, registrando situacao principal e condicoes detalhadas quando o bem e localizado.

## Tela

- Rota: `/app/inventarios`
- Pagina: `apps/web/src/pages/InventoriesPage.tsx`

## Recursos Implementados

- Criar inventario por departamento, com nome oficial gerado automaticamente pelo backend.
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
- Leitura opcional por camera usando `BarcodeDetector` quando o navegador/dispositivo suporta o recurso.
- Resumo por status e botao de finalizar inventario.
- Cancelamento de inventario em andamento, liberando o departamento para novo ciclo.
- Inventario concluido fica somente leitura.

## Nome oficial do inventario

Novos inventarios nao aceitam nome manual. O usuario seleciona o departamento e clica em `Iniciar inventario`; a API calcula o nome no formato:

`DepartamentoSanitizado-NumeroSequencial-DDMMAAAA`

Regras aplicadas:

- a sequencia e independente por departamento;
- o primeiro inventario de cada departamento usa `01`;
- a sequencia considera o maior numero ja usado e o contador do departamento, para nao reutilizar numeracao em caso de exclusao antiga;
- o nome do departamento remove acentos, espacos e caracteres especiais;
- a data usada e a data do servidor no momento da criacao;
- o nome gerado aparece no campo `Inventario ativo` e nao possui fluxo de edicao manual.

## Inventario ativo por departamento

Cada departamento pode possuir apenas um inventario ativo por vez. A UI bloqueia o botao `Iniciar inventario` quando o departamento selecionado ja possui inventario `EM_ANDAMENTO` ou legado `ATIVO`, e permite abrir o inventario atual diretamente.

O backend repete a validacao em `POST /api/inventories` e retorna `409` com mensagem orientando finalizar ou cancelar o inventario atual. Ao finalizar ou cancelar, o status passa para `CONCLUIDO` ou `CANCELADO`, `endDate` e preenchido e a chave ativa do departamento e liberada.

## API

- `GET /api/inventories`
- `POST /api/inventories`: requer `departmentId`; qualquer `name` enviado pelo cliente e ignorado.
- `GET /api/inventories/:id`
- `POST /api/inventories/:id/items/:itemId/check`
- `POST /api/inventories/:id/finish`
- `POST /api/inventories/:id/cancel`

## Modelos

- `Inventory`
- `InventoryItem`
- `Asset`
- `Department`
- `User`
- `AuditLog`

## Validacoes

O backend valida a situacao principal e cada grupo complementar contra listas permitidas. Ao trocar de `LOCALIZADO` para outro status, os complementos sao limpos para evitar dados escondidos antigos.
