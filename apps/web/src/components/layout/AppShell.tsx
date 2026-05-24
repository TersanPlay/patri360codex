import {
  BarChart3,
  Boxes,
  Building2,
  FileBarChart,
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
  X
} from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { clsx } from "clsx";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../lib/api";
import type { SearchResult } from "../../types";
import { Button } from "../ui/Button";

const navItems = [
  { to: "/app/dashboard", label: "Dashboard", icon: Home },
  { to: "/app/departamentos", label: "Departamentos", icon: Building2 },
  { to: "/app/bens", label: "Bens", icon: Boxes },
  { to: "/app/qrcodes", label: "QR Codes", icon: QrCode },
  { to: "/app/transferencias", label: "Transferencias", icon: Shuffle },
  { to: "/app/manutencoes", label: "Manutencoes", icon: Stethoscope },
  { to: "/app/inventarios", label: "Inventarios", icon: ShieldCheck },
  { to: "/app/relatorios", label: "Relatorios", icon: FileBarChart },
  { to: "/app/usuarios", label: "Usuarios", icon: Shield },
  { to: "/app/configuracoes", label: "Configuracoes", icon: Settings }
];

export function AppShell() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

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
            <strong className="block text-lg text-graphite">Patrimônio360</strong>
            <span className="font-mono text-[11px] uppercase text-muted">controle publico</span>
          </span>
        </NavLink>
        <button className="rounded-md p-2 text-muted lg:hidden" onClick={() => setOpen(false)} aria-label="Fechar menu">
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="space-y-1">
        {navItems.map((item) => {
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
                  placeholder="buscar bem, codigo, departamento..."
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
                Novo bem
              </Button>
            </div>
          </header>
          <div className="mx-auto max-w-[1480px] px-4 py-6 sm:px-6 lg:px-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
