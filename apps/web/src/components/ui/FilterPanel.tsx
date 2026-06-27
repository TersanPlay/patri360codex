import { RotateCcw } from "lucide-react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Panel } from "./Panel";

export function FilterPanel({
  title = "Filtros",
  description,
  count,
  onClear,
  gridClassName,
  children
}: {
  title?: string;
  description?: string;
  count?: string | number;
  onClear?: () => void;
  gridClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <Panel className="relative z-20 mb-4 overflow-visible p-5">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-semibold text-graphite">{title}</h2>
          {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {count !== undefined ? <Badge>{count}</Badge> : null}
          {onClear ? (
            <Button type="button" variant="secondary" size="sm" onClick={onClear}>
              <RotateCcw className="h-4 w-4" />
              Limpar
            </Button>
          ) : null}
        </div>
      </div>
      <div className={gridClassName ?? "grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"}>{children}</div>
    </Panel>
  );
}
