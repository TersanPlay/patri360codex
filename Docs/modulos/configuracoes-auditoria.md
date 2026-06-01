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

Comportamentos aplicados:

- `perfil.orgao` e `perfil.unidadeGestora`: aparecem no shell autenticado.
- `sistema.codigoPrefixo`: usado na geracao automatica de codigo patrimonial.
- `sistema.etiquetaPadrao`: usado como template inicial de QR Codes.
- `sistema.formatoRelatorio`: usado como formato inicial em relatorios.
- `sistema.bloquearInventarioConcluido`: controla se inventario concluido fica somente leitura.
- `seguranca.sessaoHoras`: define expiracao do JWT e do cookie de sessao no login.
- `seguranca.politicaSenha`: valida reset local e senha criada/redefinida por admin.
- `seguranca.exigirMfaGestores`: exige etapa MFA para Admin/Gestor que ja possuem segredo MFA configurado.
- `notificacoes.push`, `alertaManutencao` e `alertaInventario`: controlam o badge de alertas no header.
- `aparencia.background`, `accentColor`, `densidade` e `fonteTecnica`: aplicam variaveis visuais globais.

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

Canais externos como Email e WhatsApp ainda sao chaves operacionais preparadas para integracao futura; o sistema nao envia mensagens externas sem provedor configurado.
