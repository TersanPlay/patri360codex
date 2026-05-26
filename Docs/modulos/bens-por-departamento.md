# Modulo: Bens por Departamento

## Objetivo

Permitir que o usuario visualize rapidamente todos os bens vinculados a uma unidade administrativa especifica.

## Tela

- Rota: `/app/departamentos/:id/bens`
- Pagina: `apps/web/src/pages/DepartmentAssetsPage.tsx`

## Recursos Implementados

- Cabecalho com informacoes do departamento.
- Listagem filtrada por departamento.
- Acoes contextuais para novo bem no departamento.
- Acesso ao detalhe do bem.
- Integracao com QR Code e transferencia conforme acoes do componente de bens.

## API

- `GET /api/departments/:id`
- `GET /api/departments/:id/assets`

## Modelos

- `Department`
- `Asset`

## Dependencias

Este modulo reutiliza parte da experiencia do modulo de bens patrimoniais e depende da consistencia do relacionamento `Asset.departmentId`.
