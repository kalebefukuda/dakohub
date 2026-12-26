/** Same shape as the sales screen, so nothing jumps when the parts arrive. */
export default function Loading() {
  return (
    <div data-counter="" aria-label="Carregando" className="flex min-h-0 flex-1 animate-pulse bg-surface motion-reduce:animate-none">
      <div className="min-w-0 flex-1">
        <div className="border-b border-line px-4 py-3 md:pl-6"><div className="h-11 rounded-[10px] bg-[#eeeff4]" /></div>
        <div className="divide-y divide-line">
          {Array.from({ length: 12 }, (_, i) => (
            <div key={i} className="flex h-12 items-center gap-4 px-4 md:px-6">
              <div className="size-9 rounded-lg bg-[#eeeff4]" /><div className="h-3.5 w-2/5 rounded bg-[#eeeff4]" /><div className="ml-auto h-3.5 w-16 rounded bg-[#eeeff4]" />
            </div>
          ))}
        </div>
      </div>
      <div className="hidden w-[360px] border-l border-line lg:block xl:w-[392px]" />
    </div>
  );
}
