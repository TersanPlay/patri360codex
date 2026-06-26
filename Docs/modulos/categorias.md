# Modulo: Categorias Patrimoniais

## Objetivo

Manter categorias reais de bens patrimoniais e usar essas categorias como fonte oficial para geracao automatica do codigo patrimonial.

## Tela

- Categorias: `/app/categorias`

## Recursos Implementados

- Listagem com busca por nome, codigo e descricao.
- Criacao de categoria com `nome`, `codigo`, `descricao` e status ativo/inativo.
- Edicao de categoria.
- Exclusao logica com confirmacao para preservar historico de bens.
- Reativacao de categoria.
- Contagem de bens vinculados.
- Preview do proximo codigo patrimonial no card de busca.
- Tabela operacional com colunas `Categoria`, `Codigo`, `Bens`, `Status` e `Acoes`.

## Padrao do Codigo Patrimonial

Bens novos usam o formato:

```text
PAT-CM-2026-INF-000001
```

Onde:

- `PAT`: prefixo patrimonial configurado em `sistema.codigoPrefixo`.
- `CM`: sigla do orgao. Se o nome do orgao contiver "Camara Municipal", usa `CM`; caso contrario, usa iniciais do orgao.
- `2026`: ano do servidor no momento do cadastro.
- `INF`: codigo da categoria.
- `000001`: sequencial global permanente do orgao.

Na tela, o card `Preview de nomenclatura` apresenta a legenda:

```text
PAT = Patrimonio
CM = Camara Municipal
2026 = Ano
INF = Sigla Categoria
000001 = Sequencial
```

## Regras

- O cadastro de bem novo exige uma categoria ativa.
- O campo `Codigo patrimonial` do wizard e somente leitura; a fonte oficial e o backend.
- A sequencia numerica e unica e continua por orgao, independentemente da categoria e do ano.
- O ano continua aparecendo no codigo como informacao de criacao, mas nao reinicia a sequencia.
- Numeros ja usados nao sao reaproveitados.
- O preview do card de busca usa uma categoria ativa para exemplificar o proximo codigo global.
- O preview nao reserva numeros; o numero oficial so e gravado quando um bem e cadastrado.
- O codigo de uma categoria com bens vinculados fica bloqueado para alteracao.
- Categorias inativas nao podem ser usadas em novos bens.
- A acao `Excluir` e logica: a categoria fica inativa, mas bens e historico permanecem preservados.
- Categorias inativas podem ser reativadas pela coluna `Acoes`.
- Bens antigos com categoria textual continuam visiveis como legado ate serem vinculados a uma categoria real.
- Filtros operacionais e relatorios usam `categoryId` para categorias reais e so usam texto quando o bem ainda for legado.
- Exportacoes devem exibir a categoria real como `SIGLA - NOME`, preservando o snapshot textual apenas quando `categoryRef` nao existir.

## API

- `GET /api/categories`
- `POST /api/categories`
- `PUT /api/categories/:id`
- `DELETE /api/categories/:id`
- `GET /api/categories/:id/next-code`

## Auditoria

O modulo registra:

- `CATEGORY_CREATE`
- `CATEGORY_UPDATE`
- `CATEGORY_DISABLE`
- `ASSET_CODE_GENERATE`
