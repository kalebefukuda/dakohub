"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addDays } from "@/lib/purchases";

/** One day at a time, with the day before and after one tap away. */
export function DayPicker({ path, day, last }: { path: string; day: string; last: string }) {
  const router = useRouter();
  const arrow = "grid size-11 place-items-center rounded-[10px] border border-[#d3d4e0] bg-surface md:size-10";
  return (
    <div className="flex items-center gap-2">
      <Link className={`${arrow} hover:border-[#a9abc0]`} aria-label="Dia anterior" href={`${path}?dia=${addDays(day, -1)}`}><ChevronLeft size={18} aria-hidden /></Link>
      <input
        key={day} className="field w-40" type="date" aria-label="Dia" defaultValue={day} max={last}
        onChange={(e) => { if (/^20\d\d-/.test(e.target.value) && e.target.value <= last) router.push(`${path}?dia=${e.target.value}`); }}
      />
      {day < last
        ? <Link className={`${arrow} hover:border-[#a9abc0]`} aria-label="Dia seguinte" href={`${path}?dia=${addDays(day, 1)}`}><ChevronRight size={18} aria-hidden /></Link>
        : <span aria-hidden className={`${arrow} opacity-40`}><ChevronRight size={18} /></span>}
    </div>
  );
}
