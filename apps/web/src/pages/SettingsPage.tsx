import { useEffect, useMemo, useState } from "react";
import { Save } from "lucide-react";
import { Button } from "../components/ui/Button";
import { Field, Input } from "../components/ui/Field";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { api } from "../lib/api";
import type { Setting } from "../types";

const sections = ["perfil", "notificacoes", "seguranca", "sistema", "aparencia"];

export function SettingsPage() {
  const [settings, setSettings] = useState<Setting[]>([]);
  const [message, setMessage] = useState("");

  const load = async () => {
    const response = await api<{ data: Setting[] }>("/api/settings");
    setSettings(response.data);
  };

  useEffect(() => {
    void load();
  }, []);

  const grouped = useMemo(
    () =>
      sections.map((section) => ({
        section,
        items: settings.filter((setting) => setting.section === section)
      })),
    [settings]
  );

  const update = (id: string, value: string) => {
    setSettings((current) => current.map((setting) => (setting.id === id ? { ...setting, value } : setting)));
  };

  const save = async () => {
    await api("/api/settings", {
      method: "PUT",
      json: {
        items: settings.map(({ section, key, value }) => ({ section, key, value }))
      }
    });
    setMessage("Configurações salvas com auditoria.");
    await load();
  };

  return (
    <>
      <SectionHeader
        title="Configurações Avançadas"
        eyebrow="perfil, notificações, segurança, sistema e aparência"
        action={
          <Button onClick={save}>
            <Save className="h-4 w-4" />
            Salvar
          </Button>
        }
      />
      {message ? <p className="mb-4 rounded-md border border-civic/20 bg-civic/10 p-3 text-sm text-civic">{message}</p> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        {grouped.map((group) => (
          <Panel key={group.section} className="p-5">
            <h2 className="mb-4 text-lg font-semibold capitalize">{group.section}</h2>
            <div className="space-y-4">
              {group.items.map((setting) => (
                <Field key={setting.id} label={setting.key}>
                  <Input value={setting.value} onChange={(event) => update(setting.id, event.target.value)} />
                </Field>
              ))}
            </div>
          </Panel>
        ))}
      </div>
    </>
  );
}
