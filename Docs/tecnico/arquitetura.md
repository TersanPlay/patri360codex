# Arquitetura do Sistema

O Patrimonio360 e um monorepo com frontend React/Vite e backend Node/Express. O banco local usa Prisma com SQLite. O MVP opera para um orgao unico, mas o schema ja possui `Tenant` e `tenantId` nos principais modelos para evolucao multi-tenant futura.

## Estrutura Principal

- `apps/web`: aplicacao React, rotas protegidas, shell autenticado, paginas dos modulos e componentes UI.
- `apps/api`: API Express, rotas REST, Prisma, uploads, autenticacao JWT e auditoria.
- `apps/api/prisma/schema.prisma`: modelo relacional do sistema.
- `apps/api/prisma/seed.ts`: bootstrap seguro do orgao e administrador inicial, sem dados operacionais mockados.
- `apps/api/prisma/purge-mock-data.ts`: limpeza explicita de fingerprints conhecidos do seed antigo, protegida por variavel de ambiente.
- `apps/api/uploads`: destino de arquivos enviados em desenvolvimento.

## Comunicacao

O frontend usa `apps/web/src/lib/api.ts` para chamar a API com cookies. A autenticacao e mantida por JWT em cookie HttpOnly definido pelo backend. O dashboard tambem tenta conexao WebSocket em `/ws/dashboard` e usa fallback por polling quando necessario.

## Camadas do Backend

- `routes`: endpoints por dominio.
- `middleware/auth.ts`: leitura e validacao da sessao, RBAC por perfil.
- `services/audit.ts`: registro centralizado de eventos.
- `services/dashboard.ts`: composicao do snapshot do dashboard.
- `services/serializers.ts`: normalizacao de respostas, especialmente inventarios.
- `services/settings.ts`: defaults e normalizacao de configuracoes.

## Camadas do Frontend

- `components/layout/AppShell.tsx`: sidebar, header, busca global e menu do usuario.
- `components/ui`: botoes, campos, selects customizados, dialogs, panels e skeletons.
- `components/dashboard`: cards graficos e listas do dashboard.
- `context/AuthContext.tsx`: sessao, login, logout e MFA.
- `context/SettingsContext.tsx`: configuracoes efetivas do sistema.

## Regras Globais

- Fundo global claro `#fdfdfd`.
- Visual institucional com glass sutil, bordas finas e radius maximo de 8px.
- UI em PT-BR.
- Rotas autenticadas exigem usuario logado.
- Acoes sensiveis usam RBAC e registram auditoria quando implementado.
