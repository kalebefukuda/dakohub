import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatQuantity } from "@/lib/format";

/** `back` is the list this screen came from. */
export function PageHeader({ title, back, children, action, badge }: { title: string; back?: string; children?: ReactNode; action?: ReactNode; badge?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 md:mb-6">
      <div className="flex min-w-0 items-start gap-2">
        {back && (
          <Link href={back} aria-label="Voltar" className="-ml-2 grid size-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-subtle hover:text-ink">
            <ChevronLeft size={22} aria-hidden />
          </Link>
        )}
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[22px] font-semibold leading-9 tracking-[-0.03em] [overflow-wrap:anywhere] md:text-2xl md:leading-9">{title}{badge}</h1>
          {children && <p className="max-w-[70ch] text-muted">{children}</p>}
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

/** The block everything on a screen sits in. What is inside brings its own padding, so a list touches the edges. */
export function Panel({ title, hint, action, top, footer, children, className = "" }: {
  title?: ReactNode; hint?: ReactNode; action?: ReactNode; /** Search and filters. */ top?: ReactNode; footer?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <section className={`card min-w-0 overflow-clip ${className}`}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-3.5 md:px-5">
          <div className="min-w-0">
            <h2 className="section-title">{title}</h2>
            {hint && <p className="text-sm text-muted">{hint}</p>}
          </div>
          {action}
        </div>
      )}
      {top}
      {children}
      {footer}
    </section>
  );
}

export const PanelBody = ({ children, className = "" }: { children: ReactNode; className?: string }) => <div className={`p-4 md:p-5 ${className}`}>{children}</div>;

/** Search beside the filters, stacked on a phone. */
export function ListTop({ search, children }: { search?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col border-b border-line lg:flex-row lg:items-center lg:gap-6">
      {search && <div className={`p-3 lg:order-last lg:ml-auto lg:w-64 lg:shrink-0 2xl:w-80 lg:py-2 ${children ? "" : "lg:w-full"}`}>{search}</div>}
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

/** How many there are in a store. The dot tells it from afar. */
export function StockCount({ quantity }: { quantity: number }) {
  const [dot, text] = quantity > 0 ? ["bg-[#1f9d61]", ""] : quantity < 0 ? ["bg-danger", "text-danger"] : ["bg-[#d3d4e0]", "text-[#73758a]"];
  return <span className={`inline-flex items-center gap-2 tabular-nums ${text}`}><span aria-hidden className={`size-1.5 rounded-full ${dot}`} /> {formatQuantity(quantity)}</span>;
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
          className={`card relative px-4 py-3.5 md:px-5 ${href ? "transition-colors hover:border-[#a9abc0]" : ""} ${items.length === 3 && index === 2 ? "col-span-2 md:col-span-1" : ""}`}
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
    <dl className="divide-y divide-line px-4 md:px-5">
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

export type Column = {
  label: string;
  /** Tailwind width, such as w-32. The column without one takes the rest. */
  width?: string;
  right?: boolean;
  /** Left out on phones, where the first column repeats what matters. */
  wide?: boolean;
  /** Read out loud but not shown, such as over a button. */
  silent?: boolean;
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
              className={`h-10 px-3 text-xs font-medium text-muted first:pl-4 last:pr-4 md:first:pl-5 md:last:pr-5 ${column.right ? "text-right" : "text-left"} ${column.width ?? ""} ${column.wide ? "hidden lg:table-cell" : ""}`}
            >
              {column.silent ? <span className="sr-only">{column.label}</span> : column.label}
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

export function Cell({ children, right, wide, muted, strong }: { children?: ReactNode; right?: boolean; wide?: boolean; muted?: boolean; strong?: boolean }) {
  return (
    <td
      className={`h-14 px-3 py-2.5 align-middle [overflow-wrap:anywhere] first:pl-4 last:pr-4 md:first:pl-5 md:last:pr-5 ${right ? "text-right tabular-nums" : ""} ${wide ? "hidden lg:table-cell" : ""} ${muted ? "text-muted" : ""} ${strong ? "font-semibold" : ""}`}
    >
      {children}
    </td>
  );
}

/** Makes the whole row clickable, with a single link for keyboard and screen readers. A button in the row needs `relative`. */
export function RowLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent">{children}</Link>;
}

/** Second line of a cell. With `phone`, it stands in for the columns hidden there. */
export function Sub({ children, phone }: { children: ReactNode; phone?: boolean }) {
  return <span className={`block text-[13px] font-normal text-muted ${phone ? "lg:hidden" : ""}`}>{children}</span>;
}
