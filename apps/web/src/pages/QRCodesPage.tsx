import { useEffect, useMemo, useState } from "react";
import { Download, FileDown, Layers3, Printer, QrCode } from "lucide-react";
import jsPDF from "jspdf";
import { useSearchParams } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Field } from "../components/ui/Field";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { useSettings } from "../context/SettingsContext";
import { Skeleton } from "../components/ui/Skeleton";
import { api } from "../lib/api";
import type { Asset } from "../types";

type BatchQr = {
  asset: Asset;
  payload: string;
  dataUrl: string;
};

const templateOptions = [
  { label: "Pequena", value: "small" },
  { label: "Média", value: "medium" },
  { label: "Grande", value: "large" },
  { label: "Folha A4", value: "a4" }
];

const templateMap = {
  small: { width: 58, height: 32, qr: 24, columns: 3, rows: 8 },
  medium: { width: 82, height: 46, qr: 34, columns: 2, rows: 5 },
  large: { width: 108, height: 66, qr: 48, columns: 1, rows: 4 },
  a4: { width: 90, height: 54, qr: 38, columns: 2, rows: 5 }
};

function templateFromSetting(value: string): keyof typeof templateMap {
  if (value === "40mm") return "small";
  if (value === "80mm") return "large";
  if (value === "a4") return "a4";
  return "medium";
}

function qrSizeFromSetting(value: string) {
  if (value === "40mm") return "180";
  if (value === "80mm" || value === "a4") return "420";
  return "260";
}

export function QRCodesPage() {
  const { getSetting } = useSettings();
  const [searchParams] = useSearchParams();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [size, setSize] = useState("260");
  const [template, setTemplate] = useState<keyof typeof templateMap>("medium");
  const [batch, setBatch] = useState<BatchQr[]>([]);
  const [loadingBatch, setLoadingBatch] = useState(false);

  useEffect(() => {
    const configuredTemplate = getSetting("sistema", "etiquetaPadrao", "60mm");
    setTemplate(templateFromSetting(configuredTemplate));
    setSize(qrSizeFromSetting(configuredTemplate));
  }, [getSetting]);

  useEffect(() => {
    const assetFromUrl = searchParams.get("assetId") ?? "";
    void api<{ data: Asset[] }>("/api/assets").then((response) => {
      setAssets(response.data);
      const initial = assetFromUrl && response.data.some((asset) => asset.id === assetFromUrl) ? [assetFromUrl] : response.data.slice(0, 3).map((asset) => asset.id);
      setSelectedIds(initial);
    });
  }, [searchParams]);

  useEffect(() => {
    if (selectedIds.length === 0) {
      setBatch([]);
      return;
    }
    const timeout = window.setTimeout(async () => {
      setLoadingBatch(true);
      const response = await api<{ data: BatchQr[] }>("/api/qr/batch", {
        method: "POST",
        json: { assetIds: selectedIds, size: Number(size) }
      });
      setBatch(response.data);
      setLoadingBatch(false);
    }, 150);
    return () => window.clearTimeout(timeout);
  }, [selectedIds, size]);

  const selected = batch[0];
  const selectedAssets = useMemo(() => new Set(selectedIds), [selectedIds]);

  const toggleAsset = (id: string) => {
    setSelectedIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  const download = () => {
    if (!selected) return;
    const anchor = document.createElement("a");
    anchor.href = selected.dataUrl;
    anchor.download = `${selected.asset.code}-patrimonio360.png`;
    anchor.click();
  };

  const print = () => {
    if (batch.length === 0) return;
    const popup = window.open("", "_blank", "width=920,height=720");
    if (!popup) return;
    popup.document.write(`
      <html><head><title>Etiquetas Patrimonio360</title></head>
      <body style="font-family: monospace; padding: 24px; color: #18201f; background:#fdfdfd;">
        <div style="display:grid; grid-template-columns: repeat(2, minmax(260px, 1fr)); gap:12px;">
          ${batch
            .map(
              (item) => `
                <div style="border:1px solid #dbe5e1; padding:12px; display:flex; gap:12px; align-items:center; break-inside:avoid;">
                  <img src="${item.dataUrl}" style="width:112px; height:112px;" />
                  <div>
                    <h2 style="margin:0 0 8px;font-size:16px;">${item.asset.code}</h2>
                    <p style="margin:0 0 6px;">${item.asset.name}</p>
                    <p style="margin:0;color:#6b7774;">${item.asset.department.name}</p>
                  </div>
                </div>`
            )
            .join("")}
        </div>
        <script>window.print()</script>
      </body></html>
    `);
    popup.document.close();
  };

  const exportPdf = () => {
    if (batch.length === 0) return;
    const config = templateMap[template];
    const pdf = new jsPDF({ unit: "mm", format: "a4" });
    const margin = 10;
    const gap = 4;
    const capacity = config.columns * config.rows;

    batch.forEach((item, index) => {
      if (index > 0 && index % capacity === 0) pdf.addPage();
      const local = index % capacity;
      const column = local % config.columns;
      const row = Math.floor(local / config.columns);
      const x = margin + column * (config.width + gap);
      const y = margin + row * (config.height + gap);
      pdf.setDrawColor(219, 229, 225);
      pdf.setFillColor(253, 253, 253);
      pdf.roundedRect(x, y, config.width, config.height, 1.5, 1.5, "FD");
      pdf.addImage(item.dataUrl, "PNG", x + 4, y + 4, config.qr, config.qr);
      pdf.setFont("courier", "bold");
      pdf.setFontSize(8);
      pdf.text(item.asset.code, x + config.qr + 8, y + 10, { maxWidth: config.width - config.qr - 12 });
      pdf.setFont("courier", "normal");
      pdf.setFontSize(7);
      pdf.text(item.asset.name, x + config.qr + 8, y + 18, { maxWidth: config.width - config.qr - 12 });
      pdf.text(item.asset.department.name, x + config.qr + 8, y + config.height - 8, { maxWidth: config.width - config.qr - 12 });
    });

    pdf.save(`etiquetas-patrimonio360-${template}.pdf`);
  };

  return (
    <>
      <SectionHeader
        title="Geração de QR Codes"
        eyebrow="etiquetas patrimoniais"
        action={<Badge tone="success">{selectedIds.length} bens selecionados</Badge>}
      />
      <div className="grid gap-4 xl:grid-cols-[460px_1fr]">
        <Panel className="p-5">
          {assets.length === 0 ? (
            <Skeleton lines={4} />
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Tamanho QR">
                  <CustomSelect
                    value={size}
                    onChange={setSize}
                    options={[
                      { label: "Pequeno 180px", value: "180" },
                      { label: "Médio 260px", value: "260" },
                      { label: "Grande 420px", value: "420" }
                    ]}
                  />
                </Field>
                <Field label="Template">
                  <CustomSelect value={template} onChange={(value) => setTemplate(value as keyof typeof templateMap)} options={templateOptions} />
                </Field>
              </div>

              <div className="rounded-md border border-line bg-white/70 p-3">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-[11px] uppercase text-muted">Seleção em lote</p>
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setSelectedIds(assets.map((asset) => asset.id))}>
                      Todos
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setSelectedIds([])}>
                      Limpar
                    </Button>
                  </div>
                </div>
                <div className="max-h-[360px] space-y-2 overflow-auto pr-1">
                  {assets.map((asset) => (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => toggleAsset(asset.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-md border p-3 text-left transition ${
                        selectedAssets.has(asset.id) ? "border-civic bg-civic/10" : "border-line bg-white/70 hover:border-civic"
                      }`}
                    >
                      <span>
                        <span className="block font-semibold">{asset.code}</span>
                        <span className="block text-sm text-muted">{asset.name}</span>
                      </span>
                      <span className="rounded border border-line bg-white px-2 py-1 font-mono text-[11px] uppercase text-muted">
                        {selectedAssets.has(asset.id) ? "selecionado" : "incluir"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <Button type="button" variant="secondary" onClick={download} disabled={!selected}>
                  <Download className="h-4 w-4" />
                  PNG
                </Button>
                <Button type="button" variant="secondary" onClick={print} disabled={batch.length === 0}>
                  <Printer className="h-4 w-4" />
                  Imprimir
                </Button>
                <Button type="button" className="col-span-2" onClick={exportPdf} disabled={batch.length === 0}>
                  <FileDown className="h-4 w-4" />
                  Gerar PDF de etiquetas
                </Button>
              </div>
            </div>
          )}
        </Panel>
        <Panel className="p-8">
          <div className="mb-4 flex items-center gap-2">
            <Layers3 className="h-5 w-5 text-civic" />
            <h2 className="text-lg font-semibold">Prévia do lote</h2>
          </div>
          {loadingBatch ? (
            <Skeleton lines={5} />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {batch.map((item) => (
                <div key={item.asset.id} className="rounded-md border border-line bg-white p-4 shadow-tight">
                  <img src={item.dataUrl} alt={`QR Code ${item.asset.code}`} className="mx-auto h-36 w-36" />
                  <h3 className="mt-4 text-center font-mono text-sm font-semibold">{item.asset.code}</h3>
                  <p className="mt-1 text-center text-sm text-muted">{item.asset.name}</p>
                  <p className="mt-2 text-center font-mono text-[11px] uppercase text-muted">{item.asset.department?.name}</p>
                </div>
              ))}
              {batch.length === 0 ? (
                <div className="col-span-full rounded-md border border-dashed border-line p-8 text-center text-muted">
                  <QrCode className="mx-auto mb-3 h-12 w-12" />
                  Selecione bens para gerar etiquetas.
                </div>
              ) : null}
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
