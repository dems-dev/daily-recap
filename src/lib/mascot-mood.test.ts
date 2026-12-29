import { expect, it } from "vitest";
import { financeMood } from "./mascot-mood";

const base = { budgetTotal: 1_000_000, daysInMonth: 30, loggedRecently: true };

it("tanpa anggaran berarti relaxed", () => expect(financeMood({ ...base, budgetTotal: 0, spent: 500_000, dayOfMonth: 15 })).toBe("relaxed"));
it("anggaran 0 berarti relaxed", () => expect(financeMood({ ...base, budgetTotal: 0, spent: 0, dayOfMonth: 1 })).toBe("relaxed"));
it("lewat anggaran berarti sad", () => expect(financeMood({ ...base, spent: 1_100_000, dayOfMonth: 20 })).toBe("sad"));
it("85% terpakai berarti worried", () => expect(financeMood({ ...base, spent: 900_000, dayOfMonth: 3 })).toBe("worried"));
it("laju belum dinilai sebelum tanggal 8", () => expect(financeMood({ ...base, spent: 500_000, dayOfMonth: 5 })).toBe("relaxed"));
it("laju mulai dinilai tepat tanggal 8", () => {
  expect(financeMood({ ...base, spent: 400_000, dayOfMonth: 7 })).toBe("relaxed");
  expect(financeMood({ ...base, spent: 400_000, dayOfMonth: 8 })).toBe("worried");
});
it("laju terlalu cepat setelah tanggal 8", () => expect(financeMood({ ...base, spent: 500_000, dayOfMonth: 10 })).toBe("worried"));
it("hemat dan rajin mencatat berarti happy", () => expect(financeMood({ ...base, spent: 300_000, dayOfMonth: 15 })).toBe("happy"));
it("hemat tapi tidak mencatat berarti relaxed", () => expect(financeMood({ ...base, spent: 300_000, dayOfMonth: 15, loggedRecently: false })).toBe("relaxed"));
it("laju normal berarti relaxed", () => expect(financeMood({ ...base, spent: 450_000, dayOfMonth: 15 })).toBe("relaxed"));
