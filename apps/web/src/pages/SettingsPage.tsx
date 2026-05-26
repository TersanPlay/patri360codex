import { useEffect, useMemo, useState } from "react";
import { Bell, Building2, Check, LockKeyhole, Palette, Save, Settings2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { clsx } from "clsx";
import { Button } from "../components/ui/Button";
import { Field, Input } from "../components/ui/Field";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { useSettings } from "../context/SettingsContext";
import { api } from "../lib/api";
import type { Setting } from "../types";

type SettingControl = "text" | "number" | "toggle" | "select" | "color";

type SettingDefinition = {
  section: string;
  key: string;
  label: string;
  description: string;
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

const sectionDefinitions: SectionDefinition[] = [
  { id: "perfil", title: "Perfil institucional", description: "Identidade que aparece em relatórios e rotinas internas.", icon: Building2 },
  { id: "notificacoes", title: "Notificações", description: "Canais e alertas usados pelos fluxos operacionais.", icon: Bell },
  { id: "seguranca", title: "Segurança", description: "Regras administrativas para sessão, senha e acesso sensível.", icon: LockKeyhole },
  { id: "sistema", title: "Sistema", description: "Padrões usados em cadastros, etiquetas e relatórios.", icon: Settings2 },
  { id: "aparencia", title: "Aparência", description: "Aplicação visual imediata do glass claro institucional.", icon: Palette }
];

const definitions: SettingDefinition[] = [
  {
    section: "perfil",
    key: "orgao",
    label: "Órgão",
    description: "Nome institucional usado nos cabeçalhos e relatórios.",
    control: "text",
    defaultValue: "Patrimônio360"
  },
  {
    section: "perfil",
    key: "unidadeGestora",
    label: "Unidade gestora",
    description: "Unidade padrão para rotinas patrimoniais.",
    control: "text",
    defaultValue: "Administração Geral"
  },
  {
    section: "perfil",
    key: "responsavelPatrimonio",
    label: "Responsável patrimonial",
    description: "Assinatura operacional em termos e fechamentos.",
    control: "text",
    defaultValue: "Administrador Patrimonial"
  },
  {
    section: "notificacoes",
    key: "email",
    label: "Email",
    description: "Canal habilitado para avisos administrativos.",
    control: "toggle",
    defaultValue: "ativo"
  },
  {
    section: "notificacoes",
    key: "whatsapp",
    label: "WhatsApp",
    description: "Canal preparado para avisos rápidos.",
    control: "toggle",
    defaultValue: "ativo"
  },
  {
    section: "notificacoes",
    key: "push",
    label: "Push",
    description: "Alertas internos no app.",
    control: "toggle",
    defaultValue: "ativo"
  },
  {
    section: "notificacoes",
    key: "alertaManutencao",
    label: "Alertas de manutenção",
    description: "Destaca prazos e custos no módulo de manutenções.",
    control: "toggle",
    defaultValue: "ativo"
  },
  {
    section: "notificacoes",
    key: "alertaInventario",
    label: "Alertas de inventário",
    description: "Mantém inventários pendentes em evidência.",
    control: "toggle",
    defaultValue: "ativo"
  },
  {
    section: "seguranca",
    key: "sessaoHoras",
    label: "Sessão em horas",
    description: "Tempo administrativo de referência para sessões autenticadas.",
    control: "number",
    defaultValue: "8"
  },
  {
    section: "seguranca",
    key: "exigirMfaGestores",
    label: "MFA para gestores",
    description: "Exige etapa MFA para perfis com permissão de gestão.",
    control: "toggle",
    defaultValue: "inativo"
  },
  {
    section: "seguranca",
    key: "politicaSenha",
    label: "Política de senha",
    description: "Nível de rigidez exibido na administração de usuários.",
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
    description: "Aplicado em novos bens sem código informado manualmente.",
    control: "text",
    defaultValue: "PAT"
  },
  {
    section: "sistema",
    key: "etiquetaPadrao",
    label: "Etiqueta padrão",
    description: "Tamanho inicial sugerido para QR Codes e etiquetas.",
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
    control: "select",
    defaultValue: "PDF",
    options: [
      { label: "PDF", value: "PDF" },
      { label: "CSV", value: "CSV" },
      { label: "Excel simples", value: "XLS" }
    ]
  },
  {
    section: "sistema",
    key: "bloquearInventarioConcluido",
    label: "Bloquear inventário concluído",
    description: "Mantém conferências finalizadas em modo somente leitura.",
    control: "toggle",
    defaultValue: "ativo"
  },
  {
    section: "aparencia",
    key: "background",
    label: "Fundo global",
    description: "Cor aplicada ao fundo base do sistema.",
    control: "color",
    defaultValue: "#fdfdfd"
  },
  {
    section: "aparencia",
    key: "accentColor",
    label: "Acento institucional",
    description: "Cor principal aplicada em navegação, botões e foco.",
    control: "color",
    defaultValue: "#0f766e"
  },
  {
    section: "aparencia",
    key: "densidade",
    label: "Densidade da interface",
    description: "Ajusta a compactação visual dos painéis e controles.",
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
    description: "Mantém a leitura monoespaçada nos rótulos operacionais.",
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

export function SettingsPage() {
  const { settings, reload } = useSettings();
  const [values, setValues] = useState<Record<string, string>>(() => buildValues([]));
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setValues(buildValues(settings));
  }, [settings]);

  const grouped = useMemo(
    () =>
      sectionDefinitions.map((section) => ({
        ...section,
        settings: definitions.filter((definition) => definition.section === section.id)
      })),
    []
  );

  const activeChannels = ["email", "whatsapp", "push"].filter(
    (key) => values[valueKey("notificacoes", key)] === "ativo"
  ).length;
  const prefixPreview = `${values[valueKey("sistema", "codigoPrefixo")] || "PAT"}-${new Date().getFullYear()}-0001`;

  const update = (definition: SettingDefinition, value: string) => {
    setValues((current) => ({ ...current, [valueKey(definition.section, definition.key)]: value }));
    setMessage(null);
  };

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      await api("/api/settings", {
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
      setMessage({ tone: "success", text: "Configurações aplicadas ao sistema e registradas na auditoria." });
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Não foi possível salvar." });
    } finally {
      setSaving(false);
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
        eyebrow="perfil, notificações, segurança, sistema e aparência"
        action={
          <Button onClick={save} disabled={saving}>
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
          <p className="font-mono text-[11px] uppercase text-muted">Órgão ativo</p>
          <p className="mt-2 truncate text-lg font-semibold text-graphite">{values[valueKey("perfil", "orgao")]}</p>
        </Panel>
        <Panel className="p-4">
          <p className="font-mono text-[11px] uppercase text-muted">Código novo</p>
          <p className="mt-2 font-mono text-lg font-semibold text-graphite">{prefixPreview}</p>
        </Panel>
        <Panel className="p-4">
          <p className="font-mono text-[11px] uppercase text-muted">Canais ativos</p>
          <p className="mt-2 text-lg font-semibold text-graphite">{activeChannels} de 3</p>
        </Panel>
        <Panel className="p-4">
          <p className="font-mono text-[11px] uppercase text-muted">Aparência</p>
          <p className="mt-2 text-lg font-semibold capitalize text-graphite">{values[valueKey("aparencia", "densidade")]}</p>
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {grouped.map((group) => {
          const Icon = group.icon;
          return (
            <Panel key={group.id} className="p-5">
              <div className="mb-5 flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-civic/20 bg-civic/10 text-civic">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-lg font-semibold text-graphite">{group.title}</h2>
                  <p className="mt-1 text-sm text-muted">{group.description}</p>
                </div>
              </div>

              <div className="space-y-4">
                {group.settings.map((definition) => (
                  <div key={valueKey(definition.section, definition.key)} className="rounded-md border border-line bg-white/55 p-4">
                    <Field label={definition.label}>{renderControl(definition)}</Field>
                    <p className="mt-2 text-xs text-muted">{definition.description}</p>
                  </div>
                ))}
              </div>
            </Panel>
          );
        })}
      </div>
    </>
  );
}
