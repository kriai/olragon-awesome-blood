import { expect, test } from "bun:test";
import { changesByDay } from "./changes";

const v = (day: string, ...repos: string[]) => ({ day, entries: repos.map((repo) => ({ repo })) });
const names = (refs: { name: string }[]) => refs.map((r) => r.name);

test("days are newest first, and the first version is all added", () => {
  const days = changesByDay([v("2026-12-01", "a/x"), v("2026-12-02", "a/y")]);
  expect(days.map((d) => d.day)).toEqual(["2026-12-02", "2026-12-01"]);
  expect([names(days[0].added), names(days[0].removed), names(days[1].added)]).toEqual([["y"], ["x"], ["x"]]);
});

test("one day is netted, and reordering is no change", () => {
  const days = changesByDay([
    v("2026-12-01", "a/x", "a/y"),
    v("2026-12-02", "a/y", "a/x", "a/z"),
    v("2026-12-02", "a/y", "a/x"),
    v("2026-12-03", "a/x", "a/y"),
  ]);
  expect(days.map((d) => d.day)).toEqual(["2026-12-01"]);
});
