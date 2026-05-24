import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRightLeft, Edit3, FileText, FileUp, History, Image, QrCode, Save, Trash2, Wrench } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { Field, Input, Textarea } from "../components/ui/Field";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { api, currency, dateLabel, uploadAssetFiles } from "../lib/api";
import type { Asset, Department } from "../types";

const emptyEdit = {
  code: "",
  name: "",
  category: "Informatica",
  departmentId: "",
  description: "",
  conservation: "BOM",
  status: "ATIVO",
  value: "0",
  acquisitionDate: "",
  serialNumber: "",
  supplier: "",
  location: "",
  notes: ""
};

function toDateInput(value?: string | null) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

function statusTone(status: string) {
  if (status === "ATIVO") return "success";
  if (status === "MANUTENCAO") return "warning";
  if (status === "BAIXADO") return "danger";
  return "neutral";
}

export function AssetDetailPage() {
  const { id } = useParams();
  const [asset, setAsset] = useState<Asset | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [tab, setTab] = useState("resumo");
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState(emptyEdit);
  const [retiring, setRetiring] = useState(false);
  const [retireReason, setRetireReason] = useState("Baixa patrimonial");
  const [message, setMessage] = useState("");

  const load = async () => {
    if (!id) return;
    const response = await api<{ data: Asset }>(`/api/assets/${id}`);
    setAsset(response.data);
  };

  useEffect(() => {
    void load();
    void api<{ data: Department[] }>("/api/departments").then((response) => setDepartments(response.data));
  }, [id]);

  const imageFiles = useMemo(() => (asset?.files ?? []).filter((file) => file.mimeType.startsWith("image/")), [asset]);
  const documentFiles = useMemo(() => (asset?.files ?? []).filter((file) => !file.mimeType.startsWith("image/")), [asset]);
  const coverImage = imageFiles[0]?.url;

  const startEdit = () => {
    if (!asset) return;
    setEditForm({
      code: asset.code,
      name: asset.name,
      category: asset.category,
      departmentId: asset.departmentId,
      description: asset.description ?? "",
      conservation: asset.conservation,
      status: asset.status,
      value: String(asset.value),
      acquisitionDate: toDateInput(asset.acquisitionDate),
      serialNumber: asset.serialNumber ?? "",
      supplier: asset.supplier ?? "",
      location: asset.location ?? "",
      notes: asset.notes ?? ""
    });
    setEditing(true);
  };

  const update = (key: keyof typeof emptyEdit, value: string) => setEditForm((current) => ({ ...current, [key]: value }));

  const submitEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!asset) return;
    const response = await api<{ data: Asset }>(`/api/assets/${asset.id}`, {
      method: "PUT",
      json: { ...editForm, value: Number(editForm.value) }
    });
    setAsset(response.data);
    setEditing(false);
    setMessage("Bem atualizado.");
  };

  const retireAsset = async () => {
    if (!asset) return;
    await api(`/api/assets/${asset.id}`, { method: "DELETE", json: { reason: retireReason } });
    setRetiring(false);
    setMessage("Baixa patrimonial registrada.");
    await load();
  };

  const onUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    if (!asset || !event.target.files?.length) return;
    await uploadAssetFiles(asset.id, event.target.files);
    event.target.value = "";
    setMessage("Arquivos anexados.");
    await load();
  };

  if (!asset) {
    return (
      <Panel className="p-6">
        <Skeleton lines={6} />
      </Panel>
    );
  }

  const tabs = [
    { label: "Resumo", value: "resumo" },
    { label: `Arquivos (${asset.files?.length ?? 0})`, value: "arquivos" },
    { label: "Histórico", value: "historico" },
    { label: "Manutenções", value: "manutencoes" }
  ];

  return (
    <>
      <SectionHeader
        title={asset.name}
        eyebrow={asset.code}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={startEdit}>
              <Edit3 className="h-4 w-4" />
              Editar
            </Button>
            <Link to={`/app/qrcodes?assetId=${asset.id}`}>
              <Button variant="secondary" size="sm">
                <QrCode className="h-4 w-4" />
                QR
              </Button>
            </Link>
            <Link to={`/app/transferencias?assetId=${asset.id}`}>
              <Button variant="secondary" size="sm" disabled={asset.status === "BAIXADO"}>
                <ArrowRightLeft className="h-4 w-4" />
                Transferir
              </Button>
            </Link>
            <Button variant="danger" size="sm" disabled={asset.status === "BAIXADO"} onClick={() => setRetiring(true)}>
              <Trash2 className="h-4 w-4" />
              Baixar
            </Button>
            <Link to="/app/bens">
              <Button variant="secondary" size="sm">
                <ArrowLeft className="h-4 w-4" />
                Voltar
              </Button>
            </Link>
          </div>
        }
      />
      {message ? <p className="mb-4 rounded-md border border-civic/20 bg-civic/10 p-3 text-sm text-civic">{message}</p> : null}
      <div className="grid gap-4 xl:grid-cols-[360px_1fr]">
        <Panel className="p-5">
          <div className="mb-5 aspect-[4/3] overflow-hidden rounded-md border border-line bg-[#eef7f4]">
            {coverImage ? (
              <img src={coverImage} alt={`Foto de ${asset.name}`} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center rounded-md border border-dashed border-civic/30 text-civic">
                <Image className="h-12 w-12" />
              </div>
            )}
          </div>
          {imageFiles.length > 1 ? (
            <div className="mb-5 grid grid-cols-4 gap-2">
              {imageFiles.slice(0, 8).map((file) => (
                <a key={file.id} href={file.url} target="_blank" className="aspect-square overflow-hidden rounded-md border border-line bg-white">
                  <img src={file.url} alt={file.filename} className="h-full w-full object-cover" />
                </a>
              ))}
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Badge tone={statusTone(asset.status)}>{asset.status}</Badge>
            <Badge>{asset.conservation}</Badge>
            <Badge>{asset.category}</Badge>
          </div>
          <dl className="mt-5 space-y-3 text-sm">
            <InfoRow label="Departamento" value={asset.department.name} />
            <InfoRow label="Valor" value={currency(asset.value)} />
            <InfoRow label="Série" value={asset.serialNumber ?? "-"} />
            <InfoRow label="Fornecedor" value={asset.supplier ?? "-"} />
          </dl>
          <label className="mt-5 block">
            <input className="hidden" type="file" multiple onChange={onUpload} />
            <span className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md border border-line bg-white/80 font-mono text-xs font-semibold uppercase text-graphite transition hover:border-civic hover:text-civic">
              <FileUp className="h-4 w-4" />
              Upload fotos/documentos
            </span>
          </label>
        </Panel>

        <Panel className="p-5">
          <div className="mb-5 max-w-xs">
            <CustomSelect value={tab} onChange={setTab} options={tabs} />
          </div>

          {tab === "resumo" ? (
            <div>
              <p className="text-muted">{asset.description || "Sem descrição informada."}</p>
              <div className="mt-6 grid gap-3 md:grid-cols-2">
                <Info label="Fornecedor" value={asset.supplier ?? "-"} />
                <Info label="Localização" value={asset.location ?? "-"} />
                <Info label="Aquisição" value={dateLabel(asset.acquisitionDate)} />
                <Info label="Observações" value={asset.notes ?? "-"} />
              </div>
            </div>
          ) : null}

          {tab === "arquivos" ? (
            <div className="space-y-5">
              <div>
                <h2 className="mb-3 text-lg font-semibold">Galeria de fotos</h2>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {imageFiles.map((file) => (
                    <a key={file.id} href={file.url} target="_blank" className="overflow-hidden rounded-md border border-line bg-white/70 transition hover:border-civic">
                      <img src={file.url} alt={file.filename} className="aspect-video w-full object-cover" />
                      <div className="p-3">
                        <p className="truncate font-semibold">{file.filename}</p>
                        <p className="font-mono text-xs uppercase text-muted">{(file.size / 1024).toFixed(1)} KB</p>
                      </div>
                    </a>
                  ))}
                </div>
                {imageFiles.length === 0 ? <p className="text-muted">Nenhuma foto anexada.</p> : null}
              </div>
              <div>
                <h2 className="mb-3 text-lg font-semibold">Documentos</h2>
                <div className="grid gap-3">
                  {documentFiles.map((file) => (
                    <a key={file.id} href={file.url} target="_blank" className="rounded-md border border-line bg-white/70 p-3 transition hover:border-civic">
                      <div className="flex items-center gap-3">
                        <FileText className="h-5 w-5 text-civic" />
                        <div>
                          <p className="font-semibold">{file.filename}</p>
                          <p className="font-mono text-xs uppercase text-muted">
                            {file.mimeType} · {(file.size / 1024).toFixed(1)} KB
                          </p>
                        </div>
                      </div>
                    </a>
                  ))}
                </div>
                {documentFiles.length === 0 ? <p className="text-muted">Nenhum documento anexado.</p> : null}
              </div>
            </div>
          ) : null}

          {tab === "historico" ? (
            <div className="space-y-3">
              {(asset.movements ?? []).map((movement) => (
                <div key={movement.id} className="rounded-md border border-line bg-white/70 p-3">
                  <History className="mb-2 h-4 w-4 text-civic" />
                  <p className="font-semibold">{movement.reason}</p>
                  <p className="mt-1 text-sm text-muted">
                    {movement.fromDepartment?.name ?? "Origem inicial"} → {movement.toDepartment?.name ?? "sem destino"}
                  </p>
                  <p className="mt-2 font-mono text-xs uppercase text-muted">{dateLabel(movement.createdAt)}</p>
                </div>
              ))}
            </div>
          ) : null}

          {tab === "manutencoes" ? (
            <div className="space-y-3">
              {(asset.maintenances ?? []).map((maintenance) => (
                <div key={maintenance.id} className="rounded-md border border-line bg-white/70 p-3">
                  <Wrench className="mb-2 h-4 w-4 text-amber" />
                  <p className="font-semibold">{maintenance.type}</p>
                  <p className="mt-1 text-sm text-muted">{maintenance.description}</p>
                  <p className="mt-2 font-mono text-xs uppercase text-muted">
                    {maintenance.urgency} · {maintenance.status} · {currency(maintenance.cost)}
                  </p>
                </div>
              ))}
              {asset.maintenances?.length === 0 ? <p className="text-muted">Nenhuma manutenção vinculada.</p> : null}
            </div>
          ) : null}
        </Panel>
      </div>

      <Dialog open={editing} title={`Editar bem · ${asset.code}`} onClose={() => setEditing(false)}>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={submitEdit}>
          <Field label="Código patrimonial">
            <Input value={editForm.code} onChange={(event) => update("code", event.target.value)} />
          </Field>
          <Field label="Nome do bem">
            <Input required value={editForm.name} onChange={(event) => update("name", event.target.value)} />
          </Field>
          <Field label="Categoria">
            <CustomSelect value={editForm.category} onChange={(value) => update("category", value)} options={["Informatica", "Mobiliario", "Audio e Video", "Arquivo", "Veiculos", "Outros"].map((value) => ({ label: value, value }))} />
          </Field>
          <Field label="Departamento">
            <CustomSelect value={editForm.departmentId} onChange={(value) => update("departmentId", value)} options={departments.map((department) => ({ label: department.name, value: department.id }))} />
          </Field>
          <Field label="Conservação">
            <CustomSelect value={editForm.conservation} onChange={(value) => update("conservation", value)} options={["OTIMO", "BOM", "REGULAR", "RUIM"].map((value) => ({ label: value, value }))} />
          </Field>
          <Field label="Status">
            <CustomSelect value={editForm.status} onChange={(value) => update("status", value)} options={["ATIVO", "MANUTENCAO", "TRANSFERIDO", "BAIXADO"].map((value) => ({ label: value, value }))} />
          </Field>
          <Field label="Valor">
            <Input type="number" min="0" step="0.01" value={editForm.value} onChange={(event) => update("value", event.target.value)} />
          </Field>
          <Field label="Aquisição">
            <Input type="date" value={editForm.acquisitionDate} onChange={(event) => update("acquisitionDate", event.target.value)} />
          </Field>
          <Field label="Número de série">
            <Input value={editForm.serialNumber} onChange={(event) => update("serialNumber", event.target.value)} />
          </Field>
          <Field label="Fornecedor">
            <Input value={editForm.supplier} onChange={(event) => update("supplier", event.target.value)} />
          </Field>
          <Field label="Localização">
            <Input value={editForm.location} onChange={(event) => update("location", event.target.value)} />
          </Field>
          <Field label="Observações">
            <Input value={editForm.notes} onChange={(event) => update("notes", event.target.value)} />
          </Field>
          <Field label="Descrição" className="md:col-span-2">
            <Textarea value={editForm.description} onChange={(event) => update("description", event.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <Button>
              <Save className="h-4 w-4" />
              Salvar bem
            </Button>
            <Button type="button" variant="secondary" onClick={() => setEditing(false)}>
              Cancelar
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={retiring} title="Baixa patrimonial" onClose={() => setRetiring(false)}>
        <div className="space-y-4">
          <p className="text-muted">A baixa altera o status do bem e registra a movimentação definitiva no histórico patrimonial.</p>
          <Field label="Motivo">
            <Textarea value={retireReason} onChange={(event) => setRetireReason(event.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={retireAsset}>
              <Trash2 className="h-4 w-4" />
              Confirmar baixa
            </Button>
            <Button variant="secondary" onClick={() => setRetiring(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-line bg-white/68 p-3">
      <p className="font-mono text-[11px] uppercase text-muted">{label}</p>
      <p className="mt-1 font-medium">{value}</p>
    </div>
  );
}
