/** Same shape as the sales screen, so nothing jumps when the parts arrive. */
export default function Loading() {
  const gray = "rounded bg-[#eeeff4]";
  return (
    <div data-counter="" aria-label="Carregando" className="flex min-h-0 flex-1 animate-pulse motion-reduce:animate-none">
      <div className="flex min-w-0 flex-1 flex-col max-lg:bg-surface lg:px-5 lg:pb-5">
        <div className="flex gap-2 px-4 py-3 lg:px-0"><div className="h-10 flex-1 rounded-[10px] border border-line bg-surface" /><div className="h-10 w-72 rounded-[10px] border border-line bg-surface max-sm:hidden" /></div>
        <div className="min-h-0 flex-1 divide-y divide-line overflow-hidden bg-surface lg:rounded-card lg:border lg:border-line">
          {Array.from({ length: 16 }, (_, i) => (
            <div key={i} className="flex h-11 items-center gap-4 px-4">
              <div className={`h-4 w-12 ${gray}`} /><div className={`size-8 ${gray}`} /><div className={`h-3.5 w-2/5 ${gray}`} /><div className={`ml-auto h-3.5 w-16 ${gray}`} />
            </div>
          ))}
        </div>
      </div>
      <div className="hidden w-[340px] border-l border-line bg-surface lg:block xl:w-[372px]" />
    </div>
  );
}
