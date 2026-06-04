import { useEffect, useMemo, useState } from "react";
import {
  Clock,
  DatabaseBackup,
  Download,
  HardDrive,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { Field, Input } from "../components/ui/Field";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { api, dateLabel, downloadApiFile } from "../lib/api";
import type { BackupRecord, BackupSummary } from "../types";

type BackupsResponse = {
  summary: BackupSummary;
  data: BackupRecord[];
};

const emptySummary: BackupSummary = {
  lastBackup: null,
  totalBackups: 0,
  totalSize: 0,
  totalSizeLabel: "0 B",
  settings: {
    backupAutomatico: "ativo",
    backupHorario: "02:00",
    backupRetencao: "5"
  }
};

function dateTimeLabel(value?: string | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
}

function formatBytes(value: number) {
  if (value >= 1024 * 1024 * 1024) return `${(value / 1024 / 1024 / 1024).toFixed(2)} GB`;
  if (value >= 1024 * 1024) return `${(value / 1024 / 1024).toFixed(2)} MB`;
  if (value >= 1024) return `${(value / 1024).toFixed(2)} KB`;
  return `${value} B`;
}

function typeLabel(type: string) {
  const labels: Record<string, string> = {
    MANUAL: "Manual",
    AUTOMATICO: "Automatico",
    PRE_RESTORE: "Pre-restauracao"
  };
  return labels[type] ?? type;
}

function statusTone(status: string): "success" | "danger" | "warning" | "neutral" {
  if (status === "SUCESSO") return "success";
  if (status === "ERRO") return "danger";
  if (status === "PROCESSANDO") return "warning";
  return "neutral";
}

export function BackupsPage() {
  const [summary, setSummary] = useState<BackupSummary>(emptySummary);
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [restoreTarget, setRestoreTarget] = useState<BackupRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BackupRecord | null>(null);
  const [restoreConfirm, setRestoreConfirm] = useState("");
  const [settings, setSettings] = useState({
    backupAutomatico: "ativo",
    backupHorario: "02:00",
    backupRetencao: "5"
  });

  const load = async () => {
    setLoading(true);
    try {
      const response = await api<BackupsResponse>("/api/backups");
      setSummary(response.summary);
      setBackups(response.data);
      setSettings({
        backupAutomatico: response.summary.settings.backupAutomatico ?? "ativo",
        backupHorario: response.summary.settings.backupHorario ?? "02:00",
        backupRetencao: response.summary.settings.backupRetencao ?? "5"
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const lastBackup = summary.lastBackup;
  const successfulBackups = useMemo(() => backups.filter((backup) => backup.status === "SUCESSO"), [backups]);

  const generateBackup = async () => {
    setActionLoading(true);
    setMessage("");
    try {
      await api("/api/backups", { method: "POST", json: { notes: "Backup manual gerado pelo painel" } });
      setMessage("Backup manual gerado com sucesso.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Nao foi possivel gerar backup.");
    } finally {
      setActionLoading(false);
    }
  };

  const saveSettings = async () => {
    setActionLoading(true);
    setMessage("");
    try {
      const response = await api<BackupsResponse>("/api/backups/settings", {
        method: "PUT",
        json: settings
      });
      setSummary(response.summary);
      setBackups(response.data);
      setMessage("Politica de backup atualizada.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Nao foi possivel salvar configuracoes.");
    } finally {
      setActionLoading(false);
    }
  };

  const restoreBackup = async () => {
    if (!restoreTarget) return;
    setActionLoading(true);
    setMessage("");
    try {
      await api(`/api/backups/${restoreTarget.id}/restore`, {
        method: "POST",
        json: { confirm: restoreConfirm }
      });
      setRestoreTarget(null);
      setRestoreConfirm("");
      setMessage("Backup restaurado. Reinicie a aplicacao para garantir que todos os processos usem o banco restaurado.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Nao foi possivel restaurar o backup.");
    } finally {
      setActionLoading(false);
    }
  };

  const deleteBackup = async () => {
    if (!deleteTarget) return;
    setActionLoading(true);
    setMessage("");
    try {
      await api(`/api/backups/${deleteTarget.id}`, { method: "DELETE" });
      setDeleteTarget(null);
      setMessage("Backup excluido.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Nao foi possivel excluir o backup.");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <>
      <SectionHeader
        title="Backup e Restauracao"
        eyebrow="seguranca dos dados"
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void load()} disabled={loading || actionLoading}>
              <RefreshCw className="h-4 w-4" />
              Atualizar
            </Button>
            <Button onClick={generateBackup} disabled={actionLoading}>
              <DatabaseBackup className="h-4 w-4" />
              Gerar Backup Agora
            </Button>
          </div>
        }
      />

      {message ? (
        <div className="mb-4 rounded-md border border-civic/20 bg-[#eef7f4] px-4 py-3 font-mono text-xs text-civic">
          {message}
        </div>
      ) : null}

      <div className="mb-4 grid gap-3 lg:grid-cols-3">
        <Panel className="p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-md border border-civic/20 bg-civic/10 text-civic">
              <Clock className="h-5 w-5" />
            </span>
            <div>
              <p className="font-mono text-[11px] uppercase text-muted">Ultimo backup</p>
              <p className="mt-1 text-lg font-semibold text-graphite">{lastBackup ? dateTimeLabel(lastBackup.completedAt ?? lastBackup.createdAt) : "-"}</p>
              <Badge tone={lastBackup ? statusTone(lastBackup.status) : "neutral"}>{lastBackup?.status ?? "Sem registro"}</Badge>
            </div>
          </div>
        </Panel>
        <Panel className="p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-md border border-civic/20 bg-civic/10 text-civic">
              <DatabaseBackup className="h-5 w-5" />
            </span>
            <div>
              <p className="font-mono text-[11px] uppercase text-muted">Quantidade de backups</p>
              <p className="mt-1 text-2xl font-semibold text-graphite">{summary.totalBackups}</p>
              <p className="font-mono text-[11px] uppercase text-muted">{successfulBackups.length} disponiveis</p>
            </div>
          </div>
        </Panel>
        <Panel className="p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-md border border-civic/20 bg-civic/10 text-civic">
              <HardDrive className="h-5 w-5" />
            </span>
            <div>
              <p className="font-mono text-[11px] uppercase text-muted">Espaco utilizado</p>
              <p className="mt-1 text-2xl font-semibold text-graphite">{summary.totalSizeLabel}</p>
              <p className="font-mono text-[11px] uppercase text-muted">{formatBytes(summary.totalSize)}</p>
            </div>
          </div>
        </Panel>
      </div>

      <Panel className="mb-4 p-4">
        <div className="mb-4 flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-md border border-civic/20 bg-civic/10 text-civic">
            <ShieldAlert className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-semibold text-graphite">Politica de backup automatico</h2>
            <p className="text-sm text-muted">Retencao aplicada apenas aos backups automaticos.</p>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-[1fr_1fr_1fr_auto]">
          <Field label="Backup automatico">
            <div className="flex h-11 items-center gap-2 rounded-md border border-line bg-white/80 px-2">
              {["ativo", "inativo"].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setSettings((current) => ({ ...current, backupAutomatico: value }))}
                  className={`h-8 flex-1 rounded-md font-mono text-xs uppercase transition ${
                    settings.backupAutomatico === value ? "bg-civic text-white" : "text-muted hover:bg-[#eef7f4]"
                  }`}
                >
                  {value}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Horario">
            <Input
              type="time"
              value={settings.backupHorario}
              onChange={(event) => setSettings((current) => ({ ...current, backupHorario: event.target.value }))}
            />
          </Field>
          <Field label="Retencao automatica">
            <Input
              type="number"
              min={1}
              max={72}
              value={settings.backupRetencao}
              onChange={(event) => setSettings((current) => ({ ...current, backupRetencao: event.target.value }))}
            />
          </Field>
          <div className="flex items-end">
            <Button className="w-full" variant="secondary" onClick={saveSettings} disabled={actionLoading}>
              <Save className="h-4 w-4" />
              Salvar
            </Button>
          </div>
        </div>
      </Panel>

      <Panel className="overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="h-16 animate-pulse rounded-md border border-line bg-white/70" />
            ))}
          </div>
        ) : backups.length === 0 ? (
          <div className="p-8 text-center">
            <DatabaseBackup className="mx-auto h-10 w-10 text-civic" />
            <h2 className="mt-3 text-lg font-semibold text-graphite">Nenhum backup registrado</h2>
            <p className="mt-1 text-sm text-muted">Gere o primeiro backup manual para iniciar o historico.</p>
          </div>
        ) : (
          <div className="overflow-auto">
            <table className="min-w-full divide-y divide-line text-left">
              <thead className="bg-white/60">
                <tr className="font-mono text-[11px] uppercase text-muted">
                  <th className="px-4 py-3">Data e hora</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Tamanho</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Usuario</th>
                  <th className="px-4 py-3 text-right">Acoes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {backups.map((backup) => (
                  <tr key={backup.id} className="transition hover:bg-white/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-graphite">{dateTimeLabel(backup.completedAt ?? backup.createdAt)}</p>
                      <p className="font-mono text-[11px] text-muted">{backup.filename}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs uppercase text-muted">{typeLabel(backup.type)}</td>
                    <td className="px-4 py-3 font-mono text-xs text-graphite">{formatBytes(backup.size)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone(backup.status)}>{backup.status}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-sm font-semibold text-graphite">{backup.user?.name ?? "Sistema"}</p>
                      <p className="font-mono text-[11px] text-muted">{backup.user?.email ?? "automatico"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={backup.status !== "SUCESSO"}
                          onClick={() => void downloadApiFile(`/api/backups/${backup.id}/download`, backup.filename)}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={backup.status !== "SUCESSO"}
                          onClick={() => {
                            setRestoreTarget(backup);
                            setRestoreConfirm("");
                          }}
                        >
                          <RotateCcw className="h-4 w-4" />
                        </Button>
                        <Button variant="danger" size="sm" onClick={() => setDeleteTarget(backup)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Dialog open={Boolean(restoreTarget)} title="Restaurar backup" onClose={() => setRestoreTarget(null)}>
        <div className="space-y-4">
          <div className="rounded-md border border-amber/30 bg-amber/10 p-4 text-sm text-graphite">
            A restauracao substituira os dados atuais do sistema. Deseja continuar?
          </div>
          <p className="font-mono text-xs text-muted">
            Backup selecionado: <span className="text-graphite">{restoreTarget?.filename}</span>
          </p>
          <Field label="Confirmacao obrigatoria">
            <Input
              value={restoreConfirm}
              onChange={(event) => setRestoreConfirm(event.target.value)}
              placeholder="digite RESTAURAR"
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRestoreTarget(null)}>Cancelar</Button>
            <Button variant="danger" onClick={restoreBackup} disabled={actionLoading || restoreConfirm !== "RESTAURAR"}>
              <RotateCcw className="h-4 w-4" />
              Restaurar
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} title="Excluir backup" onClose={() => setDeleteTarget(null)}>
        <div className="space-y-4">
          <p className="text-sm text-muted">O arquivo sera removido do historico e do diretorio protegido.</p>
          <p className="font-mono text-xs text-graphite">{deleteTarget?.filename}</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancelar</Button>
            <Button variant="danger" onClick={deleteBackup} disabled={actionLoading}>
              <Trash2 className="h-4 w-4" />
              Excluir
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
