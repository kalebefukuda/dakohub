/** Same shape as the sales screen, so nothing jumps when the parts arrive. */
export default function Loading() {
  const gray = "rounded bg-[#eeeff4]";
  return (
    <div data-counter="" aria-label="Carregando" className="flex min-h-0 flex-1 animate-pulse motion-reduce:animate-none">
      <div className="flex min-w-0 flex-1 flex-col lg:px-5 lg:pb-4">
        <div className="flex items-center justify-between gap-5 px-4 py-3 lg:px-0 lg:py-4">
          <div className={`h-5 w-32 max-sm:hidden ${gray}`} /><div className="h-11 flex-1 rounded-[10px] border border-line sm:max-w-[600px] md:h-[34px]" />
        </div>
        <div className="min-h-0 flex-1 divide-y divide-line overflow-hidden lg:rounded-card lg:border lg:border-line">
          <div className="h-9 bg-subtle max-lg:hidden" />
          {Array.from({ length: 18 }, (_, i) => (
            <div key={i} className="flex h-14 items-center gap-3 px-4 lg:h-10">
              <div className={`h-4 w-12 max-lg:hidden ${gray}`} /><div className={`size-11 lg:size-7 ${gray}`} /><div className={`h-3 w-2/5 ${gray}`} /><div className={`ml-auto h-3 w-16 ${gray}`} />
            </div>
          ))}
        </div>
      </div>
      <div className="my-4 mr-4 hidden w-[364px] rounded-[20px] border border-line bg-canvas lg:block" />
    </div>
  );
}
