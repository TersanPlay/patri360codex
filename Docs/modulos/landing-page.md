# Modulo: Landing Page Institucional

## Objetivo

Apresentar o Patrimonio360 como solucao para administracao publica antes do login.

## Tela

- Rota: `/`
- Pagina: `apps/web/src/pages/LandingPage.tsx`

## Recursos Implementados

- Hero institucional.
- Secoes de recursos, beneficios e conformidade.
- Footer/contato institucional.
- Formulario de contato funcional com validacao e registro no backend.
- Atalho para login.
- Imagem visual em `apps/web/public/hero-patrimonio360.png`.

## Design

A landing mantem a direcao visual do app:

- fundo claro `#fdfdfd`;
- acento teal;
- cards de informacao com borda fina;
- foco em administracao publica e controle patrimonial.

## API

- `POST /api/contact`

## Modelos

- `ContactMessage`
- `AuditLog`

## Pontos de Atencao

O contato fica registrado localmente e auditado. Envio externo por email/CRM ainda depende de provedor futuro.
