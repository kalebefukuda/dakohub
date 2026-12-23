export default function Loading() {
  return (
    <div aria-label="Carregando" className="animate-pulse motion-reduce:animate-none">
      <div className="mb-7 h-8 w-48 rounded-lg bg-line" />
      <div className="mb-4 h-10 max-w-sm rounded-[10px] bg-subtle" />
      <div className="card divide-y divide-line overflow-hidden">
        <div className="h-10 bg-subtle" />
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="flex h-14 items-center justify-between px-4">
            <div className="h-3.5 w-1/2 rounded bg-line" />
            <div className="h-3.5 w-16 rounded bg-line" />
          </div>
        ))}
      </div>
    </div>
  );
}
