import {
  BarChart3,
  Bell,
  Boxes,
  Building2,
  ChevronDown,
  CircleHelp,
  DatabaseBackup,
  FileBarChart,
  History,
  Home,
  LogOut,
  Menu,
  Shield,
  QrCode,
  Search,
  Settings,
  ShieldCheck,
  Shuffle,
  Stethoscope,
  Tags,
  X
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { clsx } from "clsx";
import { useAuth } from "../../context/AuthContext";
import { useSettings } from "../../context/SettingsContext";
import { api } from "../../lib/api";
import type { SearchResult } from "../../types";
import { Button } from "../ui/Button";

const navItems = [
  { to: "/app/dashboard", label: "Dashboard", icon: Home },
  { to: "/app/departamentos", label: "Departamentos", icon: Building2 },
  { to: "/app/bens", label: "Bens", icon: Boxes },
  { to: "/app/categorias", label: "Categorias", icon: Tags },
  { to: "/app/qrcodes", label: "QR Codes", icon: QrCode },
  { to: "/app/transferencias", label: "Transferências", icon: Shuffle },
  { to: "/app/manutencoes", label: "Manutenções", icon: Stethoscope },
  { to: "/app/inventarios", label: "Inventários", icon: ShieldCheck },
  { to: "/app/inventarios2", label: "Inventários 2", icon: ShieldCheck },
  { to: "/app/relatorios", label: "Relatórios", icon: FileBarChart },
  { to: "/app/auditoria", label: "Auditoria", icon: History },
  { to: "/app/usuarios", label: "Usuários", icon: Shield },
  { to: "/app/backups", label: "Backups", icon: DatabaseBackup, adminOnly: true },
  { to: "/app/configuracoes", label: "Configurações", icon: Settings }
];

const roleLabels = {
  ADMIN: "Administrador",
  GESTOR: "Gestor",
  USUARIO: "Usuário"
};

function userInitials(name?: string | null) {
  const parts = (name ?? "Usuário").trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "U";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return `${first}${last}`.toUpperCase();
}

export function AppShell() {
  const [open, setOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const { user, logout } = useAuth();
  const { getSetting } = useSettings();
  const navigate = useNavigate();
  const location = useLocation();
  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const organizationName = getSetting("perfil", "orgao", "Patrimônio360");
  const managementUnit = getSetting("perfil", "unidadeGestora", "controle público");
  const roleLabel = user?.role ? roleLabels[user.role] : "Usuário";
  const [notificationCount, setNotificationCount] = useState(0);
  const pushEnabled = getSetting("notificacoes", "push", "ativo") === "ativo";
  const maintenanceAlerts = getSetting("notificacoes", "alertaManutencao", "ativo") === "ativo";
  const inventoryAlerts = getSetting("notificacoes", "alertaInventario", "ativo") === "ativo";
  const isDashboard = location.pathname === "/app/dashboard";

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setResults([]);
      return;
    }
    const timeout = window.setTimeout(() => {
      void api<{ data: SearchResult[] }>(`/api/search?q=${encodeURIComponent(term)}`)
        .then((response) => setResults(response.data))
        .catch(() => setResults([]));
    }, 180);
    return () => window.clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!userMenuRef.current?.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  useEffect(() => {
    if (!pushEnabled) {
      setNotificationCount(0);
      return;
    }

    let cancelled = false;
    const loadNotifications = async () => {
      try {
        const snapshot = await api<{
          metrics: { pendingTransfers: number; urgentMaintenances: number };
          inventories: { status: string; percent: number }[];
        }>("/api/dashboard");
        if (cancelled) return;
        const maintenanceCount = maintenanceAlerts ? snapshot.metrics.urgentMaintenances : 0;
        const inventoryCount = inventoryAlerts
          ? snapshot.inventories.filter((inventory) => inventory.status === "EM_ANDAMENTO" && inventory.percent < 100).length
          : 0;
        setNotificationCount(snapshot.metrics.pendingTransfers + maintenanceCount + inventoryCount);
      } catch {
        if (!cancelled) setNotificationCount(0);
      }
    };

    void loadNotifications();
    const interval = window.setInterval(loadNotifications, 60000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [inventoryAlerts, maintenanceAlerts, pushEnabled]);

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const sidebar = (
    <aside className="flex h-full flex-col border-r border-line/80 bg-white/72 px-4 py-5 backdrop-blur-2xl">
      <div className="mb-8 flex items-center justify-between">
        <NavLink to="/app/dashboard" className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-md border border-civic/20 bg-civic text-white shadow-tight">
            <BarChart3 className="h-5 w-5" />
          </span>
          <span>
            <strong className="block max-w-[190px] truncate text-lg text-graphite">{organizationName}</strong>
            <span className="block max-w-[190px] truncate font-mono text-[11px] uppercase text-muted">{managementUnit}</span>
          </span>
        </NavLink>
        <button className="rounded-md p-2 text-muted lg:hidden" onClick={() => setOpen(false)} aria-label="Fechar menu">
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="space-y-1">
        {navItems.filter((item) => !item.adminOnly || user?.role === "ADMIN").map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                clsx(
                  "flex items-center gap-3 rounded-md px-3 py-2.5 font-mono text-sm transition",
                  isActive ? "bg-civic text-white shadow-tight" : "text-muted hover:bg-[#eef7f4] hover:text-graphite"
                )
              }
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      <div className="mt-auto rounded-md border border-line bg-white/70 p-3">
        <p className="font-mono text-[11px] uppercase text-civic">{user?.role}</p>
        <p className="mt-1 text-sm font-semibold text-graphite">{user?.name}</p>
        <p className="truncate font-mono text-[11px] text-muted">{user?.email}</p>
        <Button className="mt-3 w-full" variant="secondary" size="sm" onClick={handleLogout}>
          <LogOut className="h-4 w-4" />
          Sair
        </Button>
      </div>
    </aside>
  );

  return (
    <div className="min-h-screen bg-paper text-graphite">
      <div className="lg:grid lg:grid-cols-[280px_1fr]">
        <div className="hidden h-screen lg:sticky lg:top-0 lg:block">{sidebar}</div>
        {open ? <div className="fixed inset-0 z-40 bg-graphite/30 lg:hidden" onClick={() => setOpen(false)} /> : null}
        <div
          className={clsx(
            "fixed inset-y-0 left-0 z-50 w-[280px] transform transition lg:hidden",
            open ? "translate-x-0" : "-translate-x-full"
          )}
        >
          {sidebar}
        </div>
        <main className="min-w-0">
          <header className="sticky top-0 z-20 border-b border-line/80 bg-paper/82 px-4 py-3 backdrop-blur-2xl sm:px-6">
            <div className="flex items-center gap-3">
              <button className="rounded-md border border-line bg-white p-2 text-graphite lg:hidden" onClick={() => setOpen(true)}>
                <Menu className="h-5 w-5" />
              </button>
              <div className="relative flex h-11 flex-1 items-center gap-3 rounded-md border border-line bg-white/80 px-3">
                <Search className="h-4 w-4 text-muted" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && results[0]) {
                      navigate(results[0].href);
                      setQuery("");
                      setResults([]);
                    }
                  }}
                  className="w-full bg-transparent font-mono text-sm outline-none placeholder:text-muted"
                  placeholder="buscar bem, código, departamento..."
                />
                {results.length > 0 ? (
                  <div className="absolute left-0 right-0 top-12 z-50 rounded-md border border-line bg-white/95 p-2 shadow-glass backdrop-blur-xl">
                    {results.map((result) => (
                      <button
                        key={`${result.type}-${result.id}`}
                        className="block w-full rounded px-3 py-2 text-left transition hover:bg-[#eef7f4]"
                        onClick={() => {
                          navigate(result.href);
                          setQuery("");
                          setResults([]);
                        }}
                      >
                        <span className="block font-semibold text-graphite">{result.title}</span>
                        <span className="font-mono text-[11px] uppercase text-muted">{result.type} · {result.subtitle}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <Button variant="secondary" size="sm" onClick={() => navigate("/app/bens/novo")}>
                <Boxes className="h-4 w-4" />
                <span className="hidden sm:inline">Novo bem</span>
              </Button>
              <div className="hidden items-center gap-2 sm:flex">
                <button
                  type="button"
                  className="relative flex h-9 w-9 items-center justify-center rounded-md border border-line bg-white/80 text-muted transition hover:border-civic hover:text-civic focus:outline-none focus:ring-2 focus:ring-[#0f766e]/15"
                  aria-label="Notificações"
                >
                  <Bell className="h-4 w-4" />
                  {notificationCount > 0 ? (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#2db589] px-1 font-mono text-[10px] font-semibold text-white shadow-tight">
                      {notificationCount}
                    </span>
                  ) : null}
                </button>
                <button
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-md border border-line bg-white/80 text-muted transition hover:border-civic hover:text-civic focus:outline-none focus:ring-2 focus:ring-[#0f766e]/15"
                  aria-label="Ajuda"
                >
                  <CircleHelp className="h-4 w-4" />
                </button>
              </div>
              <div ref={userMenuRef} className="relative hidden md:block">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((current) => !current)}
                  className="flex h-11 items-center gap-2 rounded-md border border-line bg-white/82 px-2.5 text-left transition hover:border-civic hover:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f766e]/15"
                  aria-haspopup="menu"
                  aria-expanded={userMenuOpen}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-civic/20 bg-[#eef7f4] font-mono text-[11px] font-semibold text-civic">
                    {userInitials(user?.name)}
                  </span>
                  <span className="hidden min-w-0 xl:block">
                    <span className="block max-w-32 truncate text-sm font-semibold leading-4 text-graphite">{user?.name ?? "Usuário"}</span>
                    <span className="block font-mono text-[10px] uppercase text-muted">{roleLabel}</span>
                  </span>
                  <ChevronDown className={clsx("h-4 w-4 text-muted transition", userMenuOpen && "rotate-180 text-civic")} />
                </button>
                {userMenuOpen ? (
                  <div
                    role="menu"
                    className="absolute right-0 top-12 z-50 w-56 rounded-md border border-line bg-[#fdfdfd] p-2 shadow-glass"
                  >
                    <div className="mb-2 rounded-md border border-line bg-white px-3 py-2">
                      <p className="truncate text-sm font-semibold text-graphite">{user?.name ?? "Usuário"}</p>
                      <p className="truncate font-mono text-[11px] text-muted">{user?.email}</p>
                    </div>
                    <Link
                      to="/app/configuracoes"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                      className="block rounded-md px-3 py-2 font-mono text-[11px] uppercase text-muted transition hover:bg-[#eef7f4] hover:text-graphite"
                    >
                      Perfil e configurações
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="mt-1 block w-full rounded-md px-3 py-2 text-left font-mono text-[11px] uppercase text-danger transition hover:bg-danger/10"
                    >
                      Sair
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </header>
          <div className={clsx("mx-auto px-4 py-6 sm:px-6 lg:px-8", isDashboard ? "max-w-[1880px]" : "max-w-[1480px]")}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
