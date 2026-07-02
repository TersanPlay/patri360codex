# Módulo: Configurações e Auditoria

## Objetivo

Centralizar parâmetros do sistema e permitir rastreabilidade operacional com filtros reais, paginação, detalhe de evento e exportação por relatório.

## Telas

- Configurações: `/app/configuracoes`
- Auditoria: `/app/auditoria`

## Configurações

As configurações são persistidas em `Setting`, normalizadas pelo backend e auditadas como evento `UPDATE` na entidade `Setting`.

Seções usadas na UI:

- Perfil
- Notificações
- Segurança
- Sistema
- Aparência

### Aplicado agora

Estas chaves já alteram comportamento real do sistema:

- `perfil.orgao`: aparece em relatórios, cabeçalhos e identificação institucional.
- `perfil.unidadeGestora`: referência administrativa padrão.
- `perfil.responsavelPatrimonio`: referência operacional para relatórios e conferências.
- `notificacoes.email`: controla o uso do servico de email Outlook/Microsoft quando `EMAIL_ENABLED=true`.
- `notificacoes.push`, `notificacoes.alertaManutencao`, `notificacoes.alertaInventario`: controlam alertas internos no app.
- `seguranca.sessaoHoras`: define expiração do JWT e do cookie de sessão no login.
- `seguranca.exigirMfaGestores`: exige etapa MFA para Admin/Gestor quando MFA estiver configurado.
- `seguranca.politicaSenha`: valida novas senhas em reset, usuários e agentes locais.
- `sistema.codigoPrefixo`: usado na geração automática de código patrimonial.
- `sistema.etiquetaPadrao`: usado como template inicial de QR Codes.
- `sistema.formatoRelatorio`: usado como formato inicial em relatórios.
- `sistema.bloquearInventarioConcluido`: mantém inventários concluídos/cancelados somente leitura.
- `sistema.backupAutomatico`: ativa ou pausa a rotina diária de backup enquanto a API está ligada.
- `sistema.backupHorario`: define o horário do backup automático.
- `sistema.backupRetencao`: define a retenção de backups automáticos.
- `aparencia.background`, `aparencia.accentColor`, `aparencia.densidade`, `aparencia.fonteTecnica`: aplicam variáveis visuais globais.

### Preparado

Estas chaves aparecem no painel para deixar o produto preparado, mas não enviam mensagens externas nesta fase:

- `notificacoes.whatsapp`

## Auditoria

`GET /api/audit` aplica filtros no backend e retorna:

- `data`: eventos da página atual.
- `meta`: paginação com `page`, `pageSize`, `total` e `pageCount`.
- `facets`: ações, entidades e usuários disponíveis no tenant.

Filtros disponíveis:

- `search`
- `action`
- `entity`
- `userId`
- `dateFrom`
- `dateTo`
- `sensitive`
- `page`
- `pageSize`

O parâmetro legado `take` continua compatível para clientes antigos.

### Eventos sensíveis

São destacados como sensíveis eventos ligados a:

- login/logout, senha e MFA;
- backup e restauração;
- categorias e geração de código patrimonial;
- baixa ou exclusão lógica;
- transferência;
- manutenção;
- inventário;
- configurações.

## Exportação

A tela de auditoria exporta via `/api/reports/generate` com `type: "audit"`, usando os mesmos filtros ativos. Os formatos suportados são PDF, CSV e XLSX.

## Permissões

- Configurações: leitura autenticada; escrita apenas Admin.
- Auditoria: Admin e Gestor.

## Pontos de Atenção

Email usa o servico Outlook/Microsoft quando o ambiente possui credenciais. WhatsApp segue como configuracao preparada para integracao futura.
