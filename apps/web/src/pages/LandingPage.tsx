import { ArrowRight, Boxes, FileCheck2, QrCode, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Panel } from "../components/ui/Panel";

const features = [
  { icon: Boxes, title: "Bens em ciclo completo", text: "Cadastro, fotos, documentos, historico e filtros avancados em um fluxo unico." },
  { icon: QrCode, title: "Etiquetas QR", text: "Geracao, download e impressao para conferencia rapida em campo." },
  { icon: ShieldCheck, title: "Inventario fisico", text: "Conferencia mobile-friendly com oito situacoes por item e progresso em tempo real." },
  { icon: FileCheck2, title: "Relatorios reais", text: "Exportacoes em PDF, Excel e CSV com historico de emissao e auditoria." }
];

export function LandingPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-paper text-graphite">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5">
        <Link to="/" className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-md bg-civic text-white">
            <Boxes className="h-5 w-5" />
          </span>
          <span className="text-lg font-semibold">Patrimônio360</span>
        </Link>
        <nav className="hidden items-center gap-7 font-mono text-xs uppercase text-muted md:flex">
          <a href="#recursos">Recursos</a>
          <a href="#beneficios">Beneficios</a>
          <a href="#conformidade">Conformidade</a>
          <a href="#contato">Contato</a>
        </nav>
        <Link to="/login">
          <Button size="sm">
            Acessar
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </header>

      <section className="relative mx-auto grid min-h-[calc(100vh-80px)] max-w-7xl items-center gap-8 px-5 pb-16 pt-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="relative z-10 max-w-2xl">
          <h1 className="text-4xl font-semibold leading-tight text-graphite sm:text-6xl">
            Gestão inteligente de bens públicos.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-muted">
            Controle patrimonial, transferências, manutenções, inventários físicos e relatórios em uma experiência
            institucional clara, auditável e pronta para a rotina da administração pública.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/login">
              <Button>
                Acessar demonstracao
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <a href="#recursos">
              <Button variant="secondary">Ver recursos</Button>
            </a>
          </div>
          <div className="mt-10 grid max-w-lg grid-cols-3 gap-3">
            {["RBAC", "QR", "Auditoria"].map((item) => (
              <div key={item} className="rounded-md border border-line bg-white/70 p-3 font-mono text-xs uppercase text-muted shadow-tight">
                <Sparkles className="mb-3 h-4 w-4 text-civic" />
                {item}
              </div>
            ))}
          </div>
        </div>
        <div className="relative min-h-[440px]">
          <div className="absolute inset-0 technical-grid rounded-md opacity-60" />
          <img
            src="/hero-patrimonio360.png"
            alt="Prateleiras e caixas organizadas para controle patrimonial"
            className="absolute inset-0 h-full w-full rounded-md object-cover object-center"
          />
          <div className="absolute bottom-5 left-5 right-5 grid gap-3 sm:grid-cols-3">
            {["Inventario 72%", "Manutencao alta", "5 departamentos"].map((label) => (
              <div key={label} className="rounded-md border border-white/80 bg-white/70 p-3 font-mono text-xs text-graphite shadow-glass backdrop-blur">
                {label}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="recursos" className="mx-auto max-w-7xl px-5 py-16">
        <div className="mb-8 flex items-end justify-between gap-6">
          <h2 className="max-w-xl text-3xl font-semibold">Módulos conectados para a operação diária.</h2>
          <p className="hidden max-w-md text-sm leading-6 text-muted md:block">
            O primeiro acesso já abre o painel operacional, sem landing disfarçada de produto futuro.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <Panel key={feature.title} className="p-5">
                <Icon className="h-6 w-6 text-civic" />
                <h3 className="mt-5 text-lg font-semibold">{feature.title}</h3>
                <p className="mt-3 text-sm leading-6 text-muted">{feature.text}</p>
              </Panel>
            );
          })}
        </div>
      </section>

      <section id="beneficios" className="border-y border-line/80 bg-white/52 py-16">
        <div className="mx-auto grid max-w-7xl gap-6 px-5 lg:grid-cols-3">
          {["Reduz perdas e divergencias", "Acelera prestacao de contas", "Padroniza rotinas por perfil"].map((item) => (
            <div key={item} className="font-mono text-sm uppercase text-graphite">
              <span className="mb-4 block h-px w-16 bg-civic" />
              {item}
            </div>
          ))}
        </div>
      </section>

      <section id="conformidade" className="mx-auto grid max-w-7xl gap-6 px-5 py-16 lg:grid-cols-[1fr_1.2fr]">
        <h2 className="text-3xl font-semibold">Conformidade legal com rastreabilidade de ponta a ponta.</h2>
        <p className="text-base leading-8 text-muted">
          Cada transferencia, manutencao, conferencia de inventario e relatorio gerado alimenta um log de auditoria.
          O resultado e uma trilha clara para controle interno, transparência e tomada de decisao.
        </p>
      </section>

      <footer id="contato" className="mx-auto flex max-w-7xl flex-col gap-4 border-t border-line px-5 py-8 font-mono text-xs uppercase text-muted sm:flex-row sm:items-center sm:justify-between">
        <span>Patrimônio360</span>
        <span>Gestão pública com precisão operacional</span>
      </footer>
    </main>
  );
}
