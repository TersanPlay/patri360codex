import { Panel } from "./Panel";

export function TableShell({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <Panel className={`overflow-hidden p-0 ${className}`}>{children}</Panel>;
}
