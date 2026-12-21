export default function Loading() {
  return (
    <div className="flex flex-col gap-3" role="status" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-2/3 animate-pulse rounded-lg bg-surface-2" />
      <div className="h-28 animate-pulse rounded-2xl bg-surface-2" />
      <div className="h-20 animate-pulse rounded-2xl bg-surface-2" />
      <div className="h-20 animate-pulse rounded-2xl bg-surface-2" />
    </div>
  );
}
