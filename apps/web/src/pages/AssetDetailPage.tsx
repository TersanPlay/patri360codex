import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import { clsx } from "clsx";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  AlertTriangle,
  BookOpen,
  Boxes,
  CalendarDays,
  ClipboardCheck,
  Edit3,
  Eye,
  FileBadge2,
  FileQuestion,
  FileText,
  FileUp,
  History,
  Image,
  LucideIcon,
  MapPin,
  QrCode,
  ReceiptText,
  Save,
  ShieldCheck,
  Star,
  Trash2,
  UserCircle,
  Wrench
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { Field, Input, Textarea } from "../components/ui/Field";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { api, currency, dateLabel, downloadApiFile, uploadAssetFiles } from "../lib/api";
import type { Asset, AssetCategory, AssetFile, Department, Movement } from "../types";

type AssetTab = "detalhes" | "historico" | "arquivos";

const emptyEdit = {
  code: "",
  name: "",
  categoryId: "",
  category: "",
  departmentId: "",
  description: "",
  conservation: "BOM",
  status: "ATIVO",
  value: "0",
  acquisitionDate: "",
  serialNumber: "",
  supplier: "",
  brand: "",
  model: "",
  responsible: "",
  location: "",
  notes: ""
};

const assetStatusOptions = ["ATIVO", "MANUTENCAO", "TRANSFERIDO", "BAIXADO"];

const conservationOptions = [
  { value: "NOVO", label: "Novo", description: "Sem uso, em perfeitas condicoes." },
  { value: "EXCELENTE", label: "Excelente", description: "Usado, mas sem sinais significativos de desgaste." },
  { value: "OTIMO", label: "Otimo", description: "Pequenas marcas de uso, funcionamento perfeito." },
  { value: "BOM", label: "Bom", description: "Desgaste normal pelo uso, sem comprometer a funcionalidade." },
  { value: "REGULAR", label: "Regular", description: "Apresenta desgaste visivel ou pequenos defeitos, mas ainda pode ser utilizado." },
  { value: "RUIM", label: "Ruim", description: "Desgaste acentuado, funcionamento comprometido ou necessidade de reparos." },
  { value: "PESSIMO", label: "Pessimo", description: "Em condicoes precarias, proximo da inutilizacao." },
  { value: "INSERVIVEL", label: "Inservivel", description: "Sem condicoes de uso, geralmente destinado a descarte ou baixa patrimonial." }
];

const archiveCategories = [
  {
    key: "fotos",
    categoryCode: "FOTO",
    label: "Fotos do Bem",
    description: "Registro visual do estado e identificação do bem",
    icon: Image,
    className: "border-civic/30 bg-civic/5 text-civic",
    matches: (file: AssetFile) => file.category === "FOTO" || file.mimeType.startsWith("image/")
  },
  {
    key: "nota-fiscal",
    categoryCode: "NOTA_FISCAL",
    label: "Nota Fiscal",
    description: "Documento fiscal de aquisição",
    icon: ReceiptText,
    className: "border-[#2563eb]/30 bg-[#2563eb]/5 text-[#2563eb]",
    matches: (file: AssetFile) => file.category === "NOTA_FISCAL" || /nota|fiscal|nf/i.test(file.filename)
  },
  {
    key: "termo",
    categoryCode: "TERMO_RESPONSABILIDADE",
    label: "Termo de Responsabilidade",
    description: "Termo assinado pelo responsável",
    icon: ShieldCheck,
    className: "border-[#16a34a]/30 bg-[#16a34a]/5 text-[#16a34a]",
    matches: (file: AssetFile) => file.category === "TERMO_RESPONSABILIDADE" || /termo|respons/i.test(file.filename)
  },
  {
    key: "manual",
    categoryCode: "MANUAL",
    label: "Manual do Produto",
    description: "Manual de instruções do fabricante",
    icon: BookOpen,
    className: "border-[#8b5cf6]/30 bg-[#8b5cf6]/5 text-[#7c3aed]",
    matches: (file: AssetFile) => file.category === "MANUAL" || /manual|instru/i.test(file.filename)
  },
  {
    key: "garantia",
    categoryCode: "GARANTIA",
    label: "Certificado de Garantia",
    description: "Documento de garantia do produto",
    icon: ClipboardCheck,
    className: "border-amber/35 bg-amber/5 text-amber",
    matches: (file: AssetFile) => file.category === "GARANTIA" || /garantia|certificado/i.test(file.filename)
  },
  {
    key: "laudo",
    categoryCode: "LAUDO_TECNICO",
    label: "Laudo Técnico",
    description: "Avaliação técnica ou vistoria",
    icon: FileBadge2,
    className: "border-danger/30 bg-danger/5 text-danger",
    matches: (file: AssetFile) => file.category === "LAUDO_TECNICO" || /laudo|vistoria|tecnico|técnico/i.test(file.filename)
  },
  {
    key: "outros",
    categoryCode: "OUTROS",
    label: "Outros Arquivos",
    description: "Arquivos adicionais",
    icon: FileQuestion,
    className: "border-line bg-white/70 text-muted",
    matches: () => false
  }
] satisfies Array<{
  key: string;
  label: string;
  description: string;
  icon: LucideIcon;
  className: string;
  categoryCode: string;
  matches: (file: AssetFile) => boolean;
}>;

function toDateInput(value?: string | null) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

function textOrNull(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function assetCategoryLabel(asset: Asset) {
  return asset.categoryRef ? `${asset.categoryRef.code} - ${asset.categoryRef.name}` : asset.category;
}

function requiredField(value: string, label: string) {
  const trimmed = value.trim();
  if (!trimmed) throw new Error(`${label} e obrigatorio.`);
  return trimmed;
}

function statusTone(status: string) {
  if (status === "ATIVO") return "success";
  if (status === "MANUTENCAO") return "warning";
  if (status === "BAIXADO") return "danger";
  return "neutral";
}

function formatFileSize(size: number) {
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function fileTypeLabel(file: AssetFile) {
  const extension = file.filename.split(".").pop()?.toUpperCase();
  if (extension && extension.length <= 5) return extension;
  if (file.mimeType.includes("pdf")) return "PDF";
  if (file.mimeType.startsWith("image/")) return "Imagem";
  return "Arquivo";
}

function dateTimeLabel(value?: string | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function movementMeta(type: string) {
  const normalized = type.toUpperCase();
  if (normalized === "CADASTRO") {
    return {
      label: "Cadastro inicial",
      icon: Boxes,
      className: "border-civic/30 bg-civic/10 text-civic"
    };
  }
  if (normalized === "TRANSFERENCIA" || normalized === "TRANSFERÊNCIA") {
    return {
      label: "Transferência",
      icon: ArrowRightLeft,
      className: "border-[#2563eb]/30 bg-[#2563eb]/10 text-[#2563eb]"
    };
  }
  if (normalized === "BAIXA") {
    return {
      label: "Baixa patrimonial",
      icon: Trash2,
      className: "border-danger/30 bg-danger/10 text-danger"
    };
  }
  return {
    label: "Movimentação registrada",
    icon: History,
    className: "border-line bg-white text-muted"
  };
}

function movementOrigin(movement: Movement) {
  return movement.fromDepartment?.name ?? "Origem inicial";
}

function movementDestination(movement: Movement) {
  return movement.toDepartment?.name ?? (movement.type === "BAIXA" ? "Baixa patrimonial" : "Sem destino informado");
}

export function AssetDetailPage() {
  const { id } = useParams();
  const [asset, setAsset] = useState<Asset | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [categories, setCategories] = useState<AssetCategory[]>([]);
  const [tab, setTab] = useState<AssetTab>("detalhes");
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState(emptyEdit);
  const [editError, setEditError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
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
    void Promise.all([
      api<{ data: Department[] }>("/api/departments"),
      api<{ data: AssetCategory[] }>("/api/categories?active=true")
    ]).then(([departmentResponse, categoryResponse]) => {
      setDepartments(departmentResponse.data);
      setCategories(categoryResponse.data);
    });
  }, [id]);

  const imageFiles = useMemo(() => (asset?.files ?? []).filter((file) => file.mimeType.startsWith("image/")), [asset]);
  const coverFile = imageFiles.find((file) => file.isPrimary) ?? imageFiles[0];
  const coverImage = coverFile?.url;
  const fileCount = asset?.files?.length ?? 0;

  const categorizedFiles = useMemo(() => {
    const categories = archiveCategories.map((category) => ({ ...category, files: [] as AssetFile[] }));
    const otherCategory = categories.find((category) => category.key === "outros")!;

    for (const file of asset?.files ?? []) {
      const target = categories.find((category) => category.key !== "outros" && category.matches(file)) ?? otherCategory;
      target.files.push(file);
    }

    return categories;
  }, [asset?.files]);

  const categoryOptions = useMemo(() => {
    const options = categories.map((category) => ({ label: `${category.code} - ${category.name}`, value: category.id }));
    if (asset?.categoryRef && !categories.some((category) => category.id === asset.categoryRef?.id)) {
      options.unshift({ label: `Inativa - ${asset.categoryRef.code} - ${asset.categoryRef.name}`, value: asset.categoryRef.id });
    }
    if (editForm.category && !editForm.categoryId) {
      return [{ label: `Legado - ${editForm.category}`, value: `legacy:${editForm.category}` }, ...options];
    }
    return options;
  }, [asset?.categoryRef, categories, editForm.category, editForm.categoryId]);
  const categorySelectValue = editForm.categoryId || (editForm.category ? `legacy:${editForm.category}` : "");

  const selectedConservation = conservationOptions.find((option) => option.value === editForm.conservation);

  const startEdit = () => {
    if (!asset) return;
    setEditError("");
    setMessage("");
    setEditForm({
      code: asset.code,
      name: asset.name,
      categoryId: asset.categoryId ?? asset.categoryRef?.id ?? "",
      category: asset.category,
      departmentId: asset.departmentId,
      description: asset.description ?? "",
      conservation: asset.conservation,
      status: asset.status,
      value: String(asset.value),
      acquisitionDate: toDateInput(asset.acquisitionDate),
      serialNumber: asset.serialNumber ?? "",
      supplier: asset.supplier ?? "",
      brand: asset.brand ?? "",
      model: asset.model ?? "",
      responsible: asset.responsible ?? "",
      location: asset.location ?? "",
      notes: asset.notes ?? ""
    });
    setEditing(true);
  };

  const update = (key: keyof typeof emptyEdit, value: string) => setEditForm((current) => ({ ...current, [key]: value }));

  const buildEditPayload = () => {
    const valueText = editForm.value.trim();
    const assetValue = valueText === "" ? Number.NaN : Number(valueText);
    if (!Number.isFinite(assetValue) || assetValue < 0) {
      throw new Error("Informe um valor patrimonial valido.");
    }

    return {
      code: requiredField(editForm.code, "Código patrimonial"),
      name: requiredField(editForm.name, "Nome do bem"),
      ...(editForm.categoryId
        ? { categoryId: requiredField(editForm.categoryId, "Categoria") }
        : { categoryId: null, category: requiredField(editForm.category, "Categoria") }),
      departmentId: requiredField(editForm.departmentId, "Departamento"),
      description: textOrNull(editForm.description),
      conservation: requiredField(editForm.conservation, "Conservacao"),
      status: requiredField(editForm.status, "Status"),
      value: assetValue,
      acquisitionDate: editForm.acquisitionDate || null,
      serialNumber: textOrNull(editForm.serialNumber),
      supplier: textOrNull(editForm.supplier),
      brand: textOrNull(editForm.brand),
      model: textOrNull(editForm.model),
      responsible: textOrNull(editForm.responsible),
      location: textOrNull(editForm.location),
      notes: textOrNull(editForm.notes)
    };
  };

  const submitEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!asset) return;
    setEditError("");
    setSavingEdit(true);
    try {
      const response = await api<{ data: Asset }>(`/api/assets/${asset.id}`, {
        method: "PUT",
        json: buildEditPayload()
      });
      setAsset(response.data);
      setEditing(false);
      setMessage("Bem atualizado.");
    } catch (error) {
      setEditError(error instanceof Error ? error.message : "Não foi possível atualizar o bem.");
    } finally {
      setSavingEdit(false);
    }
  };

  const retireAsset = async () => {
    if (!asset) return;
    await api(`/api/assets/${asset.id}`, { method: "DELETE", json: { reason: retireReason } });
    setRetiring(false);
    setMessage("Baixa patrimonial registrada.");
    await load();
  };

  const onUpload = async (event: ChangeEvent<HTMLInputElement>, category?: string) => {
    if (!asset || !event.target.files?.length) return;
    const categories = category ? Array.from(event.target.files).map(() => category) : undefined;
    await uploadAssetFiles(asset.id, event.target.files, categories);
    event.target.value = "";
    setMessage("Arquivos anexados.");
    await load();
  };

  const setPrimaryPhoto = async (fileId: string) => {
    if (!asset) return;
    const response = await api<{ data: Asset }>(`/api/assets/${asset.id}/files/${fileId}/primary`, { method: "POST" });
    setAsset(response.data);
    setMessage("Foto principal atualizada.");
  };

  if (!asset) {
    return (
      <Panel className="p-6">
        <Skeleton lines={6} />
      </Panel>
    );
  }

  const tabs: Array<{ label: string; value: AssetTab; icon: LucideIcon; count?: number }> = [
    { label: "Detalhes", value: "detalhes", icon: Boxes },
    { label: "Histórico", value: "historico", icon: History, count: asset.movements?.length ?? 0 },
    { label: "Arquivos", value: "arquivos", icon: FileText, count: fileCount }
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
          <div className="relative mb-5 aspect-[4/3] overflow-hidden rounded-md border border-line bg-[#eef7f4]">
            {coverImage ? (
              <>
                <img src={coverImage} alt={`Foto de ${asset.name}`} className="h-full w-full object-cover" />
                {coverFile ? (
                  <button
                    type="button"
                    onClick={() => void setPrimaryPhoto(coverFile.id)}
                    disabled={coverFile.isPrimary}
                    title={coverFile.isPrimary ? "Foto principal" : "Definir como foto principal"}
                    className={clsx(
                      "absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-md border bg-[#fdfdfd]/95 shadow-sm backdrop-blur transition",
                      coverFile.isPrimary
                        ? "border-civic text-civic"
                        : "border-line text-muted hover:border-civic hover:text-civic"
                    )}
                    aria-label={coverFile.isPrimary ? "Foto principal" : "Definir como foto principal"}
                  >
                    <Star className={clsx("h-4 w-4", coverFile.isPrimary && "fill-current")} />
                  </button>
                ) : null}
              </>
            ) : (
              <div className="flex h-full items-center justify-center rounded-md border border-dashed border-civic/30 text-civic">
                <Image className="h-12 w-12" />
              </div>
            )}
          </div>
          {imageFiles.length > 1 ? (
            <div className="mb-5 grid grid-cols-4 gap-2">
              {imageFiles.slice(0, 8).map((file) => (
                <div
                  key={file.id}
                  className={clsx(
                    "group relative aspect-square overflow-hidden rounded-md border bg-white",
                    file.isPrimary ? "border-civic ring-1 ring-civic/35" : "border-line"
                  )}
                >
                  <a href={file.url} target="_blank" className="block h-full w-full">
                    <img src={file.url} alt={file.filename} className="h-full w-full object-cover" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void setPrimaryPhoto(file.id)}
                    disabled={file.isPrimary}
                    title={file.isPrimary ? "Foto principal" : "Definir como principal"}
                    className={clsx(
                      "absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-md border bg-[#fdfdfd]/95 shadow-sm transition",
                      file.isPrimary
                        ? "border-civic text-civic"
                        : "border-line text-muted opacity-90 hover:border-civic hover:text-civic sm:opacity-0 sm:group-hover:opacity-100"
                    )}
                    aria-label={file.isPrimary ? "Foto principal" : "Definir como principal"}
                  >
                    <Star className={clsx("h-3.5 w-3.5", file.isPrimary && "fill-current")} />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Badge tone={statusTone(asset.status)}>{asset.status}</Badge>
            <Badge>{asset.conservation}</Badge>
            <Badge>{assetCategoryLabel(asset)}</Badge>
          </div>
          <dl className="mt-5 space-y-3 border-t border-dashed border-line pt-5 text-sm">
            <InfoRow label="Departamento" value={asset.department.name} />
            <InfoRow label="Valor" value={currency(asset.value)} />
            <InfoRow label="Série" value={asset.serialNumber ?? "-"} />
            <InfoRow label="Fornecedor" value={asset.supplier ?? "-"} />
            <InfoRow label="Responsável" value={asset.responsible ?? "-"} />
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
          <div className="mb-6 grid gap-2 rounded-md border border-line bg-[#f4f7f6] p-1 sm:grid-cols-3">
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setTab(item.value)}
                  className={clsx(
                    "flex h-12 items-center justify-center gap-2 rounded-md px-3 font-mono text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-civic/15",
                    active ? "bg-white text-civic shadow-tight" : "text-muted hover:bg-white/70 hover:text-graphite"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                  {typeof item.count === "number" ? (
                    <span className={clsx("rounded-full px-2 py-0.5 text-[11px]", active ? "bg-civic/10 text-civic" : "bg-white text-muted")}>
                      {item.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {tab === "detalhes" ? (
            <div className="space-y-7">
              <section>
                <h2 className="text-xl font-semibold">Especificações técnicas</h2>
                <div className="mt-5 grid gap-x-10 gap-y-5 md:grid-cols-2">
                  <Spec label="Marca" value={asset.brand ?? "-"} />
                  <Spec label="Modelo" value={asset.model ?? "-"} />
                  <Spec label="Fornecedor" value={asset.supplier ?? "-"} />
                  <Spec label="Categoria" value={assetCategoryLabel(asset)} />
                  <Spec label="Número de série" value={asset.serialNumber ?? "-"} />
                  <Spec label="Número do patrimônio" value={asset.code} />
                  <Spec label="Conservação" value={asset.conservation} />
                  <Spec label="Status" value={asset.status} />
                  <Spec label="Departamento atual" value={asset.department.name} />
                  <Spec label="Responsável" value={asset.responsible ?? "-"} />
                  <Spec label="Localização" value={asset.location ?? "-"} />
                  <Spec label="Aquisição" value={dateLabel(asset.acquisitionDate)} />
                  <Spec label="Valor patrimonial" value={currency(asset.value)} />
                </div>
              </section>

              <section>
                <h2 className="text-xl font-semibold">Observações</h2>
                <div className="mt-4 rounded-md border border-line bg-white/70 p-4 text-sm leading-7 text-graphite">
                  {asset.description || asset.notes || "Sem observações informadas para este bem."}
                </div>
              </section>

              <section>
                <h2 className="text-xl font-semibold">QR Code do Bem</h2>
                <div className="mt-4 flex flex-col gap-4 rounded-md border border-line bg-white/70 p-4 sm:flex-row sm:items-center">
                  <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-md border border-line bg-paper text-muted">
                    <QrCode className="h-12 w-12" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold">Código QR para acesso móvel</h3>
                    <p className="mt-1 text-sm leading-6 text-muted">
                      Use este código para acessar rapidamente as informações deste bem durante conferências e inventários.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link to={`/app/qrcodes?assetId=${asset.id}`}>
                        <Button size="sm">
                          Gerar QR Code
                        </Button>
                      </Link>
                      <Link to={`/app/qrcodes?assetId=${asset.id}`}>
                        <Button size="sm" variant="secondary">
                          Imprimir etiqueta
                        </Button>
                      </Link>
                    </div>
                  </div>
                </div>
              </section>

              <section>
                <h2 className="text-xl font-semibold">Manutenções vinculadas</h2>
                <div className="mt-4 grid gap-3">
                  {(asset.maintenances ?? []).map((maintenance) => (
                    <div key={maintenance.id} className="rounded-md border border-line bg-white/70 p-3">
                      <div className="flex items-start gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-amber/30 bg-amber/10 text-amber">
                          <Wrench className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="font-semibold">{maintenance.type}</p>
                          <p className="mt-1 text-sm text-muted">{maintenance.description}</p>
                          <p className="mt-2 font-mono text-xs uppercase text-muted">
                            {maintenance.urgency} · {maintenance.status} · {currency(maintenance.cost)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                  {asset.maintenances?.length === 0 ? <p className="text-muted">Nenhuma manutenção vinculada.</p> : null}
                </div>
              </section>
            </div>
          ) : null}

          {tab === "historico" ? (
            <Timeline movements={asset.movements ?? []} />
          ) : null}

          {tab === "arquivos" ? (
            <ArchiveTab categories={categorizedFiles} total={fileCount} onUpload={onUpload} onSetPrimary={setPrimaryPhoto} />
          ) : null}
        </Panel>
      </div>

      <Dialog open={editing} title={`Editar bem · ${asset.code}`} onClose={() => {
        if (savingEdit) return;
        setEditError("");
        setEditing(false);
      }}>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={submitEdit}>
          {editError ? (
            <div className="flex items-start gap-3 rounded-md border border-danger/25 bg-danger/5 p-3 text-sm text-danger md:col-span-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{editError}</span>
            </div>
          ) : null}
          <Field label="Código patrimonial">
            <Input value={editForm.code} onChange={(event) => update("code", event.target.value)} />
          </Field>
          <Field label="Nome do bem">
            <Input required value={editForm.name} onChange={(event) => update("name", event.target.value)} />
          </Field>
          <Field label="Categoria">
            <CustomSelect
              value={categorySelectValue}
              onChange={(value) => {
                if (value.startsWith("legacy:")) {
                  setEditForm((current) => ({ ...current, categoryId: "", category: value.replace(/^legacy:/, "") }));
                  return;
                }
                const selected = categories.find((category) => category.id === value);
                setEditForm((current) => ({ ...current, categoryId: value, category: selected?.name ?? current.category }));
              }}
              options={categoryOptions}
              placeholder={categories.length ? "Selecionar categoria" : "Sem categorias ativas"}
              disabled={categories.length === 0 && !editForm.category}
            />
          </Field>
          <Field label="Departamento">
            <CustomSelect value={editForm.departmentId} onChange={(value) => update("departmentId", value)} options={departments.map((department) => ({ label: department.name, value: department.id }))} />
          </Field>
          <Field label="Conservação">
            <CustomSelect
              value={editForm.conservation}
              onChange={(value) => update("conservation", value)}
              options={conservationOptions.map((option) => ({ label: option.label, value: option.value }))}
            />
            {selectedConservation ? <p className="text-xs leading-5 text-muted">{selectedConservation.description}</p> : null}
          </Field>
          <Field label="Status">
            <CustomSelect value={editForm.status} onChange={(value) => update("status", value)} options={assetStatusOptions.map((value) => ({ label: value, value }))} />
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
          <Field label="Marca">
            <Input value={editForm.brand} onChange={(event) => update("brand", event.target.value)} />
          </Field>
          <Field label="Modelo">
            <Input value={editForm.model} onChange={(event) => update("model", event.target.value)} />
          </Field>
          <Field label="Fornecedor">
            <Input value={editForm.supplier} onChange={(event) => update("supplier", event.target.value)} />
          </Field>
          <Field label="Responsável">
            <Input value={editForm.responsible} onChange={(event) => update("responsible", event.target.value)} />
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
            <Button disabled={savingEdit}>
              <Save className="h-4 w-4" />
              {savingEdit ? "Salvando..." : "Salvar bem"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={savingEdit}
              onClick={() => {
                setEditError("");
                setEditing(false);
              }}
            >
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

function ArchiveTab({
  categories,
  total,
  onUpload,
  onSetPrimary
}: {
  categories: Array<(typeof archiveCategories)[number] & { files: AssetFile[] }>;
  total: number;
  onUpload: (event: ChangeEvent<HTMLInputElement>, category?: string) => void;
  onSetPrimary: (fileId: string) => void;
}) {
  return (
    <section>
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">Arquivos do Bem</h2>
          <p className="mt-1 text-sm text-muted">Fotos e documentos organizados por categoria para melhor controle.</p>
        </div>
        <span className="font-mono text-xs uppercase text-muted">Total: {total} arquivos</span>
      </div>

      <div className="space-y-4">
        {categories.map((category) => {
          const Icon = category.icon;
          return (
            <article key={category.key} className={clsx("rounded-md border p-4", category.className)}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-white/80">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-graphite">{category.label}</h3>
                      <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] text-muted">{category.files.length}</span>
                    </div>
                    <p className="mt-0.5 text-sm text-muted">{category.description}</p>
                  </div>
                </div>
                <label className="shrink-0">
                  <input className="hidden" type="file" multiple onChange={(event) => onUpload(event, category.categoryCode)} />
                  <span className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-line bg-white px-3 font-mono text-xs font-semibold uppercase text-graphite transition hover:border-civic hover:text-civic">
                    <FileUp className="h-4 w-4" />
                    Adicionar
                  </span>
                </label>
              </div>

              <div className="mt-4 space-y-2">
                {category.files.map((file) => (
                  <FileRow key={file.id} file={file} onSetPrimary={onSetPrimary} />
                ))}
                {category.files.length === 0 ? (
                  <div className="flex min-h-24 flex-col items-center justify-center rounded-md border border-dashed border-line bg-white/55 p-4 text-center text-sm text-muted">
                    <FileText className="mb-2 h-7 w-7 text-line" />
                    Nenhum arquivo desta categoria
                  </div>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function FileRow({ file, onSetPrimary }: { file: AssetFile; onSetPrimary: (fileId: string) => void }) {
  const isImage = file.mimeType.startsWith("image/");

  return (
    <div className="flex flex-col gap-3 rounded-md border border-line bg-white/85 p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-paper text-muted">
          <FileText className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate font-semibold text-graphite">{file.filename}</p>
          <p className="mt-1 flex flex-wrap gap-2 font-mono text-[11px] uppercase text-muted">
            <span>{fileTypeLabel(file)}</span>
            <span>·</span>
            <span>{formatFileSize(file.size)}</span>
            <span>·</span>
            <span>Enviado em {dateLabel(file.createdAt)}</span>
          </p>
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        {isImage ? (
          <button
            type="button"
            onClick={() => onSetPrimary(file.id)}
            disabled={file.isPrimary}
            className={clsx(
              "flex h-9 w-9 items-center justify-center rounded-md border bg-white transition",
              file.isPrimary ? "border-civic text-civic" : "border-line text-muted hover:border-civic hover:text-civic"
            )}
            aria-label={file.isPrimary ? "Foto principal" : `Definir ${file.filename} como foto principal`}
            title={file.isPrimary ? "Foto principal" : "Definir como principal"}
          >
            <Star className={clsx("h-4 w-4", file.isPrimary && "fill-current")} />
          </button>
        ) : null}
        <a
          href={file.url}
          target="_blank"
          className="flex h-9 w-9 items-center justify-center rounded-md border border-line bg-white text-civic transition hover:border-civic"
          aria-label={`Visualizar ${file.filename}`}
        >
          <Eye className="h-4 w-4" />
        </a>
        <button
          type="button"
          onClick={() => void downloadApiFile(file.url, file.filename)}
          className="flex h-9 w-9 items-center justify-center rounded-md border border-line bg-white text-[#16a34a] transition hover:border-[#16a34a]"
          aria-label={`Baixar ${file.filename}`}
        >
          <ArrowDownToLine className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function Timeline({ movements }: { movements: Movement[] }) {
  return (
    <section>
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">Histórico de Movimentação</h2>
          <p className="mt-1 text-sm text-muted">Linha do tempo com cadastro, transferências e baixa patrimonial.</p>
        </div>
        <span className="font-mono text-xs uppercase text-muted">{movements.length} registros</span>
      </div>

      {movements.length === 0 ? (
        <div className="rounded-md border border-dashed border-line bg-white/60 p-8 text-center text-muted">
          Nenhuma movimentação registrada para este bem.
        </div>
      ) : (
        <ol className="space-y-4">
          {movements.map((movement, index) => {
            const meta = movementMeta(movement.type);
            const Icon = meta.icon;
            return (
              <li key={movement.id} className="grid gap-3" style={{ gridTemplateColumns: "42px minmax(0, 1fr)" }}>
                <div className="relative flex justify-center">
                  <span className={clsx("z-10 flex h-10 w-10 items-center justify-center rounded-full border", meta.className)}>
                    <Icon className="h-4 w-4" />
                  </span>
                  {index < movements.length - 1 ? <span className="absolute top-10 h-[calc(100%+16px)] w-px bg-line" /> : null}
                </div>
                <article className="rounded-md border border-line bg-white/76 p-4 shadow-tight">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div>
                      <p className="font-semibold text-graphite">{meta.label}</p>
                      <p className="mt-1 text-sm leading-6 text-muted">{movement.reason}</p>
                    </div>
                    <span className="inline-flex w-fit items-center gap-2 rounded-md border border-line bg-paper px-2 py-1 font-mono text-[11px] uppercase text-muted">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {dateTimeLabel(movement.createdAt)}
                    </span>
                  </div>
                  <div className="mt-4">
                    <MovementRoute origin={movementOrigin(movement)} destination={movementDestination(movement)} />
                    <div className="mt-3 flex min-w-0 items-start gap-2 rounded-md border border-line bg-paper px-3 py-2">
                      <UserCircle className="mt-0.5 h-4 w-4 shrink-0 text-civic" />
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] uppercase text-muted">Usuário responsável</p>
                        <p className="truncate text-sm font-semibold text-graphite">{movement.user?.name ?? "Sistema"}</p>
                        {movement.user?.email ? <p className="truncate font-mono text-[11px] text-muted">{movement.user.email}</p> : null}
                      </div>
                    </div>
                  </div>
                  {movement.notes ? (
                    <div className="mt-3 rounded-md border border-line bg-paper p-3 text-sm text-muted">
                      {movement.notes}
                    </div>
                  ) : null}
                </article>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function MovementRoute({ origin, destination }: { origin: string; destination: string }) {
  return (
    <div className="grid gap-3 md:flex md:items-stretch">
      <RoutePoint label="Origem" value={origin} className="md:flex-1" />
      <div className="flex items-center justify-center">
        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-civic/20 bg-civic/10 text-civic">
          <ArrowRight className="h-4 w-4 rotate-90 md:rotate-0" />
        </span>
      </div>
      <RoutePoint label="Destino" value={destination} className="md:flex-1" />
    </div>
  );
}

function RoutePoint({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={clsx("flex min-w-0 items-start gap-2 rounded-md border border-line bg-paper px-3 py-2", className)}>
      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-civic" />
      <div className="min-w-0">
        <p className="font-mono text-[10px] uppercase text-muted">{label}</p>
        <p className="truncate text-sm font-semibold text-graphite">{value}</p>
        <p className="mt-0.5 font-mono text-[10px] uppercase text-muted">Setor/departamento</p>
      </div>
    </div>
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

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-mono text-xs font-semibold uppercase text-muted">{label}</p>
      <p className="mt-1 text-base text-graphite">{value}</p>
    </div>
  );
}
