# Modulo: Autenticacao e Usuarios

## Objetivo

Controlar acesso ao sistema com sessao segura, perfis de permissao e gestao administrativa de usuarios.

## Telas

- Login: `/login`
- Usuarios: `/app/usuarios`
- Permissoes: exibidas dentro do modulo de usuarios.

## Recursos Implementados

- Login/logout com JWT em cookie HttpOnly.
- Perfis `ADMIN`, `GESTOR` e `USUARIO`.
- Rotas protegidas no frontend.
- RBAC no backend.
- Reset de senha por email com token temporario armazenado como hash.
- MFA TOTP opcional com QR de configuracao.
- Gestao de usuarios: listar, criar, editar, ativar/desativar, excluir logicamente, alterar perfil e redefinir senha.

## API

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `POST /api/auth/password-reset/request`
- `POST /api/auth/password-reset/confirm`
- `POST /api/auth/mfa/setup`
- `POST /api/auth/mfa/confirm`
- `POST /api/auth/mfa/verify-login`
- `POST /api/auth/mfa/disable`
- `GET|POST /api/users`
- `PUT /api/users/:id`
- `DELETE /api/users/:id` (exclusao logica)
- `PATCH /api/users/:id/active`
- `PATCH /api/users/:id/password`
- `GET /api/permissions`

## Modelos

- `User`
- `PasswordResetToken`
- `AuditLog`

## Auditoria

Eventos de login, logout, MFA, reset, envio de email e exclusao logica de usuarios sao registrados no backend.
