import { ChevronLeft, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatQuantity, initials } from "@/lib/format";

/** `back` is the list this screen came from. */
export function PageHeader({ title, back, children, action, badge }: { title: string; back?: string; children?: ReactNode; action?: ReactNode; badge?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
      <div className="flex min-w-0 items-start gap-2">
        {back && (
          <Link href={back} aria-label="Voltar" className="-ml-2 grid size-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-subtle hover:text-ink">
            <ChevronLeft size={22} aria-hidden />
          </Link>
        )}
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 min-h-9 text-xl font-semibold leading-7 tracking-[-0.03em] [overflow-wrap:anywhere] md:min-h-8">{title}{badge}</h1>
          {children && <p className="max-w-[110ch] text-sm text-muted">{children}</p>}
        </div>
      </div>
      {action && <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:[&>*:not(:only-child)]:flex-1 max-sm:[&>*:not(:only-child)]:px-3 md:gap-2.5">{action}</div>}
    </header>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="grid content-start gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="text-[13px] text-muted">{hint}</span>}
    </label>
  );
}

type ChoicesProps<T extends string> = {
  label: string; name: string; options: { value: T; label: string; hint?: string; icon?: ReactNode }[];
  value?: T; defaultValue?: T; onChange?: (value: T) => void; columns?: string;
  /** The icon over the words, for three in a narrow space. */
  stacked?: boolean;
};

/** A few options, all in sight, instead of a list that has to be opened. */
export function Choices<T extends string>({ label, name, options, value, defaultValue, onChange, columns = "grid-cols-2", stacked }: ChoicesProps<T>) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className={`grid gap-2 ${columns}`}>
        {options.map((option) => (
          <label
            key={option.value}
            className={`relative flex cursor-pointer rounded-[10px] border border-[#d3d4e0] px-3 font-medium transition-colors hover:border-[#a9abc0] has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent-strong has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${stacked ? "min-h-20 flex-col items-center justify-center gap-1.5 py-3 text-center text-[13px] sm:text-sm" : "min-h-12 items-center gap-2.5 py-2 text-sm"}`}
          >
            <input
              type="radio" className="absolute inset-0 opacity-0" name={name} value={option.value}
              {...(onChange ? { checked: value === option.value, onChange: () => onChange(option.value) } : { defaultChecked: defaultValue === option.value })}
            />
            {option.icon}
            <span className="min-w-0">{option.label}{option.hint && <span className="block text-[13px] font-normal text-muted">{option.hint}</span>}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** The block everything on a screen sits in. What is inside brings its own padding, so a list touches the edges. `top` stays over the frame. */
export function Panel({ title, hint, action, top, footer, children, className = "" }: {
  title?: ReactNode; hint?: ReactNode; action?: ReactNode; /** Search and filters. */ top?: ReactNode; footer?: ReactNode; children: ReactNode; className?: string;
}) {
  const block = (
    <section className={`card min-w-0 overflow-clip ${className}`}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-3.5">
          <div className="min-w-0">
            <h2 className="section-title">{title}</h2>
            {hint && <p className="text-sm text-muted">{hint}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
      {footer}
    </section>
  );
  return top ? <div className="min-w-0">{top}{block}</div> : block;
}

export const PanelBody = ({ children, className = "" }: { children: ReactNode; className?: string }) => <div className={`p-4 ${className}`}>{children}</div>;

/** Filters and search over a list, stacked on a phone. */
export function ListTop({ search, children }: { search?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-col gap-2.5 lg:flex-row lg:flex-wrap lg:items-center">
      {search && <div className="lg:order-last lg:ml-auto lg:w-[280px] lg:shrink-0">{search}</div>}
      {children}
    </div>
  );
}

export function Empty({ title, children, icon, action }: { title: string; children?: ReactNode; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div className="px-6 py-12 text-center">
      {icon && <span className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent">{icon}</span>}
      <p className="font-semibold">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-[46ch] text-muted">{children}</p>}
      {action && <div className="mt-5 flex justify-center gap-3">{action}</div>}
    </div>
  );
}

export type Tone = "neutral" | "accent" | "success" | "warning" | "danger";
const tones: Record<Tone, string> = {
  neutral: "bg-[#eeeff4] text-muted",
  accent: "bg-accent-soft text-accent-strong",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
};

/** The color helps, but the text alone must say it all. */
export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-medium leading-5 tracking-normal ${tones[tone]}`}>
      {children}
    </span>
  );
}

/** The number of a record, always first in its row. */
export const Code = ({ children }: { children: ReactNode }) => (
  <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 font-mono text-[11px] font-medium leading-4 text-accent">{children}</span>
);

const tints = ["bg-[#e4eefb] text-[#2a5f9e]", "bg-[#e2f2f0] text-[#1b6f68]", "bg-[#f0e9fb] text-[#6a45a8]", "bg-[#fdeede] text-[#a85a14]", "bg-[#e9f3e2] text-[#46752b]", "bg-[#fbe8e6] text-[#a3453a]"];

/** In the place of a picture of someone. The same name always gets the same color. */
export function Initials({ name }: { name: string }) {
  const sum = [...name].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  return <span aria-hidden className={`grid size-full place-items-center text-[11px] font-semibold ${tints[sum % tints.length]}`}>{initials(name)}</span>;
}

/** How a row starts: its number, its picture and its name. A phone has no space for the number, so it goes in a `Sub`. */
export function Lead({ code, picture, children }: { code?: ReactNode; picture?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      {code && <span className="hidden shrink-0 lg:flex"><Code>{code}</Code></span>}
      {picture && <span className="size-9 shrink-0 overflow-hidden rounded-[9px] ring-1 ring-line lg:size-7 lg:rounded-[7px]">{picture}</span>}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** How many there are in a store. The dot tells it from afar. */
export function StockCount({ quantity }: { quantity: number }) {
  const [dot, text] = quantity > 0 ? ["bg-[#1f9d61]", ""] : quantity < 0 ? ["bg-danger", "text-danger"] : ["bg-[#d3d4e0]", "text-[#73758a]"];
  return <span className={`flex items-center gap-2 tabular-nums ${text}`}><span aria-hidden className={`size-1.5 rounded-full ${dot}`} /> {formatQuantity(quantity)}</span>;
}

export const IconTile = ({ tone = "accent", children }: { tone?: Tone; children: ReactNode }) => (
  <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-xl ${tones[tone]}`}>{children}</span>
);

/** Something to pay attention to. */
export function Notice({ tone = "accent", title, children, role }: { tone?: Tone; title?: string; children?: ReactNode; role?: "status" }) {
  return (
    <div role={role} className={`rounded-xl px-4 py-3 ${tones[tone]}`}>
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={title ? "text-ink" : ""}>{children}</div>}
    </div>
  );
}

export type Stat = { label: string; value: string; hint?: string; tone?: "danger" | "success"; href?: string };

export function Stats({ items }: { items: Stat[] }) {
  return (
    <dl className={`mb-5 grid grid-cols-2 gap-3 md:gap-4 ${items.length === 3 ? "md:grid-cols-3" : "lg:grid-cols-4"}`}>
      {items.map(({ label, value, hint, tone, href }, index) => (
        <div
          key={label}
          className={`card relative px-4 py-3.5 ${href ? "transition-colors hover:border-[#a9abc0]" : ""} ${items.length === 3 && index === 2 ? "col-span-2 md:col-span-1" : ""}`}
        >
          <dt className="text-sm text-muted">{href ? <Link href={href} className="after:absolute after:inset-0 after:rounded-card">{label}</Link> : label}</dt>
          <dd className={`mt-0.5 text-xl font-bold tracking-[-0.03em] tabular-nums md:text-2xl ${tone === "danger" ? "text-danger" : tone === "success" ? "text-success" : ""}`}>{value}</dd>
          {hint && <dd className="text-[13px] text-muted">{hint}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Label and value, one under the other. */
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-line px-4">
      {items.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-6 py-3">
          <dt className="shrink-0 text-muted">{label}</dt><dd className="text-right font-medium [overflow-wrap:anywhere]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Where something is in a sequence. */
export function Steps({ label, steps, current }: { label: string; steps: string[]; current: number }) {
  return (
    <ol className="flex items-start" aria-label={label}>
      {steps.map((step, index) => {
        const done = index < current;
        const here = index === current;
        return (
          <li key={step} aria-current={here ? "step" : undefined} className="relative flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
            {index > 0 && <span aria-hidden className={`absolute right-[calc(50%+16px)] top-[15px] h-0.5 w-[calc(100%-32px)] ${index <= current ? "bg-accent" : "bg-line"}`} />}
            <span
              aria-hidden
              className={`relative grid size-8 place-items-center rounded-full border-2 text-[13px] font-bold tabular-nums ${
                done ? "border-accent bg-accent text-white" : here ? "border-accent bg-surface text-accent" : "border-line bg-surface text-muted"
              }`}
            >
              {index + 1}
            </span>
            <span className={`w-full truncate text-[11px] tracking-tight md:px-1 md:text-[13px] ${here ? "font-semibold text-accent-strong" : "text-muted"}`}>{step}</span>
          </li>
        );
      })}
    </ol>
  );
}

type Wide = boolean | "xl";
const fromWidth = (wide?: Wide) => (wide === "xl" ? "hidden xl:table-cell" : wide ? "hidden lg:table-cell" : "");

export type Column = {
  label: string;
  /** Tailwind width, such as w-32. The column without one takes the rest. */
  width?: string;
  right?: boolean;
  /** Left out on phones, where the first column repeats what matters. With "xl", also on small computers. */
  wide?: Wide;
  /** Read out loud but not shown, such as over a button. */
  silent?: boolean;
  icon?: LucideIcon;
};

/** Every list of records, always inside a Panel. On phones it keeps only the columns that fit. */
export function Table({ columns, children }: { columns: Column[]; children: ReactNode }) {
  return (
    <table className="w-full table-fixed text-sm">
      <thead className="border-b border-line bg-subtle">
        <tr>
          {columns.map((column) => (
            <th
              key={column.label} scope="col"
              className={`h-9 px-3 text-xs font-semibold first:pl-4 lg:not-first:border-l lg:not-first:border-line ${column.width ?? ""} ${fromWidth(column.wide)}`}
            >
              {column.silent ? <span className="sr-only">{column.label}</span> : (
                <span className={`flex items-center gap-1.5 ${column.right ? "justify-end" : ""}`}>
                  {column.icon && <column.icon size={14} strokeWidth={1.9} aria-hidden className="shrink-0 text-muted max-lg:hidden" />} {column.label}
                </span>
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-line">{children}</tbody>
    </table>
  );
}

export function Row({ children, link }: { children: ReactNode; /** The row holds a RowLink. */ link?: boolean }) {
  return <tr className={link ? "relative transition-colors hover:bg-subtle" : ""}>{children}</tr>;
}

export function Cell({ children, right, wide, muted, strong }: { children?: ReactNode; right?: boolean; wide?: Wide; muted?: boolean; strong?: boolean }) {
  return (
    <td
      className={`h-14 px-3 py-2 align-middle [overflow-wrap:anywhere] first:pl-4 lg:h-10 lg:py-1.5 lg:text-[13px] lg:not-first:border-l lg:not-first:border-line ${right ? "text-right tabular-nums" : ""} ${fromWidth(wide)} ${muted ? "text-muted" : ""} ${strong ? "font-medium" : ""}`}
    >
      {children}
    </td>
  );
}

/** Makes the whole row clickable, with a single link for keyboard and screen readers. A button in the row needs `relative`. */
export function RowLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent">{children}</Link>;
}

/** Second line of a cell. With `phone`, it stands in for the columns hidden there, or up to "xl". */
export function Sub({ children, phone }: { children: ReactNode; phone?: Wide }) {
  return <span className={`block text-[13px] font-normal text-muted lg:text-xs ${phone === "xl" ? "xl:hidden" : phone ? "lg:hidden" : ""}`}>{children}</span>;
}
