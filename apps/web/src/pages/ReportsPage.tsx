import { useEffect, useState } from "react";
import { FileDown, FileSpreadsheet, FileText } from "lucide-react";
import jsPDF from "jspdf";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Field } from "../components/ui/Field";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { useSettings } from "../context/SettingsContext";
import { api, dateLabel, downloadText } from "../lib/api";
import type { GeneratedReport } from "../types";

const reportTypes = [
  { label: "Bens patrimoniais", value: "assets" },
  { label: "Departamentos", value: "departments" },
  { label: "Manutenções", value: "maintenance" },
  { label: "Inventários", value: "inventory" },
  { label: "Transferências", value: "transfers" },
  { label: "Auditoria", value: "audit" }
];

export function ReportsPage() {
  const { getSetting } = useSettings();
  const [type, setType] = useState("assets");
  const [format, setFormat] = useState("PDF");
  const [history, setHistory] = useState<GeneratedReport[]>([]);
  const [message, setMessage] = useState("");

  const load = async () => {
    const response = await api<{ data: GeneratedReport[] }>("/api/reports");
    setHistory(response.data);
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    const configuredFormat = getSetting("sistema", "formatoRelatorio", "PDF");
    setFormat(configuredFormat === "XLS" ? "XLSX" : configuredFormat);
  }, [getSetting]);

  const generate = async () => {
    const response = await api<{ title: string; report: GeneratedReport; rows: Record<string, unknown>[] }>("/api/reports/generate", {
      method: "POST",
      json: { type, format }
    });

    if (format === "PDF") {
      const doc = new jsPDF();
      doc.setFontSize(16);
      doc.text(response.title, 14, 18);
      doc.setFontSize(9);
      response.rows.slice(0, 32).forEach((row, index) => {
        doc.text(`${index + 1}. ${JSON.stringify(row).slice(0, 95)}`, 14, 30 + index * 7);
      });
      doc.save(response.report.filename.replace(/\.\w+$/, ".pdf"));
    } else if (format === "XLSX") {
      const html = [
        "<table>",
        ...response.rows.map((row) => `<tr><td>${escapeHtml(JSON.stringify(row))}</td></tr>`),
        "</table>"
      ].join("");
      downloadText(
        response.report.filename.replace(/\.\w+$/, ".xls"),
        html,
        "application/vnd.ms-excel;charset=utf-8"
      );
    } else {
      const csv = response.rows.map((row) => JSON.stringify(row)).join("\n");
      downloadText(response.report.filename.replace(/\.\w+$/, ".csv"), csv, "text/csv;charset=utf-8");
    }

    setMessage("Relatório gerado e registrado no histórico.");
    await load();
  };

  return (
    <>
      <SectionHeader title="Sistema de Relatórios Avançado" eyebrow="PDF, Excel e CSV" />
      <div className="grid gap-4 lg:grid-cols-[420px_1fr]">
        <Panel className="p-5">
          <div className="space-y-4">
            <Field label="Tipo">
              <CustomSelect value={type} onChange={setType} options={reportTypes} />
            </Field>
            <Field label="Formato">
              <CustomSelect
                value={format}
                onChange={setFormat}
                options={[
                  { label: "PDF", value: "PDF" },
                  { label: "Excel", value: "XLSX" },
                  { label: "CSV", value: "CSV" }
                ]}
              />
            </Field>
            {message ? <p className="rounded-md border border-civic/20 bg-civic/10 p-3 text-sm text-civic">{message}</p> : null}
            <Button className="w-full" onClick={generate}>
              {format === "XLSX" ? <FileSpreadsheet className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
              Gerar relatório
            </Button>
          </div>
        </Panel>
        <Panel className="p-5">
          <h2 className="mb-4 text-lg font-semibold">Histórico de relatórios</h2>
          <div className="space-y-3">
            {history.map((report) => (
              <div key={report.id} className="flex flex-col gap-3 rounded-md border border-line bg-white/70 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold">{report.filename}</p>
                  <p className="font-mono text-xs uppercase text-muted">
                    {report.type} · {dateLabel(report.createdAt)} · {report.user?.name ?? "sistema"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge>{report.format}</Badge>
                  <a href={`/api/reports/${report.id}/download`} target="_blank">
                    <Button variant="secondary" size="sm">
                      <FileDown className="h-4 w-4" />
                      Baixar
                    </Button>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => {
    const map: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };
    return map[char];
  });
}
