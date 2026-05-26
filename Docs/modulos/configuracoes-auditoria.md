# Modulo: Configuracoes e Auditoria

## Objetivo

Centralizar parametros do sistema e permitir rastreabilidade de eventos operacionais.

## Telas

- Configuracoes: `/app/configuracoes`
- Auditoria: `/app/auditoria`

## Configuracoes

Secoes usadas na UI:

- Perfil
- Notificacoes
- Seguranca
- Sistema
- Aparencia

As configuracoes sao persistidas em `Setting` e normalizadas pelo backend antes de salvar.

## Auditoria

A tela de auditoria permite consultar eventos por acao, entidade, usuario, periodo e busca textual. Tambem possui exportacao CSV no frontend.

## API

- `GET /api/settings`
- `PUT /api/settings`
- `GET /api/audit`

## Modelos

- `Setting`
- `AuditLog`
- `User`
- `Tenant`

## Permissoes

- Configuracoes: leitura autenticada; escrita apenas Admin.
- Auditoria: Admin e Gestor.

## Pontos de Atencao

Nem toda configuracao muda comportamento global ainda. Algumas ja afetam a experiencia, como aparencia/densidade, prefixo de codigo patrimonial e dados institucionais usados no shell.
