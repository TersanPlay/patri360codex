import { FormEvent, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Download, FileText, RotateCcw, Shuffle, XCircle } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { Field, Input, Textarea } from "../components/ui/Field";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { api, dateLabel, downloadApiFile } from "../lib/api";
import type { Asset, Department, TransferRequest } from "../types";

const motiveOptions = [
  { label: "Realocação administrativa", value: "Realocação administrativa" },
  { label: "Uso temporário", value: "Uso temporário" },
  { label: "Ajuste de carga patrimonial", value: "Ajuste de carga patrimonial" },
  { label: "Apoio a evento institucional", value: "Apoio a evento institucional" }
];

function statusTone(status: TransferRequest["status"]) {
  if (status === "APROVADA") return "success";
  if (status === "PENDENTE") return "warning";
  if (status === "REJEITADA") return "danger";
  return "neutral";
}

export function TransfersPage() {
  const [searchParams] = useSearchParams();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [requests, setRequests] = useState<TransferRequest[]>([]);
  const [assetId, setAssetId] = useState("");
  const [toDepartmentId, setToDepartmentId] = useState("");
  const [reason, setReason] = useState(motiveOptions[0].value);
  const [notes, setNotes] = useState("");
  const [filters, setFilters] = useState({ status: "", search: "" });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [reviewTarget, setReviewTarget] = useState<TransferRequest | null>(null);
  const [reviewAction, setReviewAction] = useState<"approve" | "reject" | "cancel">("approve");
  const [reviewNotes, setReviewNotes] = useState("");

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
    setToDepartmentId((current) => current || departmentResponse.data[0]?.id || "");
  };

  const loadRequests = async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.search) params.set("search", filters.search);
    const response = await api<{ data: TransferRequest[] }>(`/api/transfers?${params}`);
    setRequests(response.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadBase();
  }, [searchParams]);

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadRequests(), 200);
    return () => window.clearTimeout(timeout);
  }, [filters]);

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
    await api("/api/transfers", {
      method: "POST",
      json: { assetId, toDepartmentId, reason, notes }
    });
    setMessage("Solicitação de transferência criada com status pendente.");
    setNotes("");
    await loadRequests();
  };

  const openReview = (request: TransferRequest, action: "approve" | "reject" | "cancel") => {
    setReviewTarget(request);
    setReviewAction(action);
    setReviewNotes("");
  };

  const submitReview = async () => {
    if (!reviewTarget) return;
    await api(`/api/transfers/${reviewTarget.id}/${reviewAction}`, {
      method: "POST",
      json: { reviewNotes }
    });
    setMessage(
      reviewAction === "approve"
        ? "Transferência aprovada e bem movido para o departamento destino."
        : reviewAction === "reject"
          ? "Solicitação rejeitada."
          : "Solicitação cancelada."
    );
    setReviewTarget(null);
    await Promise.all([loadBase(), loadRequests()]);
  };

  const downloadReceipt = async (request: TransferRequest) => {
    await downloadApiFile(`/api/transfers/${request.id}/receipt`, `termo-transferencia-${request.asset.code}.pdf`);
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
            <Badge tone="warning">{summary.PENDENTE ?? 0} pendentes</Badge>
            <Badge tone="success">{summary.APROVADA ?? 0} aprovadas</Badge>
          </div>
        }
      />
      {message ? <p className="mb-4 rounded-md border border-civic/20 bg-civic/10 p-3 text-sm text-civic">{message}</p> : null}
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
            </form>
          )}
        </Panel>
        <div className="space-y-4">
          <Panel className="relative z-20 overflow-visible p-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(160px,220px)_auto]">
              <Field label="Busca" className="min-w-0 sm:col-span-2 lg:col-span-1">
                <Input value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} placeholder="bem, motivo, destino..." />
              </Field>
              <Field label="Status" className="min-w-0">
                <CustomSelect
                  value={filters.status}
                  onChange={(value) => setFilters({ ...filters, status: value })}
                  options={[
                    { label: "Todos", value: "" },
                    { label: "Pendente", value: "PENDENTE" },
                    { label: "Aprovada", value: "APROVADA" },
                    { label: "Rejeitada", value: "REJEITADA" },
                    { label: "Cancelada", value: "CANCELADA" }
                  ]}
                />
              </Field>
              <div className="flex min-w-0 items-end sm:col-span-2 lg:col-span-1">
                <Button type="button" variant="secondary" className="w-full" onClick={() => setFilters({ status: "", search: "" })}>
                  <RotateCcw className="h-4 w-4" />
                  Limpar
                </Button>
              </div>
            </div>
          </Panel>

          <Panel className="p-5">
            <h2 className="mb-4 text-lg font-semibold">Solicitações</h2>
            {loading ? (
              <Skeleton lines={5} />
            ) : (
              <div className="space-y-3">
                {requests.map((request) => (
                  <article key={request.id} className="rounded-md border border-line bg-white/70 p-4">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={statusTone(request.status)}>{request.status}</Badge>
                          <Badge>{dateLabel(request.createdAt)}</Badge>
                        </div>
                        <h3 className="mt-3 font-semibold">{request.asset.code} · {request.asset.name}</h3>
                        <p className="mt-1 text-sm text-muted">{request.reason}</p>
                        <p className="mt-3 font-mono text-xs uppercase text-muted">
                          {request.fromDepartment?.name ?? "Sem origem"} → {request.toDepartment.name} · solicitante {request.requestedBy.name}
                        </p>
                        {request.reviewNotes ? <p className="mt-2 text-sm text-muted">Parecer: {request.reviewNotes}</p> : null}
                      </div>
                      <div className="flex flex-wrap gap-2 lg:justify-end">
                        {request.status === "PENDENTE" ? (
                          <>
                            <Button size="sm" onClick={() => openReview(request, "approve")}>
                              <CheckCircle2 className="h-4 w-4" />
                              Aprovar
                            </Button>
                            <Button size="sm" variant="danger" onClick={() => openReview(request, "reject")}>
                              <XCircle className="h-4 w-4" />
                              Rejeitar
                            </Button>
                            <Button size="sm" variant="secondary" onClick={() => openReview(request, "cancel")}>
                              Cancelar
                            </Button>
                          </>
                        ) : null}
                        <Button size="sm" variant="secondary" onClick={() => void downloadReceipt(request)}>
                          <Download className="h-4 w-4" />
                          Recibo
                        </Button>
                      </div>
                    </div>
                  </article>
                ))}
                {requests.length === 0 ? (
                  <div className="rounded-md border border-dashed border-line p-8 text-center text-muted">
                    <FileText className="mx-auto mb-3 h-10 w-10" />
                    Nenhuma solicitação encontrada.
                  </div>
                ) : null}
              </div>
            )}
          </Panel>
        </div>
      </div>

      <Dialog open={Boolean(reviewTarget)} title="Registrar decisão" onClose={() => setReviewTarget(null)}>
        <div className="space-y-4">
          <p className="text-muted">
            {reviewAction === "approve" ? "Ao aprovar, o bem será movido para o departamento destino e a movimentação definitiva será registrada." : "Informe o parecer da decisão para manter o histórico claro."}
          </p>
          <Field label="Parecer">
            <Textarea value={reviewNotes} onChange={(event) => setReviewNotes(event.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button variant={reviewAction === "reject" ? "danger" : "primary"} onClick={submitReview}>
              {reviewAction === "approve" ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
              {reviewAction === "approve" ? "Confirmar aprovação" : reviewAction === "reject" ? "Confirmar rejeição" : "Confirmar cancelamento"}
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
