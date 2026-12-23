"use client";

import { CircleCheck } from "lucide-react";
import { useEffect, useState } from "react";

const EVENT = "dakohub:toast";
const SHOWN_FOR = 5000;

/** Says that something worked, even when the form that did it is already gone. */
export const toast = (message: string) => window.dispatchEvent(new CustomEvent(EVENT, { detail: message }));

export function Toaster() {
  const [shown, setShown] = useState<{ message: string; at: number } | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const show = (event: Event) => {
      clearTimeout(timer);
      setShown({ message: (event as CustomEvent<string>).detail, at: event.timeStamp });
      timer = setTimeout(() => setShown(null), SHOWN_FOR);
    };
    window.addEventListener(EVENT, show);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(EVENT, show);
    };
  }, []);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-[calc(76px+env(safe-area-inset-bottom))] z-50 flex justify-center md:bottom-6 print:hidden">
      {shown && (
        <p key={shown.at} className="rise flex items-center gap-2.5 rounded-xl bg-ink px-4 py-3 text-sm font-medium text-white shadow-lg">
          <CircleCheck size={18} aria-hidden className="shrink-0 text-[#6fd3a0]" /> {shown.message}
        </p>
      )}
    </div>
  );
}
