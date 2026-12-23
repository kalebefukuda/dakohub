import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export function PageHeader({ title, children, action, badge }: { title: string; children?: ReactNode; action?: ReactNode; badge?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xl font-semibold leading-tight tracking-[-0.03em]">{title}{badge}</h1>
        {children && <p className="mt-1 max-w-[70ch] text-muted">{children}</p>}
      </div>
      {action}
    </header>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="-mt-2 mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
      <ArrowLeft size={16} aria-hidden /> {children}
    </Link>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="grid content-start gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="text-sm text-muted">{hint}</span>}
    </label>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card px-6 py-12 text-center">
      <p className="font-semibold">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-[46ch] text-muted">{children}</p>}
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

export type Column = {
  label: string;
  /** Tailwind width, such as w-32. The column without one takes the rest. */
  width?: string;
  right?: boolean;
  /** Left out on phones, where the first column repeats what matters. */
  wide?: boolean;
};

/** Every list of records. On phones it keeps only the columns that fit. */
export function Table({ columns, children }: { columns: Column[]; children: ReactNode }) {
  return (
    <div className="card overflow-hidden">
      <table className="w-full table-fixed text-sm">
        <thead className="border-b border-line bg-subtle">
          <tr>
            {columns.map((column) => (
              <th
                key={column.label} scope="col"
                className={`h-10 px-3 text-xs font-medium text-muted first:pl-4 last:pr-4 ${column.right ? "text-right" : "text-left"} ${column.width ?? ""} ${column.wide ? "hidden lg:table-cell" : ""}`}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export function Row({ children, link }: { children: ReactNode; /** The row holds a RowLink. */ link?: boolean }) {
  return <tr className={link ? "relative transition-colors hover:bg-subtle" : ""}>{children}</tr>;
}

export function Cell({ children, right, wide, muted, strong }: { children?: ReactNode; right?: boolean; wide?: boolean; muted?: boolean; strong?: boolean }) {
  return (
    <td
      className={`h-14 px-3 py-2.5 align-middle [overflow-wrap:anywhere] first:pl-4 last:pr-4 ${right ? "text-right tabular-nums" : ""} ${wide ? "hidden lg:table-cell" : ""} ${muted ? "text-muted" : ""} ${strong ? "font-semibold" : ""}`}
    >
      {children}
    </td>
  );
}

/** Makes the whole row clickable, with a single link for keyboard and screen readers. */
export function RowLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent">{children}</Link>;
}

/** Second line of a cell. With `phone`, it stands in for the columns hidden there. */
export function Sub({ children, phone }: { children: ReactNode; phone?: boolean }) {
  return <span className={`block text-[13px] text-muted ${phone ? "lg:hidden" : ""}`}>{children}</span>;
}
