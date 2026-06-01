import { useEffect, useState } from "react";
import { Boxes, Building2, Plus, QrCode, ShieldAlert, Shuffle } from "lucide-react";
import { Link } from "react-router-dom";
import { DepartmentDistributionCard } from "../components/dashboard/DepartmentDistributionCard";
import { InventoryProgressCard } from "../components/dashboard/InventoryProgressCard";
import { MaintenanceQueueCard } from "../components/dashboard/MaintenanceQueueCard";
import { RecentMovementsCard } from "../components/dashboard/RecentMovementsCard";
import { Button } from "../components/ui/Button";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { Skeleton } from "../components/ui/Skeleton";
import { api, websocketUrl } from "../lib/api";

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
    type: string;
    createdAt: string;
    reason: string;
    notes?: string | null;
    asset: { id: string; name: string; code: string };
    fromDepartment?: { name: string } | null;
    toDepartment?: { name: string } | null;
    user: { name: string };
  }[];
  maintenanceQueue: {
    id: string;
    type: string;
    urgency: string;
    status: string;
    cost: number;
    dueDate?: string | null;
    technician?: string | null;
    description: string;
    createdAt?: string;
    asset?: {
      id: string;
      code: string;
      name: string;
      department?: { name: string } | null;
    };
  }[];
  inventories: {
    id: string;
    name: string;
    status: string;
    total: number;
    checked: number;
    percent: number;
    departments: { id: string; name: string; total: number; checked: number; percent: number }[];
  }[];
};

export function DashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    let fallback: number | undefined;
    const load = () => void api<Dashboard>("/api/dashboard").then(setData);
    load();

    const ws = new WebSocket(websocketUrl("/ws/dashboard"));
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
        <div className="grid gap-4">
          <DepartmentDistributionCard departments={data.departmentDistribution} />
          <MaintenanceQueueCard items={data.maintenanceQueue} />
        </div>
        <RecentMovementsCard movements={data.recentMovements} />
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {data.inventories.map((inventory) => (
          <InventoryProgressCard key={inventory.id} inventory={inventory} />
        ))}
      </div>
    </>
  );
}
