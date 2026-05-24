import { useEffect, useState } from "react";
import { Boxes, Building2, Clock3, Plus, QrCode, ShieldAlert, Shuffle } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { Skeleton } from "../components/ui/Skeleton";
import { api, currency, dateLabel } from "../lib/api";

type Dashboard = {
  metrics: {
    totalAssets: number;
    activeAssets: number;
    pendingTransfers: number;
    urgentMaintenances: number;
    totalValue: number;
  };
  departmentDistribution: { id: string; name: string; type: string; count: number }[];
  recentMovements: {
    id: string;
    createdAt: string;
    reason: string;
    asset: { id: string; name: string; code: string };
    toDepartment?: { name: string } | null;
    user: { name: string };
  }[];
  inventories: { id: string; name: string; status: string; total: number; checked: number; percent: number }[];
};

export function DashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    let fallback: number | undefined;
    const load = () => void api<Dashboard>("/api/dashboard").then(setData);
    load();

    const ws = new WebSocket("ws://localhost:4000/ws/dashboard");
    ws.onopen = () => setLive(true);
    ws.onmessage = (event) => {
      const payload = JSON.parse(event.data) as { type: string; dashboard: Dashboard };
      if (payload.type === "dashboard") setData(payload.dashboard);
    };
    ws.onclose = () => {
      setLive(false);
      fallback = window.setInterval(load, 8000);
    };
    ws.onerror = () => {
      setLive(false);
      ws.close();
    };

    return () => {
      ws.close();
      if (fallback) window.clearInterval(fallback);
    };
  }, []);

  if (!data) {
    return (
      <>
        <SectionHeader title="Dashboard" eyebrow="visao geral" />
        <Panel className="p-6">
          <Skeleton lines={6} />
        </Panel>
      </>
    );
  }

  const metrics = [
    { label: "Bens totais", value: data.metrics.totalAssets, icon: Boxes },
    { label: "Bens ativos", value: data.metrics.activeAssets, icon: Building2 },
    { label: "Transferencias", value: data.metrics.pendingTransfers, icon: Shuffle },
    { label: "Manutencoes urgentes", value: data.metrics.urgentMaintenances, icon: ShieldAlert }
  ];

  const maxDepartment = Math.max(...data.departmentDistribution.map((department) => department.count), 1);

  return (
    <>
      <SectionHeader
        title="Dashboard Principal"
        eyebrow={live ? "tempo real conectado" : "tempo real com polling"}
        action={
          <div className="flex gap-2">
            <Link to="/app/bens/novo">
              <Button size="sm">
                <Plus className="h-4 w-4" />
                Cadastrar bem
              </Button>
            </Link>
            <Link to="/app/qrcodes">
              <Button size="sm" variant="secondary">
                <QrCode className="h-4 w-4" />
                Etiquetas
              </Button>
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <Panel key={metric.label} className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-[11px] uppercase text-muted">{metric.label}</p>
                  <p className="mt-3 text-3xl font-semibold">{metric.value}</p>
                </div>
                <span className="rounded-md border border-civic/20 bg-civic/10 p-2 text-civic">
                  <Icon className="h-5 w-5" />
                </span>
              </div>
            </Panel>
          );
        })}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <Panel className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Bens por departamento</h2>
            <Badge tone="success">{currency(data.metrics.totalValue)}</Badge>
          </div>
          <div className="space-y-4">
            {data.departmentDistribution.map((department) => (
              <Link key={department.id} to={`/app/departamentos/${department.id}/bens`} className="block rounded-md border border-line bg-white/62 p-3 transition hover:border-civic">
                <div className="mb-2 flex items-center justify-between gap-4">
                  <span className="font-medium">{department.name}</span>
                  <span className="font-mono text-xs text-muted">{department.count} bens</span>
                </div>
                <div className="h-2 rounded bg-[#e8efed]">
                  <div className="h-2 rounded bg-civic" style={{ width: `${(department.count / maxDepartment) * 100}%` }} />
                </div>
              </Link>
            ))}
          </div>
        </Panel>

        <Panel className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Movimentacoes recentes</h2>
            <Clock3 className="h-5 w-5 text-civic" />
          </div>
          <div className="space-y-3">
            {data.recentMovements.map((movement) => (
              <div key={movement.id} className="rounded-md border border-line bg-white/62 p-3">
                <Link to={`/app/bens/${movement.asset.id}`} className="font-semibold text-graphite hover:text-civic">
                  {movement.asset.code} · {movement.asset.name}
                </Link>
                <p className="mt-1 text-sm text-muted">{movement.reason}</p>
                <p className="mt-2 font-mono text-[11px] uppercase text-muted">
                  {dateLabel(movement.createdAt)} · {movement.user.name}
                </p>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {data.inventories.map((inventory) => (
          <Panel key={inventory.id} className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold">{inventory.name}</h3>
              <Badge tone={inventory.percent > 70 ? "success" : "warning"}>{inventory.percent}%</Badge>
            </div>
            <div className="h-2 rounded bg-[#e8efed]">
              <div className="h-2 rounded bg-civic" style={{ width: `${inventory.percent}%` }} />
            </div>
            <p className="mt-3 font-mono text-xs uppercase text-muted">
              {inventory.checked} de {inventory.total} itens conferidos
            </p>
          </Panel>
        ))}
      </div>
    </>
  );
}
