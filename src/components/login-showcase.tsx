import { CircleCheck, CookingPot, Fan, Flame, Refrigerator, Store, WashingMachine, Wrench, ShoppingCart } from "lucide-react";

const parts = [
  { icon: Refrigerator, name: "Termostato da geladeira" },
  { icon: WashingMachine, name: "Correia da lavadora" },
  { icon: CookingPot, name: "Borracha da panela" },
  { icon: Flame, name: "Botão do fogão" },
  { icon: Fan, name: "Hélice do ventilador" },
];
const covers = [
  { icon: ShoppingCart, name: "Vendas e caixa" },
  { icon: Store, name: "Estoque das duas lojas" },
  { icon: Wrench, name: "Consertos" },
];
/** The middle of each row, in a drawing 100 high. */
const rows = parts.map((_, index) => ((index + 0.5) * 100) / parts.length);
const thread = (y: number) => `M0 ${y} C 50 ${y}, 50 50, 100 50`;

/** The brand side of the sign-in screen: parts from the shelf becoming a sale. Only decoration, and only on wide screens. */
export function LoginShowcase() {
  return (
    <aside aria-hidden className="relative isolate hidden flex-col justify-between gap-8 overflow-hidden rounded-[20px] bg-accent p-8 text-white lg:flex xl:p-14">
      {/* A lighter spot of the same blue, and the roof of the store's logo. */}
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(90%_70%_at_100%_0%,#5a5dd0_0%,transparent_70%)]" />
      <div className="absolute -bottom-[6%] -right-[22%] -z-10 aspect-[5/2] w-[125%] bg-white/[0.07] [mask:url(/logo-simbolo.svg)_center/contain_no-repeat]" />

      <div className="grid flex-1 place-items-center">
        <div className="grid h-80 w-full max-w-[620px] grid-cols-[auto_minmax(24px,1fr)_auto] items-center">
          <ul className="grid h-full grid-rows-5 items-center justify-items-end">
            {parts.map(({ icon: Icon, name }) => (
              <li key={name} className="flex h-10 items-center gap-2.5 whitespace-nowrap rounded-xl bg-white px-3.5 text-[13px] font-medium text-ink shadow-lg shadow-black/15">
                <Icon size={16} strokeWidth={1.8} className="text-accent" /> {name}
              </li>
            ))}
          </ul>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full" fill="none">
            {rows.map((y, index) => (
              <g key={y} stroke="white">
                <path d={thread(y)} strokeOpacity="0.4" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                <path d={thread(y)} pathLength="100" strokeDasharray="7 200" strokeDashoffset="8" strokeLinecap="round" strokeWidth="1.1" className="motion-safe:animate-[thread_5s_linear_infinite]" style={{ animationDelay: `${index * 1.1}s` }} />
              </g>
            ))}
          </svg>
          <div className="flex items-center gap-3 whitespace-nowrap rounded-2xl bg-white p-4 text-ink shadow-xl shadow-black/20 ring-4 ring-white/25">
            <span className="grid size-10 place-items-center rounded-xl bg-success-soft text-success"><CircleCheck size={20} strokeWidth={1.9} /></span>
            <span>
              <span className="block text-sm font-semibold">Venda feita</span>
              <span className="hidden text-[13px] text-muted xl:block">e o estoque já baixou</span>
            </span>
          </div>
        </div>
      </div>

      <div>
        <p className="max-w-[14ch] text-[34px] font-bold leading-[1.1] tracking-[-0.035em] xl:text-[42px]">Achou a peça, fechou a venda.</p>
        <ul className="mt-6 flex flex-wrap gap-2.5">
          {covers.map(({ icon: Icon, name }) => (
            <li key={name} className="flex h-9 items-center gap-2 whitespace-nowrap rounded-full border border-white/25 bg-white/10 px-3.5 text-[13px] font-medium"><Icon size={15} strokeWidth={1.8} /> {name}</li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
