import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileBadge2,
  FileQuestion,
  FileText,
  FileUp,
  Image,
  ReceiptText,
  ShieldCheck,
  UploadCloud,
  X
} from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Field, Input, Textarea } from "../components/ui/Field";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { api, uploadAssetFiles } from "../lib/api";
import type { Asset, AssetCategory, Department } from "../types";

const steps = ["Identificação", "Localização", "Valores", "Fotos&Docs", "Revisão"];
const maxFileSize = 10 * 1024 * 1024;
const allowedFileText = "PDF, JPG, PNG, DOC (máx. 10MB)";

const conservationOptions = [
  { value: "NOVO", label: "Novo", description: "Sem uso, em perfeitas condições." },
  { value: "EXCELENTE", label: "Excelente", description: "Usado, mas sem sinais significativos de desgaste." },
  { value: "OTIMO", label: "Ótimo", description: "Pequenas marcas de uso, funcionamento perfeito." },
  { value: "BOM", label: "Bom", description: "Desgaste normal pelo uso, sem comprometer a funcionalidade." },
  { value: "REGULAR", label: "Regular", description: "Apresenta desgaste visível ou pequenos defeitos, mas ainda pode ser utilizado." },
  { value: "RUIM", label: "Ruim", description: "Desgaste acentuado, funcionamento comprometido ou necessidade de reparos." },
  { value: "PESSIMO", label: "Péssimo", description: "Em condições precárias, próximo da inutilização." },
  { value: "INSERVIVEL", label: "Inservível", description: "Sem condições de uso, geralmente destinado a descarte ou baixa patrimonial." }
];

const documentCategories = [
  {
    key: "NOTA_FISCAL",
    label: "Nota Fiscal",
    description: "Documento fiscal de aquisição do bem",
    required: true,
    icon: ReceiptText,
    className: "border-[#2563eb]/25 bg-[#2563eb]/5 text-[#2563eb]"
  },
  {
    key: "TERMO_RESPONSABILIDADE",
    label: "Termo de Responsabilidade",
    description: "Termo assinado pelo responsável pelo bem",
    required: true,
    icon: ShieldCheck,
    className: "border-[#16a34a]/25 bg-[#16a34a]/5 text-[#16a34a]"
  },
  {
    key: "MANUAL",
    label: "Manual do Produto",
    description: "Manual de instruções do fabricante",
    required: false,
    icon: BookOpen,
    className: "border-[#8b5cf6]/25 bg-[#8b5cf6]/5 text-[#7c3aed]"
  },
  {
    key: "GARANTIA",
    label: "Certificado de Garantia",
    description: "Documento de garantia do produto",
    required: false,
    icon: ClipboardCheck,
    className: "border-amber/30 bg-amber/5 text-amber"
  },
  {
    key: "LAUDO_TECNICO",
    label: "Laudo Técnico",
    description: "Avaliação técnica ou vistoria do bem",
    required: false,
    icon: FileBadge2,
    className: "border-danger/25 bg-danger/5 text-danger"
  },
  {
    key: "OUTROS",
    label: "Outros Documentos",
    description: "Documentos adicionais relacionados ao bem",
    required: false,
    icon: FileQuestion,
    className: "border-line bg-white/70 text-muted"
  }
] as const;

type DocumentCategory = (typeof documentCategories)[number]["key"];
type DocumentState = Record<DocumentCategory, File | null>;

function createEmptyDocuments(): DocumentState {
  return Object.fromEntries(documentCategories.map((category) => [category.key, null])) as DocumentState;
}

export function AssetWizardPage() {
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [categories, setCategories] = useState<AssetCategory[]>([]);
  const [codePreview, setCodePreview] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [documents, setDocuments] = useState<DocumentState>(() => createEmptyDocuments());
  const [form, setForm] = useState({
    name: "",
    categoryId: "",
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
    notes: ""
  });
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const departmentFromUrl = searchParams.get("departmentId") ?? "";

  useEffect(() => {
    void Promise.all([
      api<{ data: Department[] }>("/api/departments"),
      api<{ data: AssetCategory[] }>("/api/categories?active=true")
    ]).then(([departmentResponse, categoryResponse]) => {
      setDepartments(departmentResponse.data);
      setCategories(categoryResponse.data);
      const exists = departmentResponse.data.some((department) => department.id === departmentFromUrl);
      setForm((current) => ({
        ...current,
        departmentId: current.departmentId || (exists ? departmentFromUrl : departmentResponse.data[0]?.id || ""),
        categoryId: current.categoryId || categoryResponse.data[0]?.id || ""
      }));
    });
  }, [departmentFromUrl]);

  useEffect(() => {
    if (!form.categoryId) {
      setCodePreview("");
      return;
    }
    let cancelled = false;
    void api<{ code: string }>(`/api/categories/${form.categoryId}/next-code`)
      .then((response) => {
        if (!cancelled) setCodePreview(response.code);
      })
      .catch(() => {
        if (!cancelled) setCodePreview("");
      });
    return () => {
      cancelled = true;
    };
  }, [form.categoryId]);

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreview("");
      return;
    }
    const nextPreview = URL.createObjectURL(photoFile);
    setPhotoPreview(nextPreview);
    return () => URL.revokeObjectURL(nextPreview);
  }, [photoFile]);

  const departmentOptions = useMemo(() => departments.map((department) => ({ label: department.name, value: department.id })), [departments]);
  const categoryOptions = useMemo(
    () => categories.map((category) => ({ label: `${category.code} - ${category.name}`, value: category.id })),
    [categories]
  );
  const selectedCategory = categories.find((category) => category.id === form.categoryId);
  const selectedConservation = conservationOptions.find((option) => option.value === form.conservation) ?? conservationOptions[3];
  const requiredPending = documentCategories.filter((category) => category.required && !documents[category.key]);
  const requiredOk = documentCategories.filter((category) => category.required && documents[category.key]).length;
  const optionalAttached = documentCategories.filter((category) => !category.required && documents[category.key]).length;
  const attachedDocuments = documentCategories.filter((category) => documents[category.key]).length;
  const totalAttached = attachedDocuments + (photoFile ? 1 : 0);

  const update = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const readFile = (event: ChangeEvent<HTMLInputElement>, onSelect: (file: File) => void) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > maxFileSize) {
      setError(`O arquivo ${file.name} ultrapassa o limite de 10MB.`);
      return;
    }
    setError("");
    onSelect(file);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const response = await api<{ data: Asset }>("/api/assets", {
        method: "POST",
        json: { ...form, value: Number(form.value) }
      });

      const files: File[] = [];
      const categories: string[] = [];
      if (photoFile) {
        files.push(photoFile);
        categories.push("FOTO");
      }
      documentCategories.forEach((category) => {
        const file = documents[category.key];
        if (file) {
          files.push(file);
          categories.push(category.key);
        }
      });

      if (files.length > 0) {
        await uploadAssetFiles(response.data.id, files, categories);
      }

      navigate(`/app/bens/${response.data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar o bem.");
      setSaving(false);
    }
  };

  return (
    <>
      <SectionHeader
        title="Cadastro wizard de bem"
        eyebrow={`etapa ${step + 1} de ${steps.length}`}
        action={
          <Link to="/app/bens">
            <Button variant="secondary" size="sm">
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </Button>
          </Link>
        }
      />
      <Panel className="p-5">
        <div className="mb-6 grid gap-2 md:grid-cols-5">
          {steps.map((label, index) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(index)}
              className={`rounded-md border px-3 py-3 text-left font-mono text-xs uppercase transition focus:outline-none focus:ring-2 focus:ring-civic/15 ${
                step === index ? "border-civic bg-civic text-white" : "border-line bg-white/70 text-muted hover:border-civic hover:text-graphite"
              }`}
            >
              {index + 1}. {label}
            </button>
          ))}
        </div>

        <form onSubmit={submit}>
          {step === 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Código patrimonial">
                <Input
                  readOnly
                  value={codePreview || "Selecione uma categoria"}
                  className="bg-[#eef7f4] text-civic"
                  aria-label="Código patrimonial gerado automaticamente"
                />
              </Field>
              <Field label="Nome do bem">
                <Input required value={form.name} onChange={(event) => update("name", event.target.value)} />
              </Field>
              <Field label="Categoria">
                <CustomSelect
                  value={form.categoryId}
                  onChange={(value) => update("categoryId", value)}
                  options={categoryOptions}
                  placeholder={categories.length ? "Selecionar categoria" : "Cadastre uma categoria"}
                  disabled={categories.length === 0}
                />
                {selectedCategory ? (
                  <p className="mt-2 rounded-md border border-line bg-white/70 p-3 font-mono text-xs uppercase text-muted">
                    Próximo código: <strong className="text-civic">{codePreview || selectedCategory.nextCode || "calculando..."}</strong>
                  </p>
                ) : (
                  <p className="mt-2 rounded-md border border-amber/30 bg-amber/10 p-3 text-sm text-[#8a4f08]">
                    Crie uma categoria patrimonial em /app/categorias antes de cadastrar bens novos.
                  </p>
                )}
              </Field>
              <Field label="Número de série">
                <Input value={form.serialNumber} onChange={(event) => update("serialNumber", event.target.value)} />
              </Field>
              <Field label="Marca">
                <Input value={form.brand} onChange={(event) => update("brand", event.target.value)} />
              </Field>
              <Field label="Modelo">
                <Input value={form.model} onChange={(event) => update("model", event.target.value)} />
              </Field>
              <Field label="Descrição" className="md:col-span-2">
                <Textarea value={form.description} onChange={(event) => update("description", event.target.value)} />
              </Field>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Departamento">
                <CustomSelect value={form.departmentId} onChange={(value) => update("departmentId", value)} options={departmentOptions} />
              </Field>
              <Field label="Responsável">
                <Input value={form.responsible} onChange={(event) => update("responsible", event.target.value)} placeholder="Nome, cargo ou setor responsável" />
              </Field>
              <Field label="Fornecedor">
                <Input value={form.supplier} onChange={(event) => update("supplier", event.target.value)} />
              </Field>
              <Field label="Conservação">
                <CustomSelect
                  value={form.conservation}
                  onChange={(value) => update("conservation", value)}
                  options={conservationOptions.map((option) => ({ label: option.label, value: option.value }))}
                />
                <p className="mt-2 rounded-md border border-line bg-white/70 p-3 text-sm text-muted">{selectedConservation.description}</p>
              </Field>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Valor">
                <Input type="number" min="0" step="0.01" value={form.value} onChange={(event) => update("value", event.target.value)} />
              </Field>
              <Field label="Data de aquisição">
                <Input type="date" value={form.acquisitionDate} onChange={(event) => update("acquisitionDate", event.target.value)} />
              </Field>
              <Field label="Status">
                <CustomSelect
                  value={form.status}
                  onChange={(value) => update("status", value)}
                  options={["ATIVO", "MANUTENCAO", "TRANSFERIDO", "BAIXADO"].map((value) => ({ label: value, value }))}
                />
              </Field>
              <Field label="Observações">
                <Input value={form.notes} onChange={(event) => update("notes", event.target.value)} />
              </Field>
            </div>
          ) : null}

          {step === 3 ? (
            <FotosDocsStep
              photoFile={photoFile}
              photoPreview={photoPreview}
              documents={documents}
              requiredPending={requiredPending}
              requiredOk={requiredOk}
              optionalAttached={optionalAttached}
              totalAttached={totalAttached}
              attachedDocuments={attachedDocuments}
              onPhotoChange={(event) => readFile(event, setPhotoFile)}
              onRemovePhoto={() => setPhotoFile(null)}
              onDocumentChange={(key, event) => readFile(event, (file) => setDocuments((current) => ({ ...current, [key]: file })))}
              onRemoveDocument={(key) => setDocuments((current) => ({ ...current, [key]: null }))}
            />
          ) : null}

          {step === 4 ? (
            <div className="space-y-4">
              <div className="rounded-md border border-line bg-white/70 p-5">
                <CheckCircle2 className="mb-4 h-8 w-8 text-civic" />
                <h2 className="text-xl font-semibold">{form.name || "Bem sem nome"}</h2>
                <p className="mt-2 text-muted">{form.description || "Sem descrição informada."}</p>
                <dl className="mt-5 grid gap-3 font-mono text-xs uppercase text-muted md:grid-cols-3">
                  <div>Categoria: {selectedCategory ? `${selectedCategory.code} - ${selectedCategory.name}` : "-"}</div>
                  <div>Código previsto: {codePreview || "-"}</div>
                  <div>Conservação: {form.conservation}</div>
                  <div>Status: {form.status}</div>
                  <div>Marca: {form.brand || "-"}</div>
                  <div>Modelo: {form.model || "-"}</div>
                  <div>Responsável: {form.responsible || "-"}</div>
                  <div>Valor: R$ {form.value}</div>
                  <div>Arquivos: {totalAttached}</div>
                  <div>Pendências: {requiredPending.length}</div>
                </dl>
              </div>
              {requiredPending.length > 0 ? (
                <RequiredAlert requiredPending={requiredPending} />
              ) : null}
            </div>
          ) : null}

          {error ? <p className="mt-5 rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger">{error}</p> : null}

          <div className="mt-6 flex justify-between">
            <Button type="button" variant="secondary" disabled={step === 0 || saving} onClick={() => setStep((current) => current - 1)}>
              <ArrowLeft className="h-4 w-4" />
              Anterior
            </Button>
            {step < steps.length - 1 ? (
              <Button type="button" disabled={saving || (step === 0 && !form.categoryId)} onClick={() => setStep((current) => current + 1)}>
                Próximo
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button type="submit" disabled={saving || !form.categoryId}>
                <CheckCircle2 className="h-4 w-4" />
                {saving ? "Salvando..." : "Salvar bem"}
              </Button>
            )}
          </div>
        </form>
      </Panel>
    </>
  );
}

function FotosDocsStep({
  photoFile,
  photoPreview,
  documents,
  requiredPending,
  requiredOk,
  optionalAttached,
  totalAttached,
  attachedDocuments,
  onPhotoChange,
  onRemovePhoto,
  onDocumentChange,
  onRemoveDocument
}: {
  photoFile: File | null;
  photoPreview: string;
  documents: DocumentState;
  requiredPending: typeof documentCategories[number][];
  requiredOk: number;
  optionalAttached: number;
  totalAttached: number;
  attachedDocuments: number;
  onPhotoChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onRemovePhoto: () => void;
  onDocumentChange: (key: DocumentCategory, event: ChangeEvent<HTMLInputElement>) => void;
  onRemoveDocument: (key: DocumentCategory) => void;
}) {
  return (
    <div className="space-y-7">
      <section>
        <h2 className="text-lg font-semibold">Foto do Bem</h2>
        <div className="mt-4 rounded-md border border-dashed border-line bg-white/55 p-5 text-center">
          {photoPreview ? (
            <div className="mx-auto max-w-md">
              <img src={photoPreview} alt="Preview da foto do bem" className="mx-auto aspect-video w-full rounded-md border border-line object-cover" />
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <UploadLabel label="Trocar foto" accept="image/png,image/jpeg" onChange={onPhotoChange} />
                <button type="button" onClick={onRemovePhoto} className="inline-flex h-9 items-center gap-2 rounded-md border border-line bg-white px-3 font-mono text-xs font-semibold uppercase text-muted hover:border-danger hover:text-danger">
                  <X className="h-4 w-4" />
                  Remover
                </button>
              </div>
            </div>
          ) : (
            <div className="flex min-h-36 flex-col items-center justify-center">
              <UploadCloud className="h-12 w-12 text-[#9aa4a1]" />
              <p className="mt-4 text-sm text-graphite">Clique para fazer upload da foto</p>
              <p className="mt-2 font-mono text-xs uppercase text-muted">PNG, JPG até 10MB</p>
              <div className="mt-4">
                <UploadLabel label="Selecionar Foto" accept="image/png,image/jpeg" onChange={onPhotoChange} primary />
              </div>
            </div>
          )}
        </div>
      </section>

      <section>
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Documentos do Bem</h2>
            <p className="mt-1 text-sm text-muted">Organize os documentos por categoria para melhor controle.</p>
          </div>
          <span className="font-mono text-xs uppercase text-danger">* Obrigatório</span>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {documentCategories.map((category) => (
            <DocumentCard
              key={category.key}
              category={category}
              file={documents[category.key]}
              onChange={(event) => onDocumentChange(category.key, event)}
              onRemove={() => onRemoveDocument(category.key)}
            />
          ))}
        </div>
      </section>

      <section className="rounded-md border border-line bg-white/70 p-4">
        <h2 className="font-semibold">Resumo dos Documentos</h2>
        <div className="mt-4 grid gap-3 text-center sm:grid-cols-4">
          <SummaryNumber value={totalAttached} label="Anexados" tone="text-[#2563eb]" />
          <SummaryNumber value={requiredPending.length} label="Obrigatórios Pendentes" tone="text-danger" />
          <SummaryNumber value={requiredOk} label="Obrigatórios OK" tone="text-[#16a34a]" />
          <SummaryNumber value={optionalAttached} label="Opcionais" tone="text-graphite" />
        </div>
        <p className="mt-3 text-center font-mono text-xs uppercase text-muted">{attachedDocuments} documentos e {photoFile ? 1 : 0} foto selecionados</p>
      </section>

      {requiredPending.length > 0 ? <RequiredAlert requiredPending={requiredPending} /> : null}
    </div>
  );
}

function UploadLabel({
  label,
  accept,
  onChange,
  primary = false
}: {
  label: string;
  accept: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  primary?: boolean;
}) {
  return (
    <label>
      <input className="hidden" type="file" accept={accept} onChange={onChange} />
      <span
        className={`inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-md border px-3 font-mono text-xs font-semibold uppercase transition ${
          primary ? "border-civic bg-civic text-white hover:bg-[#0b625c]" : "border-line bg-white text-graphite hover:border-civic hover:text-civic"
        }`}
      >
        <FileUp className="h-4 w-4" />
        {label}
      </span>
    </label>
  );
}

function DocumentCard({
  category,
  file,
  onChange,
  onRemove
}: {
  category: typeof documentCategories[number];
  file: File | null;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onRemove: () => void;
}) {
  const Icon = category.icon;
  return (
    <article className={`rounded-md border border-dashed p-4 ${category.className}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-white/80">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-graphite">
            {category.label} {category.required ? <span className="text-danger">*</span> : null}
          </h3>
          <p className="mt-1 text-sm text-muted">{category.description}</p>
          {file ? (
            <div className="mt-4 flex flex-col gap-2 rounded-md border border-line bg-white/80 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-graphite">{file.name}</p>
                <p className="mt-1 font-mono text-[11px] uppercase text-muted">{(file.size / 1024).toFixed(1)} KB</p>
              </div>
              <button type="button" onClick={onRemove} className="inline-flex h-8 items-center justify-center gap-1 rounded-md border border-line bg-white px-2 font-mono text-[11px] uppercase text-muted hover:border-danger hover:text-danger">
                <X className="h-3.5 w-3.5" />
                Remover
              </button>
            </div>
          ) : (
            <div className="mt-4">
              <UploadLabel label="Selecionar Arquivo" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" onChange={onChange} />
              <p className="mt-2 font-mono text-[11px] uppercase text-muted">{allowedFileText}</p>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function SummaryNumber({ value, label, tone }: { value: number; label: string; tone: string }) {
  return (
    <div>
      <p className={`text-2xl font-semibold ${tone}`}>{value}</p>
      <p className="mt-1 text-xs text-muted">{label}</p>
    </div>
  );
}

function RequiredAlert({ requiredPending }: { requiredPending: typeof documentCategories[number][] }) {
  return (
    <div className="rounded-md border border-amber/35 bg-amber/10 p-4 text-sm text-[#8a4f08]">
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <p className="font-semibold">Documentos obrigatórios pendentes</p>
          <p className="mt-1">Os seguintes documentos estão pendentes, mas o cadastro pode ser finalizado:</p>
          <ul className="mt-2 list-inside list-disc">
            {requiredPending.map((category) => (
              <li key={category.key}>{category.label}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
