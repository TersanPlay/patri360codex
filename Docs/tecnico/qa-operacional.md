# QA Operacional Por Fase

Checklist para validar o Patrimônio360 durante o polimento operacional dos módulos.

## Padrão Visual Obrigatório

- Fundo global claro `#fdfdfd`.
- Cards e painéis com radius até 8px.
- Sem cards aninhados sem necessidade.
- Sem overflow horizontal em desktop, tablet ou mobile.
- Textos longos devem truncar, quebrar linha de forma controlada ou usar `title` quando necessário.
- Selects customizados devem abrir acima de tabelas/cards, com portal, `z-index` alto, scroll interno e largura contida.
- Botões principais devem permanecer visíveis, acionáveis e sem texto estourado em mobile.
- Estados vazios devem ter ícone, título, descrição objetiva e ação quando houver próximo passo claro.

## Rotas De Smoke

- `/app/dashboard`: cards, gráficos, carrosséis e textos sem quebra ruim.
- `/app/inventarios`: fluxo clássico sem overflow e link para Inventários 2.
- `/app/inventarios2`: conferir item, salvar e próximo, QR manual, pausa local, somente leitura em inventário concluído/cancelado.
- `/app/backups`: gerar backup, bloquear restore de registro inválido, restaurar com confirmação, excluir, atualizar retenção.
- `/app/bens`: filtros, categoria real, faixa de valor, anexos e navegação para detalhe.
- `/app/departamentos`: busca, filtro por tipo, lista e formulário lateral sem sobreposição de selects.
- `/app/departamentos/:id/bens`: filtros do departamento e ações de bens.
- `/app/categorias`: criar, editar, excluir logicamente, reativar e conferir preview do código patrimonial.
- `/app/relatorios`: gerar PDF, CSV e XLSX com filtros aplicados e textos legíveis.
- `/app/manutencoes`: filtrar por busca, status, urgência, departamento, técnico e período.
- `/app/transferencias`: filtrar por busca, status, origem, destino e período; aprovar/rejeitar/cancelar.
- `/app/auditoria`: filtrar por usuário, ação, entidade, período, sensibilidade e abrir detalhes.
- `/app/configuracoes`: salvar configurações que possuem comportamento real e conferir auditoria.

## Fase 7: Checklist Final

- `CustomSelect` usa portal em `document.body`, fecha com `Esc` e clique externo, possui estado vazio e não fica por baixo de cards/tabelas.
- `FilterPanel`, `EmptyState`, `Pagination`, `StatCard` e `TableShell` são os padrões para filtros, vazio, paginação, métricas e tabelas novas ou polidas.
- Cards de filtros exibem busca/selects/datas, contador e ação `Limpar` com layout responsivo.
- Mensagens, navegação e títulos principais usam PT-BR com acentuação correta.
- Páginas com listas grandes usam paginação ou scroll interno claro, sem empurrar CTAs para fora da área útil.
- Antes de finalizar, rodar `npm run build -w @patrimonio360/web`, `npm run build -w @patrimonio360/api`, `npm run test` e `git diff --check`.
- Usar `agent-browser` de forma econômica após mudanças visuais ou funcionais relevantes: abrir apenas as rotas alteradas, testar select/modal/filtro crítico, verificar console e registrar somente achados importantes.

## Aceite Por Fase

- Fase 1: Inventários 2 sem quebra visual e com fluxo de conferência completo.
- Fase 2: backups válidos protegidos, registros inválidos bloqueados e restore com mensagem de reinício.
- Fase 3: bens e categorias usando categoria real como fonte preferida.
- Fase 4: relatórios sem texto corrompido e arquivos refletindo filtros.
- Fase 5: manutenções e transferências com filtros operacionais e CTAs claros.
- Fase 6: auditoria/configurações conectadas a eventos e comportamento real.
- Fase 7: componentes globais consistentes em todas as rotas.
