# Servico de email Outlook/Microsoft

## Objetivo

O Patrimonio360 possui um servico real de email para reset de senha, contato institucional e avisos administrativos. O envio oficial deve usar Microsoft Graph com uma conta institucional. O SMTP Outlook/Hotmail fica como perfil alternativo para conta pessoal usando app password.

## Perfis suportados

- `institutional`: usa Microsoft Graph `sendMail` e e o perfil recomendado para producao.
- `hotmail`: usa SMTP Outlook/Hotmail com STARTTLS na porta `587` e app password da conta Microsoft.

Nao existe perfil alternativo de simulacao para email. Em testes automatizados ou ambientes sem credenciais, use `EMAIL_ENABLED=false`; o envio sera ignorado de forma auditada como `EMAIL_SKIPPED`, sem rede externa.

## Variaveis de ambiente

Configure apenas em `apps/api/.env`, nunca no Git:

- `EMAIL_ENABLED=true`
- `EMAIL_DEFAULT_PROFILE=institutional`
- `EMAIL_FROM_NAME=Patrimonio360`
- `EMAIL_BASE_URL=http://localhost:5174`
- `EMAIL_CONTACT_TO=<email-destino-contato>`

Microsoft Graph:

- `EMAIL_GRAPH_TENANT_ID`
- `EMAIL_GRAPH_CLIENT_ID`
- `EMAIL_GRAPH_CLIENT_SECRET`
- `EMAIL_GRAPH_FROM`

SMTP Outlook/Hotmail com app password:

- `EMAIL_SMTP_HOST=smtp-mail.outlook.com`
- `EMAIL_SMTP_PORT=587`
- `EMAIL_SMTP_USER`
- `EMAIL_SMTP_PASSWORD`
- `EMAIL_SMTP_FROM`
- `EMAIL_SMTP_AUTH_MODE=password`

## Hotmail pessoal com app password

Para `tersandropbs@hotmail.com`, o perfil suportado no projeto e app password. Configure no `.env`:

```env
EMAIL_ENABLED=true
EMAIL_DEFAULT_PROFILE=hotmail
EMAIL_SMTP_HOST=smtp-mail.outlook.com
EMAIL_SMTP_PORT=587
EMAIL_SMTP_USER=tersandropbs@hotmail.com
EMAIL_SMTP_FROM=tersandropbs@hotmail.com
EMAIL_SMTP_AUTH_MODE=password
EMAIL_SMTP_PASSWORD=<app-password-da-conta-microsoft>
```

Nao use a senha normal da conta quando a Microsoft exigir app password. O valor deve ficar somente em `apps/api/.env`.

## Regras de seguranca

- Tokens de reset sao armazenados como hash SHA-256 em `PasswordResetToken.token`.
- A API de reset nunca retorna token em producao; o token bruto vai apenas no link enviado por email.
- Segredos, senhas, refresh tokens e client secrets nao podem aparecer em logs, auditoria, resposta HTTP ou documentacao versionada.
- O formulario publico de contato e o reset usam throttle simples em memoria para reduzir abuso.
- Eventos de envio sao auditados como `EMAIL_SEND_SUCCESS`, `EMAIL_SEND_FAILURE` ou `EMAIL_SKIPPED`.

## Endpoints

- `GET /api/email/status`: Admin; mostra perfis configurados e remetentes mascarados.
- `POST /api/email/test`: Admin; envia email de teste para o destino informado.
- `POST /api/auth/password-reset/request`: publico; envia instrucoes por email quando o usuario existe.
- `POST /api/contact`: publico; salva contato e tenta notificar o responsavel.

## Observacoes Microsoft

O Microsoft Graph exige um aplicativo no Microsoft Entra com permissao `Mail.Send` e consentimento administrativo. Para Hotmail pessoal, use o perfil SMTP com app password quando a conta permitir envio autenticado.
