import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";
import type { Setting } from "../types";
import { useAuth } from "./AuthContext";

type SettingsContextValue = {
  settings: Setting[];
  loading: boolean;
  reload: () => Promise<void>;
  getSetting: (section: string, key: string, fallback?: string) => string;
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

function settingId(section: string, key: string) {
  return `${section}.${key}`;
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [settings, setSettings] = useState<Setting[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api<{ data: Setting[] }>("/api/settings");
      setSettings(response.data);
    } catch {
      setSettings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setSettings([]);
      return;
    }
    void reload();
  }, [reload, user]);

  const settingsByKey = useMemo(
    () => new Map(settings.map((setting) => [settingId(setting.section, setting.key), setting.value])),
    [settings]
  );

  const getSetting = useCallback(
    (section: string, key: string, fallback = "") => settingsByKey.get(settingId(section, key)) ?? fallback,
    [settingsByKey]
  );

  useEffect(() => {
    const background = getSetting("aparencia", "background", "#fdfdfd");
    const accent = getSetting("aparencia", "accentColor", "#0f766e");
    const density = getSetting("aparencia", "densidade", "confortavel");
    const technicalFont = getSetting("aparencia", "fonteTecnica", "ativo");

    document.documentElement.style.setProperty("--app-bg", background);
    document.documentElement.style.setProperty("--app-accent", accent);
    document.body.dataset.density = density;
    document.body.dataset.technicalFont = technicalFont;
  }, [getSetting]);

  const value = useMemo(
    () => ({ settings, loading, reload, getSetting }),
    [getSetting, loading, reload, settings]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const value = useContext(SettingsContext);
  if (!value) {
    throw new Error("useSettings deve ser usado dentro de SettingsProvider.");
  }
  return value;
}
