import { describe, expect, it } from "vitest";
import { sum } from "./sales";
import { addDays, dueState, split, unitCost } from "./purchases";

describe("purchases", () => {
  it("splits without losing cents", () => {
    expect(split(100, 3)).toEqual([33.34, 33.33, 33.33]);
    expect(sum(split(176.05, 7))).toBe(176.05);
  });
  it("adds days across months", () => expect(addDays("2026-12-23", 30)).toBe("2027-01-22"));
  it("warns before the due date", () => {
    const state = (due: string) => dueState(due, "2026-12-23");
    expect(state("2026-12-20")).toEqual({ label: "Venceu há 3 dias", tone: "danger" });
    expect(state("2026-12-23").label).toBe("Vence hoje");
    expect(state("2026-12-30")).toEqual({ label: "Vence em 7 dias", tone: "warning" });
    expect(state("2026-12-31").tone).toBe("neutral");
  });
  it("shares the freight by value, like the database", () => {
    expect(unitCost({ quantity: 2, pack: 12, total: 48 }, [48, 100, 12], 176)).toBeCloseTo(2.2, 4);
    expect(unitCost({ quantity: 0, pack: 12, total: 48 }, [48], 48)).toBeNull();
  });
});
