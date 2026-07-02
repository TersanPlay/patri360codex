import {
  ArrowRight,
  Boxes,
  Building2,
  DatabaseBackup,
  FileCheck2,
  History,
  QrCode,
  Settings,
  ShieldCheck,
  Shuffle,
  Stethoscope,
  Tags
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Panel } from "../components/ui/Panel";

const heroSignals = [
  { icon: ShieldCheck, label: "RBAC" },
  { icon: QrCode, label: "QR patrimonial" },
  { icon: FileCheck2, label: "Auditoria completa" }
];

const moduleCards = [
  {
    icon: Boxes,
    title: "Bens patrimoniais",
    scope: "Ciclo completo",
    size: "hero",
    text: "Cadastro completo, fotos, documentos, hist\u00f3rico, baixa, edi\u00e7\u00e3o e filtros operacionais.",
    href: "/app/bens"
  },
  {
    icon: Building2,
    title: "Departamentos",
    scope: "Estrutura",
    text: "Organiza\u00e7\u00e3o por setores, salas e gabinetes com vis\u00e3o direta dos bens vinculados.",
    href: "/app/departamentos"
  },
  {
    icon: Tags,
    title: "Categorias",
    scope: "Nomenclatura",
    text: "C\u00f3digo patrimonial autom\u00e1tico com sigla oficial e sequ\u00eancia global do \u00f3rg\u00e3o.",
    href: "/app/categorias"
  },
  {
    icon: QrCode,
    title: "QR patrimonial",
    scope: "Campo",
    text: "Gera\u00e7\u00e3o individual ou em lote, impress\u00e3o de etiquetas e confer\u00eancia por c\u00f3digo.",
    href: "/app/qrcodes"
  },
  {
    icon: Shuffle,
    title: "Transfer\u00eancias",
    scope: "Movimenta\u00e7\u00e3o",
    size: "tall",
    text: "Solicita\u00e7\u00e3o, aprova\u00e7\u00e3o, origem, destino, hist\u00f3rico e recibo de movimenta\u00e7\u00e3o.",
    href: "/app/transferencias"
  },
  {
    icon: Stethoscope,
    title: "Manuten\u00e7\u00f5es",
    scope: "Fila t\u00e9cnica",
    text: "Fila por prazo, urg\u00eancia, custo, t\u00e9cnico respons\u00e1vel e conclus\u00e3o com resolu\u00e7\u00e3o.",
    href: "/app/manutencoes"
  },
  {
    icon: ShieldCheck,
    title: "Invent\u00e1rios",
    scope: "Modo operador",
    size: "wide",
    text: "Confer\u00eancia f\u00edsica em modo operador, fila de bens, status e condi\u00e7\u00f5es detalhadas.",
    href: "/app/inventarios2"
  },
  {
    icon: FileCheck2,
    title: "Relat\u00f3rios",
    scope: "Exporta\u00e7\u00e3o",
    size: "wide",
    text: "PDF, CSV e Excel com filtros por categoria, departamento, status e auditoria.",
    href: "/app/relatorios"
  },
  {
    icon: History,
    title: "Auditoria",
    scope: "Rastreio",
    text: "Eventos sens\u00edveis, filtros server-side, detalhe de registro e exporta\u00e7\u00e3o.",
    href: "/app/auditoria"
  },
  {
    icon: DatabaseBackup,
    title: "Backups",
    scope: "Recupera\u00e7\u00e3o",
    size: "wide",
    text: "Hist\u00f3rico, reten\u00e7\u00e3o, download e restaura\u00e7\u00e3o protegida para administradores.",
    href: "/app/backups"
  },
  {
    icon: Settings,
    title: "Configura\u00e7\u00f5es",
    scope: "Governan\u00e7a",
    text: "Par\u00e2metros aplicados ao sistema, seguran\u00e7a, apar\u00eancia, backup e notifica\u00e7\u00f5es.",
    href: "/app/configuracoes"
  }
];

export function LandingPage() {
  return (
    <main className="overflow-hidden bg-paper text-graphite">
      <section className="relative isolate min-h-[calc(100svh-36px)] overflow-hidden bg-paper">
        <img
          src="/hero-patrimonio360.png"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center opacity-70"
        />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(253,253,253,0.92)_0%,rgba(253,253,253,0.8)_35%,rgba(253,253,253,0.42)_63%,rgba(253,253,253,0.12)_100%)]" />
        <div className="absolute inset-0 -z-10 technical-grid opacity-45" />

        <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 text-graphite">
          <Link to="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-md bg-civic text-white shadow-tight">
              <Boxes className="h-5 w-5" />
            </span>
            <span className="text-lg font-semibold">Patrim&ocirc;nio360</span>
          </Link>
          <nav className="hidden items-center gap-7 font-mono text-xs uppercase text-muted md:flex">
            <a className="transition hover:text-graphite" href="#conformidade">
              Conformidade
            </a>
            <a className="transition hover:text-graphite" href="#modulos">
              M&oacute;dulos
            </a>
          </nav>
          <Link to="/login">
            <Button size="sm">
              Acessar
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </header>

        <div className="mx-auto flex max-w-7xl px-5 pb-16 pt-[12vh] sm:pt-[16vh]">
          <div className="max-w-2xl text-left">
            <div className="mb-7 inline-flex items-center gap-2 rounded-md border border-line bg-white/76 px-3 py-2 font-mono text-xs uppercase text-muted shadow-tight backdrop-blur-xl">
              <Boxes className="h-4 w-4 text-civic" />
              Controle p&uacute;blico
            </div>
            <h1 className="max-w-3xl text-4xl font-semibold leading-[1.04] text-graphite sm:text-6xl lg:text-7xl">
              Gest&atilde;o inteligente de bens p&uacute;blicos.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-muted sm:text-xl">
              Controle patrimonial, transfer&ecirc;ncias, manuten&ccedil;&otilde;es, invent&aacute;rios f&iacute;sicos e relat&oacute;rios em uma experi&ecirc;ncia
              institucional clara, audit&aacute;vel e pronta para a rotina da administra&ccedil;&atilde;o p&uacute;blica.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link to="/login">
                <Button>
                  Acessar demonstra&ccedil;&atilde;o
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/design-system">
                <Button variant="secondary">Ver recursos</Button>
              </Link>
            </div>
            <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-3 font-mono text-xs uppercase text-muted">
              {heroSignals.map((item) => {
                const Icon = item.icon;
                return (
                  <span key={item.label} className="inline-flex items-center gap-2">
                    <Icon className="h-4 w-4 text-civic" />
                    {item.label}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section id="conformidade" className="mx-auto grid max-w-7xl gap-6 px-5 py-16 lg:grid-cols-[1fr_1.2fr]">
        <h2 className="text-3xl font-semibold">Conformidade legal com rastreabilidade de ponta a ponta.</h2>
        <p className="text-base leading-8 text-muted">
          Cada transfer&ecirc;ncia, manuten&ccedil;&atilde;o, confer&ecirc;ncia de invent&aacute;rio e relat&oacute;rio gerado alimenta um log de auditoria.
          O resultado &eacute; uma trilha clara para controle interno, transpar&ecirc;ncia e tomada de decis&atilde;o.
        </p>
      </section>

      <section id="modulos" className="border-t border-line/80 bg-white/52 py-16">
        <div className="mx-auto max-w-7xl px-5">
          <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-md border border-civic/20 bg-civic/10 px-3 py-2 font-mono text-xs uppercase text-civic">
                <ShieldCheck className="h-4 w-4" />
                M&oacute;dulos operacionais
              </div>
              <h2 className="mt-6 max-w-2xl text-3xl font-semibold">Funcionalidades prontas para a rotina patrimonial.</h2>
            </div>
            <p className="max-w-xl text-sm leading-6 text-muted">
              Cada m&oacute;dulo funciona como uma pe&ccedil;a do fluxo p&uacute;blico: cadastro, movimenta&ccedil;&atilde;o, confer&ecirc;ncia, evid&ecirc;ncia,
              relat&oacute;rio e rastreabilidade.
            </p>
          </div>

          <div className="module-card-grid grid auto-rows-[minmax(190px,auto)] gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {moduleCards.map((module) => {
              const Icon = module.icon;
              const isHero = module.size === "hero";
              const isWide = module.size === "wide";
              const isTall = module.size === "tall";
              const linkClassName = [
                "module-card-link group min-w-0",
                isHero ? "sm:col-span-2 lg:col-span-2 2xl:col-span-2" : "",
                isWide ? "sm:col-span-2 lg:col-span-2 2xl:col-span-2" : "",
                isTall ? "lg:row-span-2" : ""
              ]
                .filter(Boolean)
                .join(" ");
              const panelClassName = [
                "relative flex h-full min-h-[190px] overflow-hidden p-5 transition duration-200 group-hover:-translate-y-0.5 group-hover:border-civic/35 group-hover:shadow-glass",
                isHero ? "border-civic/25 bg-[linear-gradient(135deg,rgba(8,128,139,0.1),rgba(255,255,255,0.76))]" : "",
                isWide ? "min-h-[220px]" : "",
                isTall ? "min-h-[300px]" : ""
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <Link key={module.title} to={module.href} className={linkClassName}>
                  <Panel className={panelClassName}>
                    <div className="flex min-h-full w-full flex-col">
                      <div className="flex items-start justify-between gap-4">
                        <span
                          className={[
                            "flex shrink-0 items-center justify-center rounded-md border border-civic/20 bg-civic/10 text-civic",
                            isHero ? "h-14 w-14" : "h-11 w-11"
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        >
                          <Icon className={isHero ? "h-7 w-7" : "h-5 w-5"} />
                        </span>
                        <span className="rounded border border-line bg-white/70 px-2 py-1 font-mono text-[10px] uppercase text-muted transition group-hover:border-civic/30 group-hover:text-civic">
                          {module.scope}
                        </span>
                      </div>
                      <div className={isHero || isWide ? "mt-auto grid gap-4 pt-7 sm:grid-cols-[1fr_auto] sm:items-end" : "mt-auto pt-7"}>
                        <div className="min-w-0">
                          <h3 className={isHero ? "text-2xl font-semibold text-graphite" : "text-lg font-semibold text-graphite"}>{module.title}</h3>
                          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">{module.text}</p>
                        </div>
                        <span className="mt-5 inline-flex items-center gap-2 whitespace-nowrap font-mono text-[11px] uppercase text-civic sm:mt-0">
                          Acessar m&oacute;dulo
                          <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                        </span>
                      </div>
                    </div>
                  </Panel>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-8 font-mono text-xs uppercase text-muted sm:flex-row sm:items-center sm:justify-between">
        <span>Patrim&ocirc;nio360</span>
        <span>Gest&atilde;o p&uacute;blica com precis&atilde;o operacional</span>
      </footer>
    </main>
  );
}
