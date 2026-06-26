import { Button } from "./Button";
import type { PageMeta } from "../../types";

export function Pagination({
  meta,
  onPageChange,
  disabled = false
}: {
  meta: PageMeta;
  onPageChange: (page: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="font-mono text-[11px] uppercase text-muted">
        Página {meta.page} de {meta.pageCount} · {meta.total} registros
      </span>
      <Button type="button" size="sm" variant="secondary" disabled={disabled || meta.page <= 1} onClick={() => onPageChange(meta.page - 1)}>
        Anterior
      </Button>
      <Button type="button" size="sm" variant="secondary" disabled={disabled || meta.page >= meta.pageCount} onClick={() => onPageChange(meta.page + 1)}>
        Próxima
      </Button>
    </div>
  );
}
