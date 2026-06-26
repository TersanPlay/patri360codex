const API_BASE = "";

type ApiOptions = RequestInit & {
  json?: unknown;
};

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.json !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: "include",
    headers,
    body: options.json !== undefined ? JSON.stringify(options.json) : options.body
  });

  const contentType = response.headers.get("content-type") ?? "";
  const payload = contentType.includes("application/json") ? await response.json() : await response.text();

  if (!response.ok) {
    const message = typeof payload === "object" && payload && "error" in payload ? String(payload.error) : "Erro de requisicao.";
    throw new Error(message);
  }

  return payload as T;
}

export async function uploadAssetFiles(assetId: string, files: FileList | File[], categories?: string[]) {
  const form = new FormData();
  Array.from(files).forEach((file, index) => {
    form.append("files", file);
    if (categories?.[index]) {
      form.append("categories", categories[index]);
    }
  });
  return api(`/api/assets/${assetId}/upload`, {
    method: "POST",
    body: form
  });
}

export async function uploadMaintenanceFiles(maintenanceId: string, files: FileList | File[]) {
  const form = new FormData();
  Array.from(files).forEach((file) => form.append("files", file));
  return api(`/api/maintenance/${maintenanceId}/upload`, {
    method: "POST",
    body: form
  });
}

export async function downloadApiFile(path: string, filename: string) {
  const response = await fetch(`${API_BASE}${path}`, { credentials: "include" });
  if (!response.ok) {
    throw new Error("Nao foi possivel baixar o arquivo.");
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function currency(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

export function dateLabel(value?: string | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("pt-BR").format(new Date(value));
}

export function downloadText(filename: string, text: string, type = "text/plain;charset=utf-8") {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function websocketUrl(path: string) {
  const meta = import.meta as ImportMeta & { env?: Record<string, string | undefined> };
  const explicitBase = meta.env?.VITE_WS_BASE;
  if (explicitBase) {
    return new URL(path, explicitBase.endsWith("/") ? explicitBase : `${explicitBase}/`).toString();
  }

  const url = new URL(path, window.location.href);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.toString();
}
