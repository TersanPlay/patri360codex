# Modulo: Departamentos

## Objetivo

Gerenciar as unidades administrativas onde os bens estao alocados.

## Tela

- Rota: `/app/departamentos`
- Pagina: `apps/web/src/pages/DepartmentsPage.tsx`

## Recursos Implementados

- Listagem com busca e filtro por tipo.
- Cadastro de departamento.
- Edicao em UI.
- Exclusao logica.
- Estatisticas por departamento: total, ativos, em manutencao, baixados e valor patrimonial.
- Botao "Ver bens" para abrir a lista filtrada do departamento.

## Tipos

- Departamento
- Gabinete
- Sala
- Setor

## API

- `GET /api/departments`
- `POST /api/departments`
- `GET /api/departments/:id`
- `PUT /api/departments/:id`
- `DELETE /api/departments/:id`
- `GET /api/departments/:id/assets`

## Modelos

- `Department`
- `Asset`
- `AuditLog`

## Permissoes

- Admin e Gestor podem criar e editar.
- Apenas Admin pode excluir logicamente.
- Todos os usuarios autenticados podem consultar.
