import { ArrowRightLeft, Eye, QrCode } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Panel } from "../ui/Panel";
import { currency } from "../../lib/api";
import type { Asset } from "../../types";

function statusTone(status: string) {
  if (status === "ATIVO") return "success";
  if (status === "MANUTENCAO") return "warning";
  if (status === "BAIXADO") return "danger";
  return "neutral";
}

function categoryLabel(asset: Asset) {
  return asset.categoryRef ? `${asset.categoryRef.code} - ${asset.categoryRef.name}` : asset.category;
}

export function AssetTable({ assets }: { assets: Asset[] }) {
  return (
    <Panel className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-left">
          <thead className="border-b border-line bg-white/72 font-mono text-[11px] uppercase text-muted">
            <tr>
              <th className="px-4 py-3">Código</th>
              <th className="px-4 py-3">Bem</th>
              <th className="px-4 py-3">Departamento</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3">Anexos</th>
              <th className="px-4 py-3">Valor</th>
              <th className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            {assets.map((asset) => (
              <tr key={asset.id} className="border-b border-line/70 transition hover:bg-white/72">
                <td className="px-4 py-3 font-mono text-xs text-civic">{asset.code}</td>
                <td className="px-4 py-3">
                  <p className="font-semibold">{asset.name}</p>
                  <p className="text-sm text-muted">{categoryLabel(asset)}</p>
                </td>
                <td className="px-4 py-3 text-sm text-muted">{asset.department?.name}</td>
                <td className="px-4 py-3">
                  <Badge tone={statusTone(asset.status)}>{asset.status}</Badge>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-muted">{asset.files?.length ?? 0}</td>
                <td className="px-4 py-3 font-mono text-sm">{currency(asset.value)}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap justify-end gap-2">
                    <Link to={`/app/bens/${asset.id}`}>
                      <Button variant="secondary" size="sm">
                        <Eye className="h-4 w-4" />
                        Detalhes
                      </Button>
                    </Link>
                    <Link to={`/app/qrcodes?assetId=${asset.id}`}>
                      <Button variant="secondary" size="sm">
                        <QrCode className="h-4 w-4" />
                        QR
                      </Button>
                    </Link>
                    <Link to={`/app/transferencias?assetId=${asset.id}`}>
                      <Button variant="secondary" size="sm" disabled={asset.status === "BAIXADO"}>
                        <ArrowRightLeft className="h-4 w-4" />
                        Transferir
                      </Button>
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {assets.length === 0 ? <div className="p-8 text-center text-muted">Nenhum bem encontrado.</div> : null}
    </Panel>
  );
}
