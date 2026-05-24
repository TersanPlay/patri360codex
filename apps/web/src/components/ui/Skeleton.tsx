export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: lines }).map((_, index) => (
        <div key={index} className="h-5 animate-pulse rounded bg-[#edf3f1]" style={{ width: `${96 - index * 12}%` }} />
      ))}
    </div>
  );
}
