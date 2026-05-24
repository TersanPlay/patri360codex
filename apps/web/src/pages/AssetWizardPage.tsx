import { FormEvent, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Field, Input, Textarea } from "../components/ui/Field";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { api } from "../lib/api";
import type { Asset, Department } from "../types";

const steps = ["Identificacao", "Localizacao", "Valores", "Revisao"];

export function AssetWizardPage() {
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [departments, setDepartments] = useState<Department[]>([]);
  const [form, setForm] = useState({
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
  });
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const departmentFromUrl = searchParams.get("departmentId") ?? "";

  useEffect(() => {
    void api<{ data: Department[] }>("/api/departments").then((response) => {
      setDepartments(response.data);
      const exists = response.data.some((department) => department.id === departmentFromUrl);
      setForm((current) => ({ ...current, departmentId: current.departmentId || (exists ? departmentFromUrl : response.data[0]?.id || "") }));
    });
  }, [departmentFromUrl]);

  const departmentOptions = useMemo(() => departments.map((department) => ({ label: department.name, value: department.id })), [departments]);

  const update = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      const response = await api<{ data: Asset }>("/api/assets", {
        method: "POST",
        json: { ...form, value: Number(form.value) }
      });
      navigate(`/app/bens/${response.data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nao foi possivel salvar o bem.");
    }
  };

  return (
    <>
      <SectionHeader
        title="Cadastro wizard de bem"
        eyebrow={`etapa ${step + 1} de 4`}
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
        <div className="mb-6 grid gap-2 md:grid-cols-4">
          {steps.map((label, index) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(index)}
              className={`rounded-md border px-3 py-3 text-left font-mono text-xs uppercase transition ${
                step === index ? "border-civic bg-civic text-white" : "border-line bg-white/70 text-muted"
              }`}
            >
              {index + 1}. {label}
            </button>
          ))}
        </div>

        <form onSubmit={submit}>
          {step === 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Codigo patrimonial">
                <Input placeholder="automatico se vazio" value={form.code} onChange={(event) => update("code", event.target.value)} />
              </Field>
              <Field label="Nome do bem">
                <Input required value={form.name} onChange={(event) => update("name", event.target.value)} />
              </Field>
              <Field label="Categoria">
                <CustomSelect
                  value={form.category}
                  onChange={(value) => update("category", value)}
                  options={["Informatica", "Mobiliario", "Audio e Video", "Arquivo", "Veiculos", "Outros"].map((value) => ({ label: value, value }))}
                />
              </Field>
              <Field label="Numero de serie">
                <Input value={form.serialNumber} onChange={(event) => update("serialNumber", event.target.value)} />
              </Field>
              <Field label="Descricao" className="md:col-span-2">
                <Textarea value={form.description} onChange={(event) => update("description", event.target.value)} />
              </Field>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Departamento">
                <CustomSelect value={form.departmentId} onChange={(value) => update("departmentId", value)} options={departmentOptions} />
              </Field>
              <Field label="Local fisico">
                <Input value={form.location} onChange={(event) => update("location", event.target.value)} />
              </Field>
              <Field label="Fornecedor">
                <Input value={form.supplier} onChange={(event) => update("supplier", event.target.value)} />
              </Field>
              <Field label="Conservacao">
                <CustomSelect
                  value={form.conservation}
                  onChange={(value) => update("conservation", value)}
                  options={["OTIMO", "BOM", "REGULAR", "RUIM"].map((value) => ({ label: value, value }))}
                />
              </Field>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Valor">
                <Input type="number" min="0" step="0.01" value={form.value} onChange={(event) => update("value", event.target.value)} />
              </Field>
              <Field label="Data de aquisicao">
                <Input type="date" value={form.acquisitionDate} onChange={(event) => update("acquisitionDate", event.target.value)} />
              </Field>
              <Field label="Status">
                <CustomSelect
                  value={form.status}
                  onChange={(value) => update("status", value)}
                  options={["ATIVO", "MANUTENCAO", "TRANSFERIDO", "BAIXADO"].map((value) => ({ label: value, value }))}
                />
              </Field>
              <Field label="Observacoes">
                <Input value={form.notes} onChange={(event) => update("notes", event.target.value)} />
              </Field>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="rounded-md border border-line bg-white/70 p-5">
              <CheckCircle2 className="mb-4 h-8 w-8 text-civic" />
              <h2 className="text-xl font-semibold">{form.name || "Bem sem nome"}</h2>
              <p className="mt-2 text-muted">{form.description || "Sem descricao informada."}</p>
              <dl className="mt-5 grid gap-3 font-mono text-xs uppercase text-muted md:grid-cols-3">
                <div>Categoria: {form.category}</div>
                <div>Status: {form.status}</div>
                <div>Valor: R$ {form.value}</div>
              </dl>
            </div>
          ) : null}

          {error ? <p className="mt-5 rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger">{error}</p> : null}

          <div className="mt-6 flex justify-between">
            <Button type="button" variant="secondary" disabled={step === 0} onClick={() => setStep((current) => current - 1)}>
              <ArrowLeft className="h-4 w-4" />
              Anterior
            </Button>
            {step < 3 ? (
              <Button type="button" onClick={() => setStep((current) => current + 1)}>
                Proximo
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button type="submit">
                <CheckCircle2 className="h-4 w-4" />
                Salvar bem
              </Button>
            )}
          </div>
        </form>
      </Panel>
    </>
  );
}
