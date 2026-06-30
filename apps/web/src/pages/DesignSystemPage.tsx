import { useMemo, useState, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowRightLeft,
  Boxes,
  Check,
  Clipboard,
  Eye,
  FileText,
  FileUp,
  Filter,
  History,
  Layers3,
  ListChecks,
  type LucideIcon,
  LayoutDashboard,
  MonitorSmartphone,
  Palette,
  QrCode,
  ShieldCheck,
  Sparkles,
  Table2,
  TerminalSquare
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { Field, Input, Textarea } from "../components/ui/Field";
import { FilterPanel } from "../components/ui/FilterPanel";
import { Pagination } from "../components/ui/Pagination";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { StatCard } from "../components/ui/StatCard";
import { TableShell } from "../components/ui/TableShell";
import { DepartmentDistributionCard } from "../components/dashboard/DepartmentDistributionCard";
import { InventoryProgressCard } from "../components/dashboard/InventoryProgressCard";
import { MaintenanceQueueCard } from "../components/dashboard/MaintenanceQueueCard";
import { RecentMovementsCard } from "../components/dashboard/RecentMovementsCard";
import { AssetTable } from "../components/app/AssetTable";
import { Dialog } from "../components/ui/Dialog";
import type { Asset } from "../types";

const sections = [
  { id: "visao", label: "Visão" },
  { id: "tokens", label: "Tokens" },
  { id: "tipografia", label: "Tipografia" },
  { id: "graficos", label: "Gráficos" },
  { id: "componentes", label: "Componentes" },
  { id: "operacionais", label: "Operacionais" },
  { id: "fluxos", label: "Fluxos" },
  { id: "estados", label: "Estados" },
  { id: "padroes", label: "Padrões" },
  { id: "tecnologias", label: "Tecnologias" },
  { id: "codigo", label: "Código" }
];

const colors = [
  { name: "Paper", value: "#fdfdfd", use: "Fundo global" },
  { name: "Grafite", value: "#18201f", use: "Texto principal" },
  { name: "Civic", value: "#0f766e", use: "Ação primária" },
  { name: "Âmbar", value: "#b7791f", use: "Atenção" },
  { name: "Danger", value: "#b42318", use: "Risco" },
  { name: "Line", value: "#dbe5e1", use: "Bordas" }
];

const technologies = [
  ["React + Vite", "Interface SPA, rotas públicas e shell autenticado."],
  ["TypeScript", "Contratos visuais e tipos compartilhados do frontend."],
  ["Tailwind CSS", "Tokens utilitários, responsividade e glass institucional."],
  ["Lucide Icons", "Ícones funcionais em botões, abas, estados e cards."],
  ["Chart.js", "Doughnut institucional para distribuição de bens por departamento."],
  ["react-chartjs-2", "Ponte React usada para renderizar o doughnut sem canvas manual."],
  ["Recharts", "Semi-radial interativo para progresso de inventário e barras auxiliares."],
  ["Express + Prisma", "Contexto técnico das APIs REST e persistência SQLite."],
  ["jsPDF / exportações", "Relatórios e etiquetas com geração de arquivo real."]
];

const modulePatterns: Array<{ icon: LucideIcon; title: string; text: string }> = [
  { icon: Filter, title: "Filtros", text: "Sempre com limpar, contador e selects acima das tabelas." },
  { icon: Table2, title: "Listas", text: "Densidade controlada, truncamento e ação clara por linha." },
  { icon: MonitorSmartphone, title: "Responsivo", text: "Campos quebram em 1 ou 2 colunas sem overflow horizontal." }
];

const typographyScale = [
  {
    name: "Display",
    className: "text-4xl sm:text-6xl font-semibold leading-tight",
    weight: "600",
    line: "tight",
    use: "Hero público e títulos de alto impacto.",
    sample: "Gestão inteligente de bens públicos."
  },
  {
    name: "H1",
    className: "text-2xl sm:text-3xl font-semibold",
    weight: "600",
    line: "normal",
    use: "Título principal de páginas internas.",
    sample: "Sistema de Inventários"
  },
  {
    name: "H2",
    className: "text-2xl font-semibold",
    weight: "600",
    line: "normal",
    use: "Seções de página e grupos de conteúdo.",
    sample: "Especificações técnicas"
  },
  {
    name: "H3",
    className: "text-lg font-semibold",
    weight: "600",
    line: "normal",
    use: "Cards, painéis e blocos operacionais.",
    sample: "Arquivos do Bem"
  },
  {
    name: "Body",
    className: "text-base leading-7",
    weight: "400",
    line: "1.75rem",
    use: "Parágrafos explicativos e descrições longas.",
    sample: "Controle patrimonial com rastreabilidade e leitura clara."
  },
  {
    name: "Body small",
    className: "text-sm leading-6 text-muted",
    weight: "400",
    line: "1.5rem",
    use: "Ajuda contextual, detalhes e textos secundários.",
    sample: "Use filtros para localizar bens por categoria, status ou período."
  },
  {
    name: "Label",
    className: "font-mono text-[11px] uppercase text-muted",
    weight: "400/600",
    line: "compacta",
    use: "Rótulos de campos, abas, cards e metadados técnicos.",
    sample: "CÓDIGO PATRIMONIAL"
  },
  {
    name: "Code",
    className: "font-mono text-xs text-civic",
    weight: "400",
    line: "1.5rem",
    use: "Códigos patrimoniais, chaves, rotas e valores técnicos.",
    sample: "PAT-CM-2026-INF-000001"
  },
  {
    name: "Metric",
    className: "text-2xl font-semibold text-graphite",
    weight: "600",
    line: "normal",
    use: "Números de dashboards, cards de resumo e progresso.",
    sample: "1.248"
  },
  {
    name: "Table header",
    className: "font-mono text-[11px] uppercase text-muted",
    weight: "600",
    line: "compacta",
    use: "Cabeçalhos de tabelas e grids operacionais.",
    sample: "STATUS · DEPARTAMENTO · AÇÕES"
  },
  {
    name: "Button label",
    className: "font-mono text-xs font-semibold uppercase",
    weight: "600",
    line: "normal",
    use: "Comandos de interface e CTAs.",
    sample: "GERAR BACKUP AGORA"
  }
];

const typographyPractices = [
  "Não usar font-size baseado em viewport, como text-[vw].",
  "Manter letter-spacing neutro para preservar leitura técnica.",
  "Evitar quebra letra por letra em códigos, nomes e títulos.",
  "Usar min-w-0, truncate e title quando o conteúdo técnico for longo.",
  "Garantir contraste entre texto principal, muted e estados críticos."
];

const chartDepartments = [
  { id: "administracao", name: "Administração", type: "DEPARTAMENTO", count: 842 },
  { id: "financas", name: "Finanças", type: "DEPARTAMENTO", count: 618 },
  { id: "educacao", name: "Educação", type: "DEPARTAMENTO", count: 574 },
  { id: "saude", name: "Saúde", type: "DEPARTAMENTO", count: 487 },
  { id: "obras", name: "Obras", type: "SETOR", count: 362 },
  { id: "outros", name: "Outros setores", type: "AGRUPADO", count: 364 }
];

const chartInventory = {
  id: "inv-demo",
  name: "Inventário físico 2026",
  status: "EM_ANDAMENTO",
  total: 250,
  checked: 170,
  percent: 68,
  departments: [
    { id: "administracao", name: "Administração", total: 74, checked: 68, percent: 92 },
    { id: "financas", name: "Finanças", total: 50, checked: 37, percent: 74 },
    { id: "educacao", name: "Educação", total: 62, checked: 40, percent: 65 },
    { id: "saude", name: "Saúde", total: 44, checked: 25, percent: 58 },
    { id: "obras", name: "Obras", total: 20, checked: 8, percent: 41 }
  ]
};

const chartPatterns = [
  ["Paleta", "Teal institucional como eixo principal, com azul, verde, âmbar e cinzas para comparação."],
  ["Tooltip", "Sempre mostra valor absoluto e contexto; percentuais usam formatação pt-BR."],
  ["Legenda", "Preferir legenda própria ao lado ou abaixo do gráfico, com cor, nome curto, valor e percentual."],
  ["Métrica central", "Doughnut e semi-radial exibem o número principal no centro para leitura rápida."],
  ["Responsividade", "Container com dimensões estáveis; legenda quebra abaixo em telas menores."],
  ["Estado vazio", "Quando não há dados, mostrar mensagem discreta no mesmo card, sem gráfico falso."]
];

const chartSnippets = [
  {
    title: "Doughnut por departamento",
    code: String.raw`<DepartmentDistributionCard
  departments={[
    { id: "administracao", name: "Administração", type: "DEPARTAMENTO", count: 842 },
    { id: "financas", name: "Finanças", type: "DEPARTAMENTO", count: 618 }
  ]}
/>`
  },
  {
    title: "Semi-radial de inventário",
    code: String.raw`<InventoryProgressCard
  inventory={{
    id: "inv-2026",
    name: "Inventário físico 2026",
    status: "EM_ANDAMENTO",
    total: 250,
    checked: 170,
    percent: 68,
    departments: [...]
  }}
/>`
  },
  {
    title: "Paleta institucional",
    code: String.raw`const chartPalette = [
  ["#0f766e", "#35c79b"],
  ["#3b8fd8", "#9bc5ef"],
  ["#91cf72", "#cbe7a9"],
  ["#b7791f", "#f1cf78"],
  ["#52616b", "#a7b3ba"]
] as const;`
  },
  {
    title: "Tooltip e legenda",
    code: String.raw`tooltip: {
  displayColors: false,
  callbacks: {
    label: (context) => {
      const value = Number(context.raw ?? 0);
      return \` \${context.label}: \${formatNumber(value)} bens\`;
    }
  }
}`
  }
];

const sampleDepartment = {
  id: "dep-ti",
  name: "Dep. Tecnologia da Informação",
  code: "DTI",
  type: "DEPARTAMENTO",
  active: true
};

const sampleAssets: Asset[] = [
  {
    id: "asset-1",
    code: "PAT-CM-2026-INF-000001",
    name: "Computador de Mesa",
    categoryId: "cat-inf",
    category: "INFORMÁTICA",
    categoryRef: { id: "cat-inf", name: "INFORMÁTICA", code: "INF", active: true },
    status: "ATIVO",
    conservation: "NOVO",
    value: 25000,
    departmentId: sampleDepartment.id,
    department: sampleDepartment,
    serialNumber: "52659874526545",
    responsible: "Cristiano Martins",
    files: [{ id: "file-1", kind: "FOTO", category: "FOTO", filename: "foto-principal.jpg", url: "#", mimeType: "image/jpeg", size: 46000, isPrimary: true, createdAt: "2026-06-05T10:00:00.000Z" }]
  },
  {
    id: "asset-2",
    code: "PAT-CM-2026-MOB-000002",
    name: "Mesa Executiva",
    categoryId: "cat-mob",
    category: "MOBILIÁRIO",
    categoryRef: { id: "cat-mob", name: "MOBILIÁRIO", code: "MOB", active: true },
    status: "MANUTENCAO",
    conservation: "BOM",
    value: 4200,
    departmentId: sampleDepartment.id,
    department: sampleDepartment,
    responsible: "Maria Izabel",
    files: []
  }
];

const sampleMovements = [
  {
    id: "mov-1",
    type: "TRANSFERENCIA",
    createdAt: "2026-06-28T09:41:00.000Z",
    reason: "Transferência realizada",
    notes: "Disponibilização para reunião administrativa",
    asset: { id: "asset-1", name: "Computador de Mesa", code: "PAT-CM-2026-INF-000001" },
    fromDepartment: { name: "Sala de Tecnologia" },
    toDepartment: { name: "Administração Geral" },
    user: { name: "Administrador" }
  },
  {
    id: "mov-2",
    type: "CADASTRO",
    createdAt: "2026-06-27T15:20:00.000Z",
    reason: "Cadastro inicial do bem",
    asset: { id: "asset-2", name: "Mesa Executiva", code: "PAT-CM-2026-MOB-000002" },
    toDepartment: { name: "Dep. Tecnologia da Informação" },
    user: { name: "Admin Patrimonial" }
  },
  {
    id: "mov-3",
    type: "MANUTENCAO",
    createdAt: "2026-06-26T11:05:00.000Z",
    reason: "Manutenção corretiva registrada",
    asset: { id: "asset-1", name: "Computador de Mesa", code: "PAT-CM-2026-INF-000001" },
    toDepartment: { name: "Dep. Tecnologia da Informação" },
    user: { name: "Técnico responsável" }
  }
];

const sampleMaintenanceQueue = [
  {
    id: "mnt-1",
    type: "CORRETIVA",
    urgency: "ALTA",
    status: "ABERTA",
    cost: 850,
    dueDate: "2026-07-02T00:00:00.000Z",
    technician: "Equipe técnica",
    description: "Fonte apresentando falha intermitente",
    createdAt: "2026-06-28T08:15:00.000Z",
    asset: { id: "asset-1", code: "PAT-CM-2026-INF-000001", name: "Computador de Mesa", department: sampleDepartment }
  },
  {
    id: "mnt-2",
    type: "PREVENTIVA",
    urgency: "MEDIA",
    status: "AGENDADA",
    cost: 320,
    dueDate: "2026-07-05T00:00:00.000Z",
    technician: "Cristiano Martins",
    description: "Limpeza e verificação de periféricos",
    createdAt: "2026-06-27T14:40:00.000Z",
    asset: { id: "asset-2", code: "PAT-CM-2026-MOB-000002", name: "Mesa Executiva", department: sampleDepartment }
  }
];

const operationalSnippets = [
  {
    title: "SectionHeader",
    code: String.raw`<SectionHeader
  eyebrow="PAT-CM-2026-INF-000001"
  title="Computador de Mesa"
  action={<Button variant="secondary">Editar</Button>}
/>`
  },
  {
    title: "Dialog",
    code: String.raw`<Dialog open={open} title="Confirmar alteração" onClose={close}>
  <p className="text-sm text-muted">Revise os dados antes de salvar.</p>
  <div className="mt-4 flex justify-end gap-2">
    <Button variant="secondary">Cancelar</Button>
    <Button>Confirmar</Button>
  </div>
</Dialog>`
  },
  {
    title: "AssetTable",
    code: String.raw`<AssetTable assets={assets} />`
  },
  {
    title: "Dashboard cards",
    code: String.raw`<RecentMovementsCard movements={movements} />
<MaintenanceQueueCard items={maintenanceQueue} />`
  }
];

const flowPatterns = [
  ["Tabs", "Usar abas horizontais para alternar Detalhes, Histórico e Arquivos sem trocar de rota."],
  ["Timeline", "Histórico com ícone, linha vertical, origem/destino e usuário responsável."],
  ["Wizard", "Cadastro por etapas com revisão final, evitando formulários longos demais."],
  ["Upload", "Cards por categoria, pendências obrigatórias visuais e ações de adicionar/download."],
  ["QR e etiquetas", "Preview claro, tamanho configurável e ações de download/impressão."],
  ["Modo operador", "Fila, item atual, status grande, chips compactos e salvar/próximo."]
];

const statePatterns = [
  { tone: "success" as const, title: "Sucesso", text: "Mensagem institucional após salvar, gerar backup ou atualizar foto principal." },
  { tone: "warning" as const, title: "Atenção", text: "Pendências, inventário ativo ou documentos obrigatórios ausentes." },
  { tone: "danger" as const, title: "Risco", text: "Exclusão lógica, baixa patrimonial, restauração de backup e ações destrutivas." },
  { tone: "neutral" as const, title: "Somente leitura", text: "Inventários concluídos/cancelados e registros históricos sem edição." }
];

const snippets = [
  {
    title: "Button",
    description: "Ação primária com ícone funcional.",
    code: String.raw`<Button>
  Gerar relatório
  <ArrowRight className="h-4 w-4" />
</Button>`
  },
  {
    title: "FilterPanel",
    description: "Padrão de filtros com contador e ação limpar.",
    code: String.raw`<FilterPanel title="Filtros" count="24 registros" onClear={clearFilters}>
  <Field label="Busca">
    <Input value={search} onChange={updateSearch} />
  </Field>
  <Field label="Status">
    <CustomSelect value={status} onChange={setStatus} options={statusOptions} />
  </Field>
</FilterPanel>`
  },
  {
    title: "StatCard",
    description: "Métrica operacional com tom visual.",
    code: String.raw`<StatCard
  label="Bens ativos"
  value="1.248"
  icon={Boxes}
  tone="success"
  helper="Atualizado agora"
/>`
  },
  {
    title: "TableShell",
    description: "Contêiner de tabela sem overflow horizontal.",
    code: String.raw`<TableShell>
  <div className="grid grid-cols-[1fr_140px_120px]">
    <span>Código</span>
    <span>Status</span>
    <span>Ações</span>
  </div>
</TableShell>`
  },
  {
    title: "Tipografia",
    description: "Escala textual oficial para páginas e módulos.",
    code: String.raw`<p className="font-mono text-[11px] uppercase text-muted">
  CÓDIGO PATRIMONIAL
</p>
<h1 className="text-2xl font-semibold text-graphite sm:text-3xl">
  Sistema de Inventários
</h1>
<code className="font-mono text-xs text-civic">
  PAT-CM-2026-INF-000001
</code>
<p className="text-sm leading-6 text-muted">
  Texto de apoio com leitura confortável e contraste secundário.
</p>`
  }
];

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex h-8 items-center gap-2 rounded-md border border-line bg-white/80 px-3 font-mono text-[11px] uppercase text-muted transition hover:border-civic hover:text-civic"
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Clipboard className="h-3.5 w-3.5" />}
      {copied ? "Copiado" : "Copiar"}
    </button>
  );
}

function CodeBlock({ code }: { code: string }) {
  return (
    <div className="overflow-hidden rounded-md border border-line bg-[#14201f]">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
        <span className="font-mono text-[11px] uppercase text-white/55">tsx</span>
        <CopyButton text={code} />
      </div>
      <pre className="max-h-80 overflow-auto p-4 text-xs leading-6 text-[#d8f3ec]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function Section({
  id,
  eyebrow,
  title,
  description,
  children
}: {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 py-10">
      <div className="mb-6 max-w-3xl">
        <p className="font-mono text-[11px] uppercase text-civic">{eyebrow}</p>
        <h2 className="mt-2 text-2xl font-semibold text-graphite sm:text-3xl">{title}</h2>
        <p className="mt-3 leading-7 text-muted">{description}</p>
      </div>
      {children}
    </section>
  );
}

function ComponentPreview({
  title,
  description,
  children,
  code
}: {
  title: string;
  description: string;
  children: ReactNode;
  code: string;
}) {
  return (
    <Panel className="overflow-hidden p-0">
      <div className="border-b border-line p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="font-semibold text-graphite">{title}</h3>
            <p className="mt-1 text-sm leading-6 text-muted">{description}</p>
          </div>
          <Badge tone="success">Componente</Badge>
        </div>
      </div>
      <div className="grid gap-0 lg:grid-cols-[0.95fr_1.05fr]">
        <div className="min-h-48 border-b border-line bg-paper/65 p-4 lg:border-b-0 lg:border-r">{children}</div>
        <CodeBlock code={code} />
      </div>
    </Panel>
  );
}

export function DesignSystemPage() {
  const [selectValue, setSelectValue] = useState("ativo");
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const meta = useMemo(() => ({ page, pageSize: 10, total: 42, pageCount: 5 }), [page]);

  return (
    <main className="min-h-screen bg-paper text-graphite">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-[#fdfdfd]/92 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4">
          <Link to="/" className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-civic text-white shadow-tight">
              <Boxes className="h-5 w-5" />
            </span>
            <span className="truncate text-lg font-semibold">Patrimônio360</span>
          </Link>
          <nav className="hidden items-center gap-6 font-mono text-xs uppercase text-muted lg:flex">
            {sections.map((section) => (
              <a key={section.id} href={`#${section.id}`} className="transition hover:text-graphite">
                {section.label}
              </a>
            ))}
          </nav>
          <div className="flex shrink-0 gap-2">
            <Link to="/">
              <Button variant="secondary" size="sm">Landing</Button>
            </Link>
            <Link to="/login">
              <Button size="sm">Acessar</Button>
            </Link>
          </div>
        </div>
      </header>

      <section className="relative isolate overflow-hidden border-b border-line/80">
        <div className="absolute inset-0 -z-10 technical-grid opacity-60" />
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-md border border-civic/20 bg-civic/10 px-3 py-2 font-mono text-xs uppercase text-civic">
              <Sparkles className="h-4 w-4" />
              Design System público
            </div>
            <h1 className="mt-6 max-w-4xl text-4xl font-semibold leading-tight text-graphite sm:text-6xl">
              Elementos visuais, componentes e padrões do Patrimônio360.
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-muted">
              Uma documentação viva para manter módulos, filtros, relatórios e fluxos patrimoniais com a mesma linguagem técnica,
              clara e institucional.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a href="#componentes">
                <Button>
                  Ver componentes
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </a>
              <a href="#codigo">
                <Button variant="secondary">
                  Exemplos de código
                </Button>
              </a>
            </div>
          </div>

          <Panel className="p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <StatCard label="Componentes" value="12+" icon={Layers3} tone="success" helper="UI base" />
              <StatCard label="Radius máximo" value="8px" icon={LayoutDashboard} helper="Consistência" />
              <StatCard label="Fundo" value="#fdfdfd" icon={Palette} tone="success" helper="Paper" />
              <StatCard label="Acessibilidade" value="Foco" icon={ShieldCheck} helper="Estados visíveis" />
            </div>
          </Panel>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-8 px-5 lg:grid-cols-[220px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-24 py-10">
            <Panel className="p-3">
              <p className="px-2 pb-2 font-mono text-[11px] uppercase text-muted">Índice</p>
              <nav className="grid gap-1">
                {sections.map((section) => (
                  <a key={section.id} href={`#${section.id}`} className="rounded-md px-2 py-2 font-mono text-xs uppercase text-muted transition hover:bg-white hover:text-civic">
                    {section.label}
                  </a>
                ))}
              </nav>
            </Panel>
          </div>
        </aside>

        <div>
          <Section
            id="visao"
            eyebrow="01 · Direção"
            title="Sistema visual para operação pública"
            description="O Design System prioriza leitura rápida, controles previsíveis e rastreabilidade. A estética é clara, técnica e institucional, evitando aparência genérica de SaaS."
          >
            <div className="grid gap-4 md:grid-cols-3">
              {[
                ["Clareza operacional", "Componentes densos, escaneáveis e adequados para uso repetido."],
                ["Glass institucional", "Superfícies claras, bordas finas e profundidade sem ruído visual."],
                ["PT-BR consistente", "Labels, estados e mensagens com linguagem pública e objetiva."]
              ].map(([title, text]) => (
                <Panel key={title} className="p-5">
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-3 text-sm leading-6 text-muted">{text}</p>
                </Panel>
              ))}
            </div>
          </Section>

          <Section
            id="tokens"
            eyebrow="02 · Tokens"
            title="Base visual"
            description="Tokens explícitos deixam módulos diferentes parecendo parte do mesmo produto, mesmo quando exibem dados e fluxos distintos."
          >
            <div className="grid gap-4 lg:grid-cols-[1fr_0.9fr]">
              <Panel className="p-5">
                <h3 className="font-semibold">Cores</h3>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {colors.map((color) => (
                    <div key={color.name} className="rounded-md border border-line bg-white/70 p-3">
                      <div className="h-12 rounded-md border border-line" style={{ backgroundColor: color.value }} />
                      <div className="mt-3 flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold">{color.name}</p>
                          <p className="text-sm text-muted">{color.use}</p>
                        </div>
                        <code className="font-mono text-xs text-civic">{color.value}</code>
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>
              <Panel className="p-5">
                <h3 className="font-semibold">Regras rápidas</h3>
                <dl className="mt-4 grid gap-3">
                  {[
                    ["Raio", "8px no máximo para cards, botões e painéis."],
                    ["Tipografia", "Inter para leitura; mono em labels, códigos e estados técnicos."],
                    ["Bordas", "Linhas finas em #dbe5e1 para separar sem pesar."],
                    ["Estados", "Foco visível, disabled opaco e feedback claro."],
                    ["Layout", "Sem cards dentro de cards quando uma seção full-width resolve melhor."]
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-md border border-line bg-white/65 p-3">
                      <dt className="font-mono text-[11px] uppercase text-muted">{label}</dt>
                      <dd className="mt-1 text-sm leading-6">{value}</dd>
                    </div>
                  ))}
                </dl>
              </Panel>
            </div>
          </Section>

          <Section
            id="tipografia"
            eyebrow="03 · Tipografia"
            title="Escala, famílias e usos"
            description="A tipografia combina leitura institucional com precisão técnica. Inter sustenta textos longos; a fonte mono destaca códigos, labels, métricas e estados."
          >
            <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
              <Panel className="p-5">
                <h3 className="font-semibold">Famílias oficiais</h3>
                <div className="mt-4 grid gap-3">
                  <div className="rounded-md border border-line bg-white/70 p-4">
                    <p className="font-mono text-[11px] uppercase text-muted">Inter · leitura</p>
                    <p className="mt-3 text-2xl font-semibold text-graphite">Patrimônio público com clareza operacional.</p>
                    <p className="mt-3 text-sm leading-6 text-muted">
                      Usada em títulos, parágrafos, descrições, tabelas e todos os textos que precisam de leitura contínua.
                    </p>
                  </div>
                  <div className="rounded-md border border-line bg-white/70 p-4">
                    <p className="font-mono text-[11px] uppercase text-muted">Mono · precisão técnica</p>
                    <p className="mt-3 min-w-0 truncate font-mono text-lg font-semibold text-civic" title="PAT-CM-2026-INF-000001">
                      PAT-CM-2026-INF-000001
                    </p>
                    <p className="mt-3 text-sm leading-6 text-muted">
                      Usada em labels, códigos, rotas, filtros técnicos, cabeçalhos compactos e estados operacionais.
                    </p>
                  </div>
                </div>
              </Panel>

              <Panel className="p-5">
                <h3 className="font-semibold">Boas práticas</h3>
                <div className="mt-4 grid gap-2">
                  {typographyPractices.map((practice) => (
                    <div key={practice} className="flex items-start gap-3 rounded-md border border-line bg-white/65 p-3">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-civic" />
                      <p className="text-sm leading-6 text-graphite">{practice}</p>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>

            <Panel className="mt-5 overflow-hidden p-0">
              <div className="border-b border-line p-4">
                <h3 className="font-semibold">Escala tipográfica</h3>
                <p className="mt-1 text-sm text-muted">Classes, peso e uso recomendado para manter a interface consistente.</p>
              </div>
              <div className="divide-y divide-line">
                {typographyScale.map((item) => (
                  <article key={item.name} className="grid gap-4 p-4 lg:grid-cols-[1fr_220px_1.2fr] lg:items-center">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] uppercase text-muted">{item.name}</p>
                      <p className={item.className} title={item.sample}>
                        {item.sample}
                      </p>
                    </div>
                    <dl className="grid gap-2 rounded-md border border-line bg-white/65 p-3 text-sm">
                      <div>
                        <dt className="font-mono text-[11px] uppercase text-muted">Peso</dt>
                        <dd className="font-mono text-xs text-graphite">{item.weight}</dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[11px] uppercase text-muted">Line-height</dt>
                        <dd className="font-mono text-xs text-graphite">{item.line}</dd>
                      </div>
                    </dl>
                    <div className="min-w-0 rounded-md border border-line bg-white/65 p-3">
                      <p className="text-sm leading-6 text-muted">{item.use}</p>
                      <code className="mt-2 block min-w-0 truncate font-mono text-[11px] text-civic" title={item.className}>
                        {item.className}
                      </code>
                    </div>
                  </article>
                ))}
              </div>
            </Panel>

            <div className="mt-5 grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
              <Panel className="p-5">
                <h3 className="font-semibold">Exemplos aplicados</h3>
                <div className="mt-4 space-y-4">
                  <div>
                    <p className="font-mono text-[11px] uppercase text-civic">CONFERÊNCIA FÍSICA EXPANDIDA</p>
                    <h1 className="mt-1 text-2xl font-semibold text-graphite sm:text-3xl">Sistema de Inventários</h1>
                    <p className="mt-2 text-sm leading-6 text-muted">Texto de apoio curto para orientar o operador sem competir com os dados.</p>
                  </div>
                  <div className="rounded-md border border-line bg-white/70 p-3">
                    <p className="font-mono text-[11px] uppercase text-muted">Código patrimonial</p>
                    <p className="min-w-0 truncate font-mono text-sm font-semibold text-civic" title="PAT-CM-2026-INF-000001">
                      PAT-CM-2026-INF-000001
                    </p>
                  </div>
                  <div className="grid grid-cols-[1fr_120px] rounded-md border border-line bg-[#f4f7f6] px-3 py-2 font-mono text-[11px] uppercase text-muted">
                    <span>Nome do bem</span>
                    <span>Status</span>
                  </div>
                </div>
              </Panel>
              <Panel className="overflow-hidden p-0">
                <div className="border-b border-line p-4">
                  <h3 className="font-semibold">Snippet seguro</h3>
                  <p className="mt-1 text-sm text-muted">Padrão para título, label, código e ajuda contextual.</p>
                </div>
                <CodeBlock code={snippets[4].code} />
              </Panel>
            </div>
          </Section>

          <Section
            id="graficos"
            eyebrow="04 · Gráficos"
            title="Gráficos e visualização de dados"
            description="Os gráficos do Patrimônio360 priorizam leitura operacional: número principal evidente, legenda curta, tooltip útil e dimensões estáveis em telas menores."
          >
            <div className="grid gap-5 xl:grid-cols-2">
              <div className="min-w-0">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-graphite">Doughnut · bens por departamento</h3>
                    <p className="mt-1 text-sm leading-6 text-muted">Chart.js + react-chartjs-2, usado para distribuição patrimonial.</p>
                  </div>
                  <Badge tone="success">Chart.js</Badge>
                </div>
                <DepartmentDistributionCard departments={chartDepartments} />
              </div>

              <div className="min-w-0">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-graphite">Semi-radial · processo de inventário</h3>
                    <p className="mt-1 text-sm leading-6 text-muted">Recharts, com seleção por departamento e barras auxiliares.</p>
                  </div>
                  <Badge tone="success">Recharts</Badge>
                </div>
                <InventoryProgressCard inventory={chartInventory} />
              </div>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {chartPatterns.map(([title, text]) => (
                <Panel key={title} className="p-4">
                  <p className="font-mono text-[11px] uppercase text-civic">{title}</p>
                  <p className="mt-2 text-sm leading-6 text-muted">{text}</p>
                </Panel>
              ))}
            </div>

            <div className="mt-5 grid gap-4 xl:grid-cols-2">
              {chartSnippets.map((snippet) => (
                <Panel key={snippet.title} className="overflow-hidden p-0">
                  <div className="border-b border-line p-4">
                    <h3 className="font-semibold">{snippet.title}</h3>
                    <p className="mt-1 text-sm text-muted">Snippet seguro para documentação e uso em módulos.</p>
                  </div>
                  <CodeBlock code={snippet.code} />
                </Panel>
              ))}
            </div>
          </Section>

          <Section
            id="componentes"
            eyebrow="05 · Componentes"
            title="Componentes globais"
            description="Abaixo estão previews e exemplos seguros dos componentes mais usados nas páginas operacionais."
          >
            <div className="grid gap-5">
              <ComponentPreview title="Button + Badge" description="Ações, estados e metadados em linguagem técnica." code={snippets[0].code}>
                <div className="flex flex-wrap items-center gap-3">
                  <Button>Primário <ArrowRight className="h-4 w-4" /></Button>
                  <Button variant="secondary">Secundário</Button>
                  <Button variant="ghost">Ghost</Button>
                  <Button variant="danger">Excluir</Button>
                  <Badge tone="success">Ativo</Badge>
                  <Badge tone="warning">Pendente</Badge>
                  <Badge tone="danger">Crítico</Badge>
                </div>
              </ComponentPreview>

              <ComponentPreview title="Field, Input e CustomSelect" description="Campos sem aparência nativa, com menu em portal e foco visível." code={snippets[1].code}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Código patrimonial">
                    <Input placeholder="PAT-CM-2026-INF-000001" />
                  </Field>
                  <Field label="Status">
                    <CustomSelect
                      value={selectValue}
                      onChange={setSelectValue}
                      options={[
                        { label: "Ativo", value: "ativo" },
                        { label: "Em manutenção", value: "manutencao" },
                        { label: "Baixado", value: "baixado" }
                      ]}
                    />
                  </Field>
                  <Field label="Observação" className="sm:col-span-2">
                    <Textarea placeholder="Descrição operacional..." />
                  </Field>
                </div>
              </ComponentPreview>

              <ComponentPreview title="StatCard, EmptyState e Skeleton" description="Estados de carregamento, resumo e ausência de dados." code={snippets[2].code}>
                <div className="grid gap-4 md:grid-cols-3">
                  <StatCard label="Bens ativos" value="1.248" icon={Boxes} tone="success" helper="Atualizado agora" />
                  <Panel className="p-4">
                    <Skeleton lines={4} />
                  </Panel>
                  <Panel>
                    <EmptyState icon={FileText} title="Sem documentos" description="Adicione arquivos para completar o cadastro." />
                  </Panel>
                </div>
              </ComponentPreview>

              <ComponentPreview title="TableShell e Pagination" description="Tabelas protegidas contra overflow e navegação consistente." code={snippets[3].code}>
                <TableShell>
                  <div className="min-w-[540px]">
                    <div className="grid grid-cols-[1fr_130px_120px] border-b border-line bg-[#f4f7f6] px-4 py-3 font-mono text-[11px] uppercase text-muted">
                      <span>Código</span>
                      <span>Status</span>
                      <span>Ações</span>
                    </div>
                    {["PAT-CM-2026-INF-000001", "PAT-CM-2026-MOB-000002"].map((code) => (
                      <div key={code} className="grid grid-cols-[1fr_130px_120px] border-b border-line px-4 py-3 text-sm last:border-b-0">
                        <span className="font-mono">{code}</span>
                        <Badge tone="success">Ativo</Badge>
                        <Button variant="secondary" size="sm">Abrir</Button>
                      </div>
                    ))}
                  </div>
                </TableShell>
                <div className="mt-4">
                  <Pagination meta={meta} onPageChange={setPage} />
                </div>
              </ComponentPreview>
            </div>
          </Section>

          <Section
            id="operacionais"
            eyebrow="06 · Operacionais"
            title="Componentes operacionais ricos"
            description="Componentes que carregam fluxos reais do Patrimônio360: cabeçalho de página, modal, tabela de bens e cards vivos do dashboard."
          >
            <div className="grid gap-5">
              <ComponentPreview title="SectionHeader" description="Cabeçalho padrão de páginas internas com eyebrow, título e ações." code={operationalSnippets[0].code}>
                <SectionHeader
                  eyebrow="PAT-CM-2026-INF-000001"
                  title="Computador de Mesa"
                  action={
                    <div className="flex flex-wrap gap-2">
                      <Button variant="secondary" size="sm">
                        <Eye className="h-4 w-4" />
                        Detalhes
                      </Button>
                      <Button size="sm">
                        <ArrowRightLeft className="h-4 w-4" />
                        Transferir
                      </Button>
                    </div>
                  }
                />
              </ComponentPreview>

              <ComponentPreview title="Dialog" description="Modal global para edição, confirmação e fluxos críticos." code={operationalSnippets[1].code}>
                <div className="rounded-md border border-line bg-white/70 p-4">
                  <p className="text-sm leading-6 text-muted">Use modais para decisões com impacto real, como baixa patrimonial, restauração ou conclusão de fluxo.</p>
                  <Button className="mt-4" onClick={() => setDialogOpen(true)}>
                    Abrir exemplo
                  </Button>
                </div>
              </ComponentPreview>

              <ComponentPreview title="AssetTable" description="Tabela real de bens com badges, anexos, valores e ações." code={operationalSnippets[2].code}>
                <AssetTable assets={sampleAssets} />
              </ComponentPreview>

              <ComponentPreview title="Cards de fila do dashboard" description="Movimentações e manutenções com paginação, setas e autoplay." code={operationalSnippets[3].code}>
                <div className="grid gap-4 xl:grid-cols-2">
                  <RecentMovementsCard movements={sampleMovements} />
                  <MaintenanceQueueCard items={sampleMaintenanceQueue} />
                </div>
              </ComponentPreview>
            </div>
          </Section>

          <Section
            id="fluxos"
            eyebrow="07 · Fluxos"
            title="Padrões de fluxo"
            description="Padrões compostos que aparecem dentro de páginas específicas e devem ser mantidos consistentes entre módulos."
          >
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel className="p-5">
                <h3 className="font-semibold">Tabs de detalhe</h3>
                <div className="mt-4 grid gap-2 rounded-md border border-line bg-[#f4f7f6] p-1 sm:grid-cols-3">
                  {[
                    ["Detalhes", Boxes],
                    ["Histórico", History],
                    ["Arquivos", FileText]
                  ].map(([label, Icon], index) => {
                    const TabIcon = Icon as LucideIcon;
                    return (
                      <button
                        key={String(label)}
                        type="button"
                        className={index === 0 ? "flex h-11 items-center justify-center gap-2 rounded-md border border-line bg-white font-mono text-xs font-semibold uppercase text-civic shadow-tight" : "flex h-11 items-center justify-center gap-2 rounded-md font-mono text-xs font-semibold uppercase text-muted"}
                      >
                        <TabIcon className="h-4 w-4" />
                        {String(label)}
                      </button>
                    );
                  })}
                </div>
              </Panel>

              <Panel className="p-5">
                <h3 className="font-semibold">Timeline de movimentação</h3>
                <ol className="mt-4 space-y-3">
                  {["Transferência aprovada", "Cadastro inicial", "Manutenção registrada"].map((item, index) => (
                    <li key={item} className="grid grid-cols-[32px_1fr] gap-3">
                      <span className="relative flex justify-center">
                        <span className="z-10 flex h-8 w-8 items-center justify-center rounded-full border border-civic/25 bg-civic/10 text-civic">
                          <History className="h-4 w-4" />
                        </span>
                        {index < 2 ? <span className="absolute top-8 h-[calc(100%+12px)] w-px bg-line" /> : null}
                      </span>
                      <span className="rounded-md border border-line bg-white/70 p-3">
                        <strong className="block text-sm text-graphite">{item}</strong>
                        <span className="mt-1 block font-mono text-[11px] uppercase text-muted">Origem → destino · usuário responsável</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </Panel>

              <Panel className="p-5">
                <h3 className="font-semibold">Wizard e revisão</h3>
                <div className="mt-4 grid gap-2">
                  {["Identificação", "Localização", "Valores", "Fotos&Docs", "Revisão"].map((step, index) => (
                    <div key={step} className="flex items-center gap-3 rounded-md border border-line bg-white/70 p-3">
                      <span className={index <= 2 ? "flex h-7 w-7 items-center justify-center rounded-md bg-civic font-mono text-xs text-white" : "flex h-7 w-7 items-center justify-center rounded-md border border-line bg-white font-mono text-xs text-muted"}>
                        {index + 1}
                      </span>
                      <span className="font-mono text-xs uppercase text-graphite">{step}</span>
                    </div>
                  ))}
                </div>
              </Panel>

              <Panel className="p-5">
                <h3 className="font-semibold">Upload e documentos</h3>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {["Nota Fiscal", "Termo de Responsabilidade", "Manual do Produto", "Laudo Técnico"].map((document, index) => (
                    <div key={document} className="rounded-md border border-dashed border-line bg-white/70 p-3">
                      <div className="flex items-start gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-md border border-civic/20 bg-civic/10 text-civic">
                          <FileUp className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-graphite">{document}{index < 2 ? " *" : ""}</p>
                          <p className="mt-1 font-mono text-[11px] uppercase text-muted">PDF, JPG, PNG · até 10MB</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>

              <Panel className="p-5">
                <h3 className="font-semibold">QR e etiquetas</h3>
                <div className="mt-4 flex flex-col gap-4 rounded-md border border-line bg-white/70 p-4 sm:flex-row sm:items-center">
                  <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-md border border-line bg-paper text-civic">
                    <QrCode className="h-12 w-12" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold">Etiqueta patrimonial</p>
                    <p className="mt-1 min-w-0 truncate font-mono text-xs text-civic">PAT-CM-2026-INF-000001</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm">Baixar</Button>
                      <Button size="sm" variant="secondary">Imprimir</Button>
                    </div>
                  </div>
                </div>
              </Panel>

              <Panel className="p-5">
                <h3 className="font-semibold">Modo operador</h3>
                <div className="mt-4 rounded-md border border-dashed border-civic/45 bg-white/70 p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-civic/20 bg-civic/10 text-civic">
                      <ListChecks className="h-6 w-6" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] uppercase text-civic">Bem em conferência</p>
                      <h4 className="truncate text-xl font-semibold">Computador de Mesa</h4>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {["Localizado", "Em uso", "Funcionando", "Etiqueta legível"].map((item) => (
                          <Badge key={item} tone="success">{item}</Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </Panel>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {flowPatterns.map(([title, text]) => (
                <Panel key={title} className="p-4">
                  <p className="font-mono text-[11px] uppercase text-civic">{title}</p>
                  <p className="mt-2 text-sm leading-6 text-muted">{text}</p>
                </Panel>
              ))}
            </div>
          </Section>

          <Section
            id="estados"
            eyebrow="08 · Estados"
            title="Estados e feedback operacional"
            description="Feedbacks visuais deixam claro o que foi salvo, bloqueado, concluído ou exige decisão cuidadosa."
          >
            <div className="grid gap-4 md:grid-cols-2">
              {statePatterns.map((state) => (
                <Panel key={state.title} className="p-5">
                  <div className="flex items-start gap-3">
                    <Badge tone={state.tone}>{state.title}</Badge>
                    <p className="text-sm leading-6 text-muted">{state.text}</p>
                  </div>
                </Panel>
              ))}
            </div>

            <div className="mt-5 grid gap-4 lg:grid-cols-3">
              <Panel className="p-5">
                <h3 className="font-semibold">Alerta institucional</h3>
                <div className="mt-4 rounded-md border border-civic/20 bg-civic/10 p-3 text-sm text-civic">
                  Foto principal atualizada.
                </div>
                <div className="mt-3 rounded-md border border-amber/25 bg-amber/10 p-3 text-sm text-amber">
                  Existem documentos obrigatórios pendentes.
                </div>
              </Panel>

              <Panel className="p-5">
                <h3 className="font-semibold">Confirmação destrutiva</h3>
                <p className="mt-3 text-sm leading-6 text-muted">Use para restauração, baixa, exclusão lógica e cancelamento de fluxos críticos.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="danger" size="sm">Confirmar baixa</Button>
                  <Button variant="secondary" size="sm">Cancelar</Button>
                </div>
              </Panel>

              <Panel className="p-5">
                <h3 className="font-semibold">Somente leitura</h3>
                <div className="mt-4 rounded-md border border-line bg-white/70 p-3">
                  <p className="font-mono text-[11px] uppercase text-muted">Inventário concluído</p>
                  <p className="mt-1 text-sm leading-6 text-muted">Campos permanecem consultáveis, mas ações de edição ficam desabilitadas.</p>
                  <Button className="mt-3" variant="secondary" size="sm" disabled>Salvar conferência</Button>
                </div>
              </Panel>
            </div>
          </Section>

          <Section
            id="padroes"
            eyebrow="09 · Padrões"
            title="Padrões de módulo"
            description="Filtros, tabelas, upload, wizards e timelines seguem padrões compartilhados para diminuir custo cognitivo."
          >
            <FilterPanel title="Filtros patrimoniais" description="Exemplo de card padrão usado em módulos operacionais." count="42 registros" onClear={() => undefined}>
              <Field label="Busca">
                <Input placeholder="Buscar bem, código, departamento..." />
              </Field>
              <Field label="Categoria">
                <CustomSelect value="informatica" onChange={() => undefined} options={[{ label: "INF - Informática", value: "informatica" }]} />
              </Field>
              <Field label="Período">
                <Input type="date" />
              </Field>
              <Field label="Situação">
                <CustomSelect value="todos" onChange={() => undefined} options={[{ label: "Todos", value: "todos" }]} />
              </Field>
            </FilterPanel>
            <div className="grid gap-4 md:grid-cols-3">
              {modulePatterns.map(({ icon: ItemIcon, title, text }) => {
                return (
                  <Panel key={title} className="p-5">
                    <ItemIcon className="h-6 w-6 text-civic" />
                    <h3 className="mt-4 font-semibold">{title}</h3>
                    <p className="mt-2 text-sm leading-6 text-muted">{text}</p>
                  </Panel>
                );
              })}
            </div>
          </Section>

          <Section
            id="tecnologias"
            eyebrow="10 · Stack"
            title="Tecnologias e responsabilidades"
            description="A página expõe apenas contexto técnico seguro. Segredos, tokens, hashes e lógica sensível não entram nesta documentação pública."
          >
            <div className="grid gap-3 md:grid-cols-2">
              {technologies.map(([name, text]) => (
                <Panel key={name} className="p-5">
                  <div className="flex items-start gap-3">
                    <TerminalSquare className="mt-1 h-5 w-5 shrink-0 text-civic" />
                    <div>
                      <h3 className="font-semibold">{name}</h3>
                      <p className="mt-2 text-sm leading-6 text-muted">{text}</p>
                    </div>
                  </div>
                </Panel>
              ))}
            </div>
          </Section>

          <Section
            id="codigo"
            eyebrow="11 · Snippets"
            title="Exemplos de uso"
            description="Snippets curados para orientar implementação sem expor arquivos inteiros ou detalhes sensíveis."
          >
            <div className="grid gap-5">
              {snippets.map((snippet) => (
                <Panel key={snippet.title} className="overflow-hidden p-0">
                  <div className="border-b border-line p-4">
                    <h3 className="font-semibold">{snippet.title}</h3>
                    <p className="mt-1 text-sm text-muted">{snippet.description}</p>
                  </div>
                  <CodeBlock code={snippet.code} />
                </Panel>
              ))}
            </div>
          </Section>
        </div>
      </div>

      <Dialog open={dialogOpen} title="Confirmar alteração" onClose={() => setDialogOpen(false)}>
        <p className="text-sm leading-6 text-muted">
          Este exemplo usa o mesmo modal global da aplicação para decisões importantes, mantendo fundo claro, foco visual e ação explícita.
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => setDialogOpen(false)}>
            Cancelar
          </Button>
          <Button onClick={() => setDialogOpen(false)}>
            Confirmar
          </Button>
        </div>
      </Dialog>

      <footer className="border-t border-line/80 py-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 font-mono text-xs uppercase text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>Patrimônio360 · Design System</span>
          <Link to="/login" className="inline-flex items-center gap-2 text-civic">
            Acessar sistema
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </footer>
    </main>
  );
}
