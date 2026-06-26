# Comandos Do Caveman Code

Este guia documenta o uso local da ferramenta `@juliusbrussee/caveman-code`, instalada globalmente para apoio em tarefas de desenvolvimento. Os comandos abaixo foram organizados a partir do `--help` da instalação local e da referência pública do projeto [JuliusBrussee/caveman-code](https://github.com/JuliusBrussee/caveman-code).

## Instalação E Validação

```bash
npm install -g @juliusbrussee/caveman-code
```

Instala a ferramenta globalmente via npm.

```bash
caveman --version
caveman-code --version
```

Confirma a versão instalada. Os dois binários apontam para a mesma ferramenta.

```bash
caveman --help
caveman-code --help
```

Mostra a lista completa de comandos, opções e variáveis de ambiente disponíveis.

## Binários Disponíveis

```bash
caveman
```

Atalho principal para iniciar o Caveman Code.

```bash
caveman-code
```

Nome completo do binário. Funciona de forma equivalente ao comando `caveman`.

## Uso Interativo

```bash
caveman
```

Abre uma sessão interativa no terminal.

```bash
caveman "explique este projeto"
```

Abre uma sessão interativa já com uma mensagem inicial.

```bash
caveman "Read package.json" "What dependencies do we have?"
```

Inicia a sessão com múltiplas mensagens.

## Modo Não Interativo

```bash
caveman -p "resuma este arquivo"
```

Processa o prompt e encerra a execução.

```bash
caveman --print "liste os arquivos TypeScript principais"
```

Forma longa equivalente ao `-p`.

## Anexar Arquivos Ao Prompt

```bash
caveman @README.md "resuma este documento"
```

Inclui o arquivo `README.md` no contexto da mensagem.

```bash
caveman @Docs/tecnico/api-rest.md @Docs/tecnico/modelo-de-dados.md "compare API e modelo de dados"
```

Inclui múltiplos arquivos no contexto.

## Sessões

```bash
caveman --continue "o que discutimos?"
```

Continua a sessão anterior.

```bash
caveman --resume
```

Abre seleção para retomar uma sessão existente.

```bash
caveman --session caminho/para/session.jsonl
```

Usa um arquivo de sessão específico.

```bash
caveman --fork caminho/para/session.jsonl
```

Cria uma nova sessão a partir de uma sessão existente.

```bash
caveman --no-session "analise sem salvar histórico"
```

Executa sem persistir sessão.

## Providers, Modelos E Thinking

```bash
caveman --provider openai --model gpt-4o-mini "ajude a refatorar este código"
```

Seleciona provider e modelo explicitamente.

```bash
caveman --model openai/gpt-4o "ajude a revisar este módulo"
```

Seleciona provider e modelo no mesmo argumento.

```bash
caveman --model sonnet:high "resolva este problema complexo"
```

Usa o atalho de nível de raciocínio no modelo.

```bash
caveman --thinking high "investigue este bug"
```

Define o nível de raciocínio da execução.

```bash
caveman --models claude-sonnet,claude-haiku,gpt-4o
```

Limita os modelos disponíveis para alternância durante a sessão.

## Ferramentas Disponíveis

Por padrão, o Caveman Code usa as ferramentas `read`, `bash`, `edit` e `write`.

```bash
caveman --tools read,grep,find,ls -p "revise o projeto sem alterar arquivos"
```

Modo recomendado para análise somente leitura.

```bash
caveman --no-tools -p "explique este texto sem usar ferramentas"
```

Desativa todas as ferramentas embutidas.

```bash
caveman --tools read,bash,grep -p "rode uma inspeção sem editar arquivos"
```

Permite apenas as ferramentas indicadas.

## Skills, Extensões, Templates E Temas

```bash
caveman --skill caminho/para/skill.md
```

Carrega uma skill específica.

```bash
caveman --extension caminho/para/extension.js
```

Carrega uma extensão específica.

```bash
caveman --prompt-template caminho/para/templates
```

Carrega templates de prompt.

```bash
caveman --theme caminho/para/theme.json
```

Carrega um tema visual.

```bash
caveman --no-skills --no-extensions --no-prompt-templates --no-themes
```

Desativa descoberta automática desses recursos.

## Gerenciar Extensões

```bash
caveman install <source>
```

Instala uma extensão e adiciona às configurações.

```bash
caveman remove <source>
```

Remove uma extensão das configurações.

```bash
caveman uninstall <source>
```

Alias para `remove`.

```bash
caveman update
```

Atualiza extensões instaladas, ignorando fontes fixadas.

```bash
caveman list
```

Lista extensões instaladas.

```bash
caveman config
```

Abre a interface TUI para habilitar ou desabilitar recursos de pacotes.

## Plugins

```bash
caveman plugin search browser
```

Pesquisa plugins em marketplaces configurados.

```bash
caveman plugin install owner/name
```

Instala um plugin pelo identificador `owner/name`.

```bash
caveman plugin list
```

Lista plugins instalados.

```bash
caveman plugin upgrade
```

Atualiza plugins instalados.

```bash
caveman plugin marketplace add <url>
```

Registra um marketplace remoto.

## Recipes

```bash
caveman run-recipe --list
```

Lista recipes disponíveis.

```bash
caveman run-recipe <name>
```

Executa uma recipe YAML no estilo Goose.

## Exportação

```bash
caveman --export session.jsonl output.html
```

Exporta uma sessão para HTML.

```bash
caveman --export ~/.cave/agent/sessions/--path--/session.jsonl
```

Exporta uma sessão usando o caminho padrão de armazenamento.

## Modo Offline

```bash
caveman --offline
```

Desativa operações de rede na inicialização. Também pode ser controlado por `PI_OFFLINE=1`.

## Variáveis De Ambiente

Configure chaves por variáveis de ambiente. Não registre valores reais na documentação, no Git ou no histórico do terminal.

```bash
OPENAI_API_KEY=<sua-chave>
ANTHROPIC_API_KEY=<sua-chave>
GEMINI_API_KEY=<sua-chave>
GROQ_API_KEY=<sua-chave>
OPENROUTER_API_KEY=<sua-chave>
AI_GATEWAY_API_KEY=<sua-chave>
AWS_PROFILE=<perfil-aws>
PI_OFFLINE=1
```

Outras variáveis aparecem em `caveman --help`, incluindo opções para Azure OpenAI, Bedrock, Groq, xAI, Cerebras, Mistral, MiniMax, ZAI, Kimi e diretórios internos do Caveman Code.

## Uso Seguro No Patrimônio360

- Prefira `caveman --tools read,grep,find,ls` quando quiser análise sem alterações.
- Evite passar segredos com `--api-key`, porque isso pode ficar no histórico do terminal.
- Use variáveis de ambiente ou arquivos `.env` locais para credenciais.
- Revise o escopo antes de habilitar `edit`, `write` ou `bash` em repositórios com mudanças importantes.
- Não confunda Caveman Code com os agentes locais do Patrimônio360. Os agentes do projeto continuam sendo executados com `npm run agent:*`.
- Não use Caveman Code para inserir dados mockados no banco do Patrimônio360.

## Exemplos Rápidos Para Este Projeto

```bash
caveman --tools read,grep,find,ls -p "analise os módulos de inventário e liste riscos sem editar arquivos"
```

Análise segura, sem escrita.

```bash
caveman @Docs/tecnico/api-rest.md @Docs/tecnico/modelo-de-dados.md "explique as principais entidades e rotas"
```

Leitura assistida da documentação técnica.

```bash
caveman --provider openai --model gpt-4o-mini --thinking medium "revise a documentação da pasta Docs"
```

Execução com provider, modelo e nível de raciocínio explícitos.
