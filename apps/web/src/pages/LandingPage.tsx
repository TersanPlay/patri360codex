import { FormEvent, useState } from "react";
import { ArrowRight, Boxes, FileCheck2, Mail, QrCode, Send, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Field, Input, Textarea } from "../components/ui/Field";
import { Panel } from "../components/ui/Panel";
import { api } from "../lib/api";

const features = [
  { icon: Boxes, title: "Bens em ciclo completo", text: "Cadastro, fotos, documentos, histórico e filtros avançados em um fluxo único." },
  { icon: QrCode, title: "Etiquetas QR", text: "Geração, download e impressão para conferência rápida em campo." },
  { icon: ShieldCheck, title: "Inventário físico", text: "Conferência mobile-friendly com oito situações por item e progresso em tempo real." },
  { icon: FileCheck2, title: "Relatórios reais", text: "Exportações em PDF, Excel e CSV com histórico de emissão e auditoria." }
];

const heroSignals = [
  { icon: ShieldCheck, label: "RBAC" },
  { icon: QrCode, label: "QR patrimonial" },
  { icon: FileCheck2, label: "Auditoria completa" }
];

export function LandingPage() {
  const [contact, setContact] = useState({
    name: "",
    email: "",
    organization: "",
    subject: "Demonstração do Patrimônio360",
    message: ""
  });
  const [contactStatus, setContactStatus] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [sending, setSending] = useState(false);

  const submitContact = async (event: FormEvent) => {
    event.preventDefault();
    setSending(true);
    setContactStatus(null);
    try {
      await api("/api/contact", { method: "POST", json: contact });
      setContactStatus({ tone: "success", text: "Mensagem registrada. A equipe patrimonial poderá retornar pelo email informado." });
      setContact({ name: "", email: "", organization: "", subject: "Demonstração do Patrimônio360", message: "" });
    } catch (error) {
      setContactStatus({
        tone: "error",
        text: error instanceof Error ? error.message : "Não foi possível enviar a mensagem."
      });
    } finally {
      setSending(false);
    }
  };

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
            <span className="text-lg font-semibold">Patrimônio360</span>
          </Link>
          <nav className="hidden items-center gap-7 font-mono text-xs uppercase text-muted md:flex">
            <a className="transition hover:text-graphite" href="#recursos">Recursos</a>
            <a className="transition hover:text-graphite" href="#beneficios">Benefícios</a>
            <a className="transition hover:text-graphite" href="#conformidade">Conformidade</a>
            <a className="transition hover:text-graphite" href="#contato">Contato</a>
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
              Controle público
            </div>
            <h1 className="max-w-3xl text-4xl font-semibold leading-[1.04] text-graphite sm:text-6xl lg:text-7xl">
              Gestão inteligente de bens públicos.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-muted sm:text-xl">
              Controle patrimonial, transferências, manutenções, inventários físicos e relatórios em uma experiência
              institucional clara, auditável e pronta para a rotina da administração pública.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link to="/login">
                <Button>
                  Acessar demonstração
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/design-system">
                <Button variant="secondary">
                  Ver recursos
                </Button>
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
          {["Reduz perdas e divergências", "Acelera prestação de contas", "Padroniza rotinas por perfil"].map((item) => (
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
          Cada transferência, manutenção, conferência de inventário e relatório gerado alimenta um log de auditoria.
          O resultado é uma trilha clara para controle interno, transparência e tomada de decisão.
        </p>
      </section>

      <section id="contato" className="border-t border-line/80 bg-white/52 py-16">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <div className="inline-flex items-center gap-2 rounded-md border border-civic/20 bg-civic/10 px-3 py-2 font-mono text-xs uppercase text-civic">
              <Mail className="h-4 w-4" />
              Contato institucional
            </div>
            <h2 className="mt-6 max-w-xl text-3xl font-semibold">Solicite demonstração ou registre interesse técnico.</h2>
            <p className="mt-4 max-w-xl leading-7 text-muted">
              A mensagem fica registrada no backend e também alimenta auditoria do órgão local, mantendo o contato dentro da mesma lógica de rastreabilidade.
            </p>
          </div>

          <Panel className="p-5">
            <form className="grid gap-4" onSubmit={submitContact}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nome">
                  <Input value={contact.name} onChange={(event) => setContact({ ...contact, name: event.target.value })} placeholder="Seu nome" />
                </Field>
                <Field label="Email">
                  <Input type="email" value={contact.email} onChange={(event) => setContact({ ...contact, email: event.target.value })} placeholder="nome@orgao.gov.br" />
                </Field>
              </div>
              <Field label="Órgão / unidade">
                <Input value={contact.organization} onChange={(event) => setContact({ ...contact, organization: event.target.value })} placeholder="Câmara, prefeitura, secretaria..." />
              </Field>
              <Field label="Assunto">
                <Input value={contact.subject} onChange={(event) => setContact({ ...contact, subject: event.target.value })} />
              </Field>
              <Field label="Mensagem">
                <Textarea
                  value={contact.message}
                  onChange={(event) => setContact({ ...contact, message: event.target.value })}
                  placeholder="Conte o cenário patrimonial, quantidade aproximada de bens ou necessidade principal."
                />
              </Field>
              {contactStatus ? (
                <p className={contactStatus.tone === "success" ? "rounded-md border border-civic/20 bg-civic/10 p-3 text-sm text-civic" : "rounded-md border border-danger/25 bg-danger/10 p-3 text-sm text-danger"}>
                  {contactStatus.text}
                </p>
              ) : null}
              <Button className="w-full sm:w-auto" disabled={sending}>
                <Send className="h-4 w-4" />
                {sending ? "Enviando" : "Enviar contato"}
              </Button>
            </form>
          </Panel>
        </div>
      </section>

      <footer className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-8 font-mono text-xs uppercase text-muted sm:flex-row sm:items-center sm:justify-between">
        <span>Patrimônio360</span>
        <span>Gestão pública com precisão operacional</span>
      </footer>
    </main>
  );
}
