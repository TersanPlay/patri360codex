import { FormEvent, useEffect, useState } from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Field, Input } from "../components/ui/Field";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { api } from "../lib/api";
import type { Department, Inventory } from "../types";

const situations = [
  "NAO_CONFERIDO",
  "LOCALIZADO",
  "NAO_LOCALIZADO",
  "DIVERGENTE",
  "DANIFICADO",
  "TRANSFERIDO",
  "BAIXADO",
  "SEM_ETIQUETA"
].map((value) => ({ label: value.replaceAll("_", " "), value }));

export function InventoriesPage() {
  const [inventories, setInventories] = useState<Inventory[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [departments, setDepartments] = useState<Department[]>([]);
  const [name, setName] = useState("Inventario fisico setorial");
  const [departmentId, setDepartmentId] = useState("");

  const load = async () => {
    const [inventoryResponse, departmentResponse] = await Promise.all([
      api<{ data: Inventory[] }>("/api/inventories"),
      api<{ data: Department[] }>("/api/departments")
    ]);
    setInventories(inventoryResponse.data);
    setDepartments(departmentResponse.data);
    setSelectedId((current) => current || inventoryResponse.data[0]?.id || "");
  };

  useEffect(() => {
    void load();
  }, []);

  const selected = inventories.find((inventory) => inventory.id === selectedId);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    const response = await api<{ data: Inventory }>("/api/inventories", {
      method: "POST",
      json: { name, departmentId: departmentId || undefined }
    });
    await load();
    setSelectedId(response.data.id);
  };

  const checkItem = async (itemId: string, situation: string) => {
    if (!selected) return;
    await api(`/api/inventories/${selected.id}/items/${itemId}/check`, {
      method: "POST",
      json: { situation }
    });
    const response = await api<{ data: Inventory[] }>("/api/inventories");
    setInventories(response.data);
  };

  return (
    <>
      <SectionHeader title="Sistema de Inventários" eyebrow="conferencia mobile-friendly" />
      <div className="grid gap-4 xl:grid-cols-[420px_1fr]">
        <div className="space-y-4">
          <Panel className="p-5">
            <h2 className="mb-4 text-lg font-semibold">Criar inventário</h2>
            <form className="space-y-4" onSubmit={create}>
              <Field label="Nome">
                <Input value={name} onChange={(event) => setName(event.target.value)} />
              </Field>
              <Field label="Departamento">
                <CustomSelect
                  value={departmentId}
                  onChange={setDepartmentId}
                  options={[{ label: "Todos os departamentos", value: "" }, ...departments.map((department) => ({ label: department.name, value: department.id }))]}
                />
              </Field>
              <Button className="w-full">
                <ShieldCheck className="h-4 w-4" />
                Iniciar inventário
              </Button>
            </form>
          </Panel>
          <Panel className="p-5">
            <Field label="Inventário ativo">
              <CustomSelect value={selectedId} onChange={setSelectedId} options={inventories.map((inventory) => ({ label: inventory.name, value: inventory.id }))} />
            </Field>
          </Panel>
        </div>

        <Panel className="p-5">
          {selected ? (
            <>
              <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-xl font-semibold">{selected.name}</h2>
                  <p className="font-mono text-xs uppercase text-muted">
                    {selected.progress.checked} de {selected.progress.total} conferidos
                  </p>
                </div>
                <Badge tone={selected.progress.percent > 70 ? "success" : "warning"}>{selected.progress.percent}%</Badge>
              </div>
              <div className="mb-5 h-2 rounded bg-[#e8efed]">
                <div className="h-2 rounded bg-civic" style={{ width: `${selected.progress.percent}%` }} />
              </div>
              <div className="grid gap-3">
                {selected.items.map((item) => (
                  <article key={item.id} className="rounded-md border border-line bg-white/70 p-3">
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                      <div>
                        <p className="font-semibold">{item.asset.name}</p>
                        <p className="font-mono text-xs uppercase text-muted">
                          {item.asset.code} · {item.asset.department.name}
                        </p>
                      </div>
                      <div className="min-w-[220px]">
                        <CustomSelect value={item.situation} onChange={(value) => void checkItem(item.id, value)} options={situations} />
                      </div>
                    </div>
                    {item.situation !== "NAO_CONFERIDO" ? (
                      <p className="mt-2 inline-flex items-center gap-2 font-mono text-xs uppercase text-civic">
                        <CheckCircle2 className="h-4 w-4" />
                        conferido
                      </p>
                    ) : null}
                  </article>
                ))}
              </div>
            </>
          ) : (
            <p className="text-muted">Crie ou selecione um inventário.</p>
          )}
        </Panel>
      </div>
    </>
  );
}
