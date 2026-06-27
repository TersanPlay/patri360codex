import { FormEvent, useEffect, useMemo, useState } from "react";
import { ArrowRight, Building2, CheckCircle2, Download, FileText, Search, Shuffle, UserRound, XCircle } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { EmptyState } from "../components/ui/EmptyState";
import { Field, Input, Textarea } from "../components/ui/Field";
import { FilterPanel } from "../components/ui/FilterPanel";
import { Pagination } from "../components/ui/Pagination";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { useAuth } from "../context/AuthContext";
import { api, dateLabel, downloadApiFile } from "../lib/api";
import type { Asset, Department, PageMeta, TransferRequest } from "../types";

const pageSize = 10;

const motiveOptions = [
  { label: "Realocação administrativa", value: "Realocação administrativa" },
  { label: "Uso temporário", value: "Uso temporário" },
  { label: "Ajuste de carga patrimonial", value: "Ajuste de carga patrimonial" },
  { label: "Apoio a evento institucional", value: "Apoio a evento institucional" }
];
const statusOptions = [
  { label: "Pendente", value: "PENDENTE" },
  { label: "Aprovada", value: "APROVADA" },
  { label: "Rejeitada", value: "REJEITADA" },
  { label: "Cancelada", value: "CANCELADA" }
];

type TransfersResponse = { data: TransferRequest[]; meta?: PageMeta };
type Message = { tone: "success" | "danger"; text: string } | null;

function statusTone(status: TransferRequest["status"]) {
  if (status === "APROVADA") return "success";
  if (status === "PENDENTE") return "warning";
  if (status === "REJEITADA") return "danger";
  return "neutral";
}

function statusLabel(status: TransferRequest["status"]) {
  return statusOptions.find((option) => option.value === status)?.label ?? status;
}

export function TransfersPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [requests, setRequests] = useState<TransferRequest[]>([]);
  const [assetId, setAssetId] = useState("");
  const [toDepartmentId, setToDepartmentId] = useState("");
  const [reason, setReason] = useState(motiveOptions[0].value);
  const [notes, setNotes] = useState("");
  const [filters, setFilters] = useState({ status: "", search: "", fromDepartmentId: "", toDepartmentId: "", dateFrom: "", dateTo: "" });
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState<PageMeta>({ page: 1, pageSize, total: 0, pageCount: 1 });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<Message>(null);
  const [reviewTarget, setReviewTarget] = useState<TransferRequest | null>(null);
  const [reviewAction, setReviewAction] = useState<"approve" | "reject" | "cancel">("approve");
  const [reviewNotes, setReviewNotes] = useState("");

  const canReview = user?.role === "ADMIN" || user?.role === "GESTOR";

  const updateFilters = (patch: Partial<typeof filters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  };

  const loadBase = async () => {
    const [assetResponse, departmentResponse] = await Promise.all([
      api<{ data: Asset[] }>("/api/assets"),
      api<{ data: Department[] }>("/api/departments")
    ]);
    setAssets(assetResponse.data);
    setDepartments(departmentResponse.data);
    const assetFromUrl = searchParams.get("assetId") ?? "";
    const initialAsset = assetFromUrl && assetResponse.data.some((asset) => asset.id === assetFromUrl) ? assetFromUrl : assetResponse.data[0]?.id ?? "";
    setAssetId((current) => current || initialAsset);
  };

  const loadRequests = async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (filters.status) params.set("status", filters.status);
    if (filters.search) params.set("search", filters.search);
    if (filters.fromDepartmentId) params.set("fromDepartmentId", filters.fromDepartmentId);
    if (filters.toDepartmentId) params.set("toDepartmentId", filters.toDepartmentId);
    if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
    if (filters.dateTo) params.set("dateTo", filters.dateTo);
    try {
      const response = await api<TransfersResponse>(`/api/transfers?${params}`);
      setRequests(response.data);
      setMeta(response.meta ?? { page, pageSize, total: response.data.length, pageCount: 1 });
    } catch (error) {
      setMessage({ tone: "danger", text: error instanceof Error ? error.message : "Não foi possível carregar transferências." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBase();
  }, [searchParams]);

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadRequests(), 200);
    return () => window.clearTimeout(timeout);
  }, [filters, page]);

  const selectedAsset = assets.find((asset) => asset.id === assetId);
  const destinationOptions = useMemo(
    () =>
      departments
        .filter((department) => department.id !== selectedAsset?.departmentId)
        .map((department) => ({ label: department.name, value: department.id })),
    [departments, selectedAsset?.departmentId]
  );

  useEffect(() => {
    if (!destinationOptions.some((option) => option.value === toDepartmentId)) {
      setToDepartmentId(destinationOptions[0]?.value ?? "");
    }
  }, [destinationOptions, toDepartmentId]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await api("/api/transfers", {
        method: "POST",
        json: { assetId, toDepartmentId, reason, notes }
      });
      setMessage({ tone: "success", text: "Solicitação de transferência criada com status pendente." });
      setNotes("");
      await loadRequests();
    } catch (error) {
      setMessage({ tone: "danger", text: error instanceof Error ? error.message : "Não foi possível criar a solicitação." });
    }
  };

  const openReview = (request: TransferRequest, action: "approve" | "reject" | "cancel") => {
    setReviewTarget(request);
    setReviewAction(action);
    setReviewNotes("");
  };

  const submitReview = async () => {
    if (!reviewTarget) return;
    try {
      await api(`/api/transfers/${reviewTarget.id}/${reviewAction}`, {
        method: "POST",
        json: { reviewNotes }
      });
      setMessage({
        tone: "success",
        text:
          reviewAction === "approve"
            ? "Transferência aprovada e bem movido para o departamento destino."
            : reviewAction === "reject"
              ? "Solicitação rejeitada."
              : "Solicitação cancelada."
      });
      setReviewTarget(null);
      await Promise.all([loadBase(), loadRequests()]);
    } catch (error) {
      setMessage({ tone: "danger", text: error instanceof Error ? error.message : "Não foi possível registrar a decisão." });
    }
  };

  const downloadReceipt = async (request: TransferRequest) => {
    try {
      await downloadApiFile(`/api/transfers/${request.id}/receipt`, `termo-transferencia-${request.asset.code}.pdf`);
    } catch (error) {
      setMessage({ tone: "danger", text: error instanceof Error ? error.message : "Não foi possível baixar o recibo." });
    }
  };

  const summary = requests.reduce(
    (acc, item) => ({ ...acc, [item.status]: (acc[item.status] ?? 0) + 1 }),
    {} as Record<TransferRequest["status"], number>
  );

  return (
    <>
      <SectionHeader
        title="Sistema de Transferências"
        eyebrow="aprovação formal e recibo"
        action={
          <div className="flex flex-wrap gap-2">
            <Badge tone="warning">{summary.PENDENTE ?? 0} pendentes nesta página</Badge>
            <Badge tone="success">{summary.APROVADA ?? 0} aprovadas</Badge>
          </div>
        }
      />
      {message ? <p className={`mb-4 rounded-md border p-3 text-sm ${message.tone === "danger" ? "border-danger/25 bg-danger/10 text-danger" : "border-civic/20 bg-civic/10 text-civic"}`}>{message.text}</p> : null}
      <div className="grid gap-4 xl:grid-cols-[420px_1fr]">
        <Panel className="p-5">
          <h2 className="mb-4 text-lg font-semibold">Nova solicitação</h2>
          {assets.length === 0 ? (
            <Skeleton lines={4} />
          ) : (
            <form className="space-y-4" onSubmit={submit}>
              <Field label="Bem">
                <CustomSelect value={assetId} onChange={setAssetId} options={assets.map((asset) => ({ label: `${asset.code} · ${asset.name}`, value: asset.id }))} />
              </Field>
              <div className="rounded-md border border-line bg-white/70 p-3 text-sm text-muted">
                Origem atual: <strong className="text-graphite">{selectedAsset?.department?.name ?? "-"}</strong>
              </div>
              <Field label="Departamento destino">
                <CustomSelect value={toDepartmentId} onChange={setToDepartmentId} options={destinationOptions} />
              </Field>
              <Field label="Motivo">
                <CustomSelect value={reason} onChange={setReason} options={motiveOptions} />
              </Field>
              <Field label="Observações">
                <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} />
              </Field>
              <Button className="w-full" disabled={!toDepartmentId}>
                <Shuffle className="h-4 w-4" />
                Solicitar transferência
              </Button>
              {!toDepartmentId ? <p className="text-sm text-muted">Não há departamento destino disponível para o bem selecionado.</p> : null}
            </form>
          )}
        </Panel>
        <div className="space-y-4">
          <FilterPanel
            title="Filtros de solicitações"
            count={`${meta.total} registros`}
            onClear={() => updateFilters({ status: "", search: "", fromDepartmentId: "", toDepartmentId: "", dateFrom: "", dateTo: "" })}
            gridClassName="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-3"
          >
              <Field label="Busca" className="min-w-0 md:col-span-2 xl:col-span-1">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted" />
                  <Input className="pl-9" value={filters.search} onChange={(event) => updateFilters({ search: event.target.value })} placeholder="bem, motivo, usuário..." />
                </div>
              </Field>
              <Field label="Status" className="min-w-0">
                <CustomSelect value={filters.status} onChange={(value) => updateFilters({ status: value })} options={[{ label: "Todos", value: "" }, ...statusOptions]} />
              </Field>
              <Field label="Origem" className="min-w-0">
                <CustomSelect value={filters.fromDepartmentId} onChange={(value) => updateFilters({ fromDepartmentId: value })} options={[{ label: "Todas", value: "" }, ...departments.map((department) => ({ label: department.name, value: department.id }))]} />
              </Field>
              <Field label="Destino" className="min-w-0">
                <CustomSelect value={filters.toDepartmentId} onChange={(value) => updateFilters({ toDepartmentId: value })} options={[{ label: "Todos", value: "" }, ...departments.map((department) => ({ label: department.name, value: department.id }))]} />
              </Field>
              <Field label="Data de" className="min-w-0">
                <Input type="date" value={filters.dateFrom} onChange={(event) => updateFilters({ dateFrom: event.target.value })} />
              </Field>
              <Field label="Data até" className="min-w-0">
                <Input type="date" value={filters.dateTo} onChange={(event) => updateFilters({ dateTo: event.target.value })} />
              </Field>
          </FilterPanel>

          <Panel className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Solicitações</h2>
              <Pagination meta={meta} onPageChange={setPage} disabled={loading} />
            </div>
            {loading ? (
              <Skeleton lines={5} />
            ) : (
              <div className="space-y-3">
                {requests.map((request) => {
                  const canCancel = request.status === "PENDENTE" && (canReview || request.requestedBy.id === user?.id);
                  return (
                    <article key={request.id} className="rounded-md border border-line bg-white/70 p-4">
                      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge tone={statusTone(request.status)}>{statusLabel(request.status)}</Badge>
                            <Badge>{dateLabel(request.createdAt)}</Badge>
                          </div>
                          <h3 className="mt-3 truncate font-semibold">{request.asset.code} · {request.asset.name}</h3>
                          <p className="mt-1 text-sm text-muted">{request.reason}</p>
                          <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-center">
                            <TransferEndpoint label="Origem" department={request.fromDepartment?.name ?? "Sem origem"} userLabel={`Solicitante: ${request.requestedBy.name}`} />
                            <ArrowRight className="hidden h-5 w-5 text-civic md:block" />
                            <TransferEndpoint label="Destino" department={request.toDepartment.name} userLabel={request.reviewedBy ? `Avaliador: ${request.reviewedBy.name}` : "Avaliador: pendente"} />
                          </div>
                          {request.notes ? <p className="mt-3 text-sm text-muted">Observações: {request.notes}</p> : null}
                          {request.reviewNotes ? <p className="mt-2 text-sm text-muted">Parecer: {request.reviewNotes}</p> : null}
                        </div>
                        <div className="flex flex-wrap gap-2 xl:justify-end">
                          {request.status === "PENDENTE" && canReview ? (
                            <>
                              <Button size="sm" onClick={() => openReview(request, "approve")}>
                                <CheckCircle2 className="h-4 w-4" />
                                Aprovar
                              </Button>
                              <Button size="sm" variant="danger" onClick={() => openReview(request, "reject")}>
                                <XCircle className="h-4 w-4" />
                                Rejeitar
                              </Button>
                            </>
                          ) : null}
                          {canCancel ? (
                            <Button size="sm" variant="secondary" onClick={() => openReview(request, "cancel")}>
                              Cancelar
                            </Button>
                          ) : null}
                          <Button size="sm" variant="secondary" onClick={() => void downloadReceipt(request)}>
                            <Download className="h-4 w-4" />
                            Recibo
                          </Button>
                        </div>
                      </div>
                    </article>
                  );
                })}
                {requests.length === 0 ? (
                  <EmptyState icon={FileText} title="Nenhuma solicitação encontrada" description="Ajuste os filtros ou crie uma nova solicitação." />
                ) : null}
              </div>
            )}
          </Panel>
        </div>
      </div>

      <Dialog open={Boolean(reviewTarget)} title={reviewTitle(reviewAction)} onClose={() => setReviewTarget(null)}>
        <div className="space-y-4">
          <p className="text-muted">{reviewDescription(reviewAction)}</p>
          {reviewTarget ? (
            <div className="rounded-md border border-line bg-white/70 p-3 text-sm">
              <strong>{reviewTarget.asset.code} · {reviewTarget.asset.name}</strong>
              <p className="mt-1 text-muted">
                {reviewTarget.fromDepartment?.name ?? "Sem origem"} → {reviewTarget.toDepartment.name}
              </p>
            </div>
          ) : null}
          <Field label="Parecer">
            <Textarea value={reviewNotes} onChange={(event) => setReviewNotes(event.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button variant={reviewAction === "reject" ? "danger" : "primary"} onClick={submitReview}>
              {reviewAction === "approve" ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
              {reviewConfirmLabel(reviewAction)}
            </Button>
            <Button variant="secondary" onClick={() => setReviewTarget(null)}>
              Voltar
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}

function TransferEndpoint({ label, department, userLabel }: { label: string; department: string; userLabel: string }) {
  return (
    <div className="rounded-md border border-line bg-white/80 p-3">
      <p className="flex items-center gap-2 font-mono text-[11px] uppercase text-muted">
        <Building2 className="h-3.5 w-3.5 text-civic" />
        {label}
      </p>
      <p className="mt-1 font-semibold text-graphite">{department}</p>
      <p className="mt-2 flex items-center gap-2 text-xs text-muted">
        <UserRound className="h-3.5 w-3.5" />
        {userLabel}
      </p>
    </div>
  );
}

function reviewTitle(action: "approve" | "reject" | "cancel") {
  if (action === "approve") return "Aprovar transferência";
  if (action === "reject") return "Rejeitar transferência";
  return "Cancelar transferência";
}

function reviewDescription(action: "approve" | "reject" | "cancel") {
  if (action === "approve") return "Ao aprovar, o bem será movido para o departamento destino e a movimentação definitiva será registrada.";
  if (action === "reject") return "Informe o parecer da rejeição para manter o histórico claro.";
  return "O cancelamento encerra a solicitação pendente sem movimentar o bem.";
}

function reviewConfirmLabel(action: "approve" | "reject" | "cancel") {
  if (action === "approve") return "Confirmar aprovação";
  if (action === "reject") return "Confirmar rejeição";
  return "Confirmar cancelamento";
}
