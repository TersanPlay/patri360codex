import { useEffect, useMemo, useState } from "react";
import { Bell, Building2, Check, DatabaseBackup, LockKeyhole, Mail, Palette, Save, Send, Settings2, ShieldCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { clsx } from "clsx";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Field, Input } from "../components/ui/Field";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { useSettings } from "../context/SettingsContext";
import { api } from "../lib/api";
import type { Setting } from "../types";

type SettingControl = "text" | "number" | "toggle" | "select" | "color";
type SettingStatus = "applied" | "prepared";

type SettingDefinition = {
  section: string;
  key: string;
  label: string;
  description: string;
  impact: string;
  status: SettingStatus;
  control: SettingControl;
  defaultValue: string;
  options?: { label: string; value: string }[];
};

type SectionDefinition = {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
};

type EmailStatus = {
  enabled: boolean;
  defaultProfile: string;
  profiles: Array<{
    profile: string;
    provider: string;
    configured: boolean;
    from: string | null;
    host?: string;
    port?: number;
    auth: string;
  }>;
};

const sectionDefinitions: SectionDefinition[] = [
  { id: "perfil", title: "Perfil institucional", description: "Identidade usada em relatórios e rotinas administrativas.", icon: Building2 },
  { id: "notificacoes", title: "Notificações", description: "Canais internos e integrações preparadas para avisos.", icon: Bell },
  { id: "seguranca", title: "Segurança", description: "Sessão, MFA e política de senha aplicados aos acessos.", icon: LockKeyhole },
  { id: "sistema", title: "Sistema", description: "Padrões operacionais de patrimônio, inventário, relatórios e backup.", icon: Settings2 },
  { id: "aparencia", title: "Aparência", description: "Aplicação visual imediata do glass claro institucional.", icon: Palette }
];

const definitions: SettingDefinition[] = [
  {
    section: "perfil",
    key: "orgao",
    label: "Órgão",
    description: "Nome institucional usado nos cabeçalhos e relatórios.",
    impact: "Aparece em relatórios, cabeçalhos e identificação institucional da sessão.",
    status: "applied",
    control: "text",
    defaultValue: "Patrimônio360"
  },
  {
    section: "perfil",
    key: "unidadeGestora",
    label: "Unidade gestora",
    description: "Unidade padrão para rotinas patrimoniais.",
    impact: "Serve como referência administrativa em telas e documentos internos.",
    status: "applied",
    control: "text",
    defaultValue: "Administração Geral"
  },
  {
    section: "perfil",
    key: "responsavelPatrimonio",
    label: "Responsável patrimonial",
    description: "Responsável padrão por termos e fechamentos.",
    impact: "Usado como referência operacional para relatórios e conferências.",
    status: "applied",
    control: "text",
    defaultValue: "Administrador Patrimonial"
  },
  {
    section: "notificacoes",
    key: "email",
    label: "Email",
    description: "Canal operacional para reset de senha, contato e avisos administrativos.",
    impact: "Controla o uso do servico de email configurado por ambiente, incluindo Microsoft Graph e SMTP Outlook.",
    status: "applied",
    control: "toggle",
    defaultValue: "ativo"
  },
  {
    section: "notificacoes",
    key: "whatsapp",
    label: "WhatsApp",
    description: "Canal preparado para avisos rápidos.",
    impact: "Configuração preparada; integração WhatsApp externa fica para etapa futura.",
    status: "prepared",
    control: "toggle",
    defaultValue: "ativo"
  },
  {
    section: "notificacoes",
    key: "push",
    label: "Push interno",
    description: "Alertas exibidos dentro da aplicação.",
    impact: "Controla avisos internos do app, como notificações no cabeçalho.",
    status: "applied",
    control: "toggle",
    defaultValue: "ativo"
  },
  {
    section: "notificacoes",
    key: "alertaManutencao",
    label: "Alertas de manutenção",
    description: "Destaca prazos e custos no módulo de manutenções.",
    impact: "Controla alertas internos relacionados a prazos de manutenção.",
    status: "applied",
    control: "toggle",
    defaultValue: "ativo"
  },
  {
    section: "notificacoes",
    key: "alertaInventario",
    label: "Alertas de inventário",
    description: "Mantém inventários pendentes em evidência.",
    impact: "Controla alertas internos sobre inventários em andamento.",
    status: "applied",
    control: "toggle",
    defaultValue: "ativo"
  },
  {
    section: "seguranca",
    key: "sessaoHoras",
    label: "Sessão em horas",
    description: "Tempo administrativo de referência para sessões autenticadas.",
    impact: "Define a duração do cookie de sessão para novos logins.",
    status: "applied",
    control: "number",
    defaultValue: "8"
  },
  {
    section: "seguranca",
    key: "exigirMfaGestores",
    label: "MFA para gestores",
    description: "Exige etapa MFA para perfis com permissão de gestão.",
    impact: "Quando ativo, ADMIN e GESTOR com MFA configurado passam pela etapa adicional no login.",
    status: "applied",
    control: "toggle",
    defaultValue: "inativo"
  },
  {
    section: "seguranca",
    key: "politicaSenha",
    label: "Política de senha",
    description: "Nível de rigidez aplicado na troca e redefinição de senhas.",
    impact: "Valida novas senhas em fluxos de usuário, reset e agentes locais.",
    status: "applied",
    control: "select",
    defaultValue: "forte",
    options: [
      { label: "Básica", value: "basica" },
      { label: "Forte", value: "forte" },
      { label: "Rigorosa", value: "rigorosa" }
    ]
  },
  {
    section: "sistema",
    key: "codigoPrefixo",
    label: "Prefixo patrimonial",
    description: "Prefixo usado na geração automática de códigos de bens.",
    impact: "Altera o prefixo dos próximos códigos patrimoniais gerados pelo backend.",
    status: "applied",
    control: "text",
    defaultValue: "PAT"
  },
  {
    section: "sistema",
    key: "etiquetaPadrao",
    label: "Etiqueta padrão",
    description: "Tamanho inicial sugerido para QR Codes e etiquetas.",
    impact: "Define a opção inicial na tela de QR Codes.",
    status: "applied",
    control: "select",
    defaultValue: "60mm",
    options: [
      { label: "40 mm", value: "40mm" },
      { label: "60 mm", value: "60mm" },
      { label: "80 mm", value: "80mm" },
      { label: "Folha A4", value: "a4" }
    ]
  },
  {
    section: "sistema",
    key: "formatoRelatorio",
    label: "Formato padrão de relatório",
    description: "Preferência inicial para exportações administrativas.",
    impact: "Preenche o formato inicial na tela de relatórios.",
    status: "applied",
    control: "select",
    defaultValue: "PDF",
    options: [
      { label: "PDF", value: "PDF" },
      { label: "CSV", value: "CSV" },
      { label: "Excel .xlsx", value: "XLSX" }
    ]
  },
  {
    section: "sistema",
    key: "bloquearInventarioConcluido",
    label: "Bloquear inventário concluído",
    description: "Mantém conferências finalizadas em modo somente leitura.",
    impact: "Impede edição de itens em inventários concluídos ou cancelados.",
    status: "applied",
    control: "toggle",
    defaultValue: "ativo"
  },
  {
    section: "sistema",
    key: "backupAutomatico",
    label: "Backup automático",
    description: "Ativa ou pausa a rotina diária de backup local.",
    impact: "É lido pelo serviço de backup enquanto a API está em execução.",
    status: "applied",
    control: "toggle",
    defaultValue: "ativo"
  },
  {
    section: "sistema",
    key: "backupHorario",
    label: "Horário do backup",
    description: "Horário diário da rotina automática no formato HH:mm.",
    impact: "Define a hora de execução do backup automático do SQLite.",
    status: "applied",
    control: "text",
    defaultValue: "02:00"
  },
  {
    section: "sistema",
    key: "backupRetencao",
    label: "Retenção automática",
    description: "Quantidade de backups automáticos mantidos.",
    impact: "Controla a limpeza de backups automáticos antigos; backups manuais são preservados até exclusão.",
    status: "applied",
    control: "number",
    defaultValue: "5"
  },
  {
    section: "aparencia",
    key: "background",
    label: "Fundo global",
    description: "Cor aplicada ao fundo base do sistema.",
    impact: "Aplica imediatamente a cor de fundo global. O padrão visual é #fdfdfd.",
    status: "applied",
    control: "color",
    defaultValue: "#fdfdfd"
  },
  {
    section: "aparencia",
    key: "accentColor",
    label: "Acento institucional",
    description: "Cor principal aplicada em navegação, botões e foco.",
    impact: "Atualiza botões, navegação ativa e destaques institucionais.",
    status: "applied",
    control: "color",
    defaultValue: "#0f766e"
  },
  {
    section: "aparencia",
    key: "densidade",
    label: "Densidade da interface",
    description: "Ajusta a compactação visual dos painéis e controles.",
    impact: "Aplica classes visuais globais para reduzir ou ampliar espaçamentos.",
    status: "applied",
    control: "select",
    defaultValue: "confortavel",
    options: [
      { label: "Compacta", value: "compacta" },
      { label: "Confortável", value: "confortavel" },
      { label: "Espaçosa", value: "espacosa" }
    ]
  },
  {
    section: "aparencia",
    key: "fonteTecnica",
    label: "Fonte técnica",
    description: "Mantém leitura monoespaçada nos rótulos operacionais.",
    impact: "Liga ou reduz a estética técnica/monoespaçada nos controles do app.",
    status: "applied",
    control: "toggle",
    defaultValue: "ativo"
  }
];

const colorSwatches = ["#fdfdfd", "#f8faf9", "#eef7f4", "#0f766e", "#0e7490", "#b7791f"];

function valueKey(section: string, key: string) {
  return `${section}.${key}`;
}

function buildValues(settings: Setting[]) {
  const source = new Map(settings.map((setting) => [valueKey(setting.section, setting.key), setting.value]));
  return Object.fromEntries(
    definitions.map((definition) => [
      valueKey(definition.section, definition.key),
      source.get(valueKey(definition.section, definition.key)) ?? definition.defaultValue
    ])
  );
}

function statusBadge(status: SettingStatus) {
  return status === "applied" ? <Badge tone="success">Aplicado agora</Badge> : <Badge tone="warning">Preparado</Badge>;
}

export function SettingsPage() {
  const { settings, reload } = useSettings();
  const [values, setValues] = useState<Record<string, string>>(() => buildValues([]));
  const [activeSection, setActiveSection] = useState(sectionDefinitions[0].id);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [emailStatus, setEmailStatus] = useState<EmailStatus | null>(null);
  const [testEmail, setTestEmail] = useState("");
  const [testProfile, setTestProfile] = useState("institutional");
  const [testingEmail, setTestingEmail] = useState(false);

  useEffect(() => {
    setValues(buildValues(settings));
  }, [settings]);

  const loadEmailStatus = async () => {
    try {
      const response = await api<{ data: EmailStatus }>("/api/email/status");
      setEmailStatus(response.data);
      setTestProfile(response.data.defaultProfile);
    } catch {
      setEmailStatus(null);
    }
  };

  useEffect(() => {
    void loadEmailStatus();
  }, []);

  const grouped = useMemo(
    () =>
      sectionDefinitions.map((section) => ({
        ...section,
        settings: definitions.filter((definition) => definition.section === section.id)
      })),
    []
  );

  const activeGroup = grouped.find((group) => group.id === activeSection) ?? grouped[0];
  const appliedCount = definitions.filter((definition) => definition.status === "applied").length;
  const preparedCount = definitions.filter((definition) => definition.status === "prepared").length;
  const backupStatus = values[valueKey("sistema", "backupAutomatico")] === "ativo" ? "Ativo" : "Pausado";
  const activeChannels = ["email", "whatsapp", "push"].filter((key) => values[valueKey("notificacoes", key)] === "ativo").length;
  const prefixPreview = `${values[valueKey("sistema", "codigoPrefixo")] || "PAT"}-${new Date().getFullYear()}-000001`;

  const update = (definition: SettingDefinition, value: string) => {
    setValues((current) => ({ ...current, [valueKey(definition.section, definition.key)]: value }));
    setMessage(null);
  };

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const response = await api<{ data: Setting[]; meta?: { changedCount: number } }>("/api/settings", {
        method: "PUT",
        json: {
          items: definitions.map((definition) => ({
            section: definition.section,
            key: definition.key,
            value: values[valueKey(definition.section, definition.key)] ?? definition.defaultValue
          }))
        }
      });
      await reload();
      const changedCount = response.meta?.changedCount ?? 0;
      setMessage({
        tone: "success",
        text:
          changedCount === 0
            ? "Nenhuma configuração foi alterada; auditoria registrada."
            : `${changedCount} configuração${changedCount === 1 ? "" : "ões"} alterada${changedCount === 1 ? "" : "s"} e registrada${changedCount === 1 ? "" : "s"} na auditoria.`
      });
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Não foi possível salvar." });
    } finally {
      setSaving(false);
    }
  };

  const sendTestEmail = async () => {
    setTestingEmail(true);
    setMessage(null);
    try {
      await api("/api/email/test", {
        method: "POST",
        json: { to: testEmail, profile: testProfile }
      });
      setMessage({ tone: "success", text: "Email de teste enviado com sucesso." });
      await loadEmailStatus();
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Nao foi possivel enviar o email de teste." });
    } finally {
      setTestingEmail(false);
    }
  };

  const renderControl = (definition: SettingDefinition) => {
    const current = values[valueKey(definition.section, definition.key)] ?? definition.defaultValue;

    if (definition.control === "toggle") {
      return (
        <div className="grid grid-cols-2 gap-2">
          {[
            { label: "Ativo", value: "ativo" },
            { label: "Inativo", value: "inativo" }
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => update(definition, option.value)}
              className={clsx(
                "flex h-10 items-center justify-center gap-2 rounded-md border font-mono text-xs font-semibold uppercase transition",
                current === option.value
                  ? "border-civic bg-civic text-white shadow-tight"
                  : "border-line bg-white/70 text-muted hover:border-civic hover:text-civic"
              )}
            >
              {current === option.value ? <Check className="h-4 w-4" /> : null}
              {option.label}
            </button>
          ))}
        </div>
      );
    }

    if (definition.control === "select") {
      return <CustomSelect value={current} onChange={(value) => update(definition, value)} options={definition.options ?? []} />;
    }

    if (definition.control === "color") {
      return (
        <div className="space-y-2">
          <Input value={current} onChange={(event) => update(definition, event.target.value)} placeholder="#fdfdfd" />
          <div className="flex flex-wrap gap-2">
            {colorSwatches.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => update(definition, color)}
                className={clsx(
                  "h-8 w-8 rounded-md border shadow-[inset_0_1px_0_rgba(255,255,255,.7)]",
                  current.toLowerCase() === color ? "border-graphite ring-2 ring-civic/20" : "border-line"
                )}
                style={{ backgroundColor: color }}
                aria-label={`Aplicar cor ${color}`}
              />
            ))}
          </div>
        </div>
      );
    }

    return (
      <Input
        type={definition.control === "number" ? "number" : "text"}
        min={definition.control === "number" ? 1 : undefined}
        max={definition.control === "number" ? 72 : undefined}
        value={current}
        onChange={(event) => update(definition, event.target.value)}
      />
    );
  };

  return (
    <>
      <SectionHeader
        title="Configurações Avançadas"
        eyebrow="comportamento aplicado e integrações preparadas"
        action={
          <Button onClick={() => void save()} disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? "Salvando" : "Salvar"}
          </Button>
        }
      />

      {message ? (
        <p
          className={clsx(
            "mb-4 rounded-md border p-3 text-sm",
            message.tone === "success" ? "border-civic/20 bg-civic/10 text-civic" : "border-danger/20 bg-danger/10 text-danger"
          )}
        >
          {message.text}
        </p>
      ) : null}

      <div className="mb-4 grid gap-3 md:grid-cols-4">
        <Panel className="p-4">
          <p className="font-mono text-[11px] uppercase text-muted">Aplicadas agora</p>
          <p className="mt-2 text-2xl font-semibold text-graphite">{appliedCount}</p>
        </Panel>
        <Panel className="p-4">
          <p className="font-mono text-[11px] uppercase text-muted">Preparadas</p>
          <p className="mt-2 text-2xl font-semibold text-amber">{preparedCount}</p>
        </Panel>
        <Panel className="p-4">
          <p className="font-mono text-[11px] uppercase text-muted">Backup</p>
          <p className="mt-2 text-lg font-semibold text-graphite">
            {backupStatus} · {values[valueKey("sistema", "backupHorario")]}
          </p>
        </Panel>
        <Panel className="p-4">
          <p className="font-mono text-[11px] uppercase text-muted">Código novo</p>
          <p className="mt-2 truncate font-mono text-lg font-semibold text-graphite">{prefixPreview}</p>
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-[280px_minmax(0,1fr)]">
        <Panel className="overflow-visible p-3">
          <div className="space-y-2">
            {grouped.map((group) => {
              const Icon = group.icon;
              const active = group.id === activeSection;
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => setActiveSection(group.id)}
                  className={clsx(
                    "flex w-full items-start gap-3 rounded-md border p-3 text-left transition",
                    active ? "border-civic bg-civic/10 text-graphite shadow-tight" : "border-line bg-white/70 text-muted hover:border-civic hover:text-civic"
                  )}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-civic/20 bg-white/70 text-civic">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold">{group.title}</span>
                    <span className="mt-1 block text-xs leading-relaxed">{group.description}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel className="p-5">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="font-mono text-[11px] uppercase text-civic">Seção ativa</p>
                <h2 className="text-xl font-semibold text-graphite">{activeGroup.title}</h2>
                <p className="mt-1 text-sm text-muted">{activeGroup.description}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {activeGroup.settings.some((item) => item.status === "applied") ? <Badge tone="success">Comportamento real</Badge> : null}
                {activeGroup.settings.some((item) => item.status === "prepared") ? <Badge tone="warning">Integração futura</Badge> : null}
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              {activeGroup.settings.map((definition) => (
                <div key={valueKey(definition.section, definition.key)} className="rounded-md border border-line bg-white/55 p-4">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Field label={definition.label}>{renderControl(definition)}</Field>
                      <p className="mt-2 text-xs leading-relaxed text-muted">{definition.description}</p>
                    </div>
                    <div className="shrink-0">{statusBadge(definition.status)}</div>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel className="p-5">
            <div className="mb-4 flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-civic/20 bg-civic/10 text-civic">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-semibold text-graphite">Impacto no sistema</h2>
                <p className="text-sm text-muted">O painel abaixo diferencia regras aplicadas agora de integrações preparadas.</p>
              </div>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              {activeGroup.settings.map((definition) => (
                <div key={`${valueKey(definition.section, definition.key)}-impact`} className="rounded-md border border-line bg-white/70 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="font-semibold text-graphite">{definition.label}</p>
                    {statusBadge(definition.status)}
                  </div>
                  <p className="text-sm leading-relaxed text-muted">{definition.impact}</p>
                </div>
              ))}
            </div>
          </Panel>

          <Panel className="p-5">
            <div className="mb-4 rounded-md border border-line bg-white/70 p-4">
              <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="font-semibold text-graphite">Servico de email Outlook/Microsoft</p>
                  <p className="mt-1 text-sm text-muted">
                    Status real dos perfis usados em reset de senha, contato institucional e avisos administrativos.
                  </p>
                </div>
                <Badge tone={emailStatus?.enabled ? "success" : "warning"}>{emailStatus?.enabled ? "Email ativo" : "Email inativo"}</Badge>
              </div>
              {emailStatus ? (
                <>
                  <div className="grid gap-3 lg:grid-cols-3">
                    {emailStatus.profiles.map((profile) => (
                      <div key={profile.profile} className="rounded-md border border-line bg-[#fdfdfd] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-mono text-xs font-semibold uppercase text-graphite">{profile.profile}</p>
                          <Badge tone={profile.configured ? "success" : "warning"}>{profile.configured ? "Configurado" : "Pendente"}</Badge>
                        </div>
                        <p className="mt-2 text-sm text-muted">{profile.provider.toUpperCase()} · {profile.auth}</p>
                        <p className="mt-1 truncate font-mono text-xs text-muted">{profile.from ?? "remetente nao configurado"}</p>
                        {profile.host ? <p className="mt-1 font-mono text-[11px] text-muted">{profile.host}:{profile.port}</p> : null}
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_220px_auto] lg:items-end">
                    <Field label="Email de teste">
                      <Input type="email" value={testEmail} onChange={(event) => setTestEmail(event.target.value)} placeholder="destino@orgao.gov.br" />
                    </Field>
                    <Field label="Perfil">
                      <CustomSelect
                        value={testProfile}
                        onChange={setTestProfile}
                        options={emailStatus.profiles.map((profile) => ({
                          label: profile.profile === "institutional" ? "Institucional" : "Hotmail",
                          value: profile.profile
                        }))}
                      />
                    </Field>
                    <Button type="button" onClick={sendTestEmail} disabled={testingEmail}>
                      <Send className="h-4 w-4" />
                      {testingEmail ? "Enviando" : "Enviar teste"}
                    </Button>
                  </div>
                </>
              ) : (
                <p className="rounded-md border border-line bg-[#fdfdfd] p-3 text-sm text-muted">
                  Status disponivel apenas para administradores com sessao ativa.
                </p>
              )}
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <div className="flex items-start gap-3 rounded-md border border-line bg-white/70 p-3">
                <Mail className="mt-1 h-4 w-4 text-amber" />
                <div>
                  <p className="font-semibold text-graphite">Email e WhatsApp</p>
                  <p className="text-sm text-muted">Email operacional quando o ambiente possui credenciais; WhatsApp segue preparado.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-md border border-line bg-white/70 p-3">
                <DatabaseBackup className="mt-1 h-4 w-4 text-civic" />
                <div>
                  <p className="font-semibold text-graphite">Backup</p>
                  <p className="text-sm text-muted">
                    Operação principal em /app/backups; aqui ficam horário, retenção e ativação.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-md border border-line bg-white/70 p-3">
                <Check className="mt-1 h-4 w-4 text-civic" />
                <div>
                  <p className="font-semibold text-graphite">Auditoria</p>
                  <p className="text-sm text-muted">Todo salvamento registra evento UPDATE em Setting.</p>
                </div>
              </div>
            </div>
            <p className="mt-4 font-mono text-xs uppercase text-muted">
              Canais ativos: {activeChannels} de 3 · fundo {values[valueKey("aparencia", "background")]} · densidade{" "}
              {values[valueKey("aparencia", "densidade")]}
            </p>
          </Panel>
        </div>
      </div>
    </>
  );
}
