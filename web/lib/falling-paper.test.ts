import { expect, test } from "vitest";
import { sheet, step, type Paper } from "./falling-paper";

test("a sheet flutters: it glides side to side, tips at each end and keeps falling", () => {
  const s = sheet(0.21, 20);
  let p: Paper = { x: 0, y: 0, th: 0.3, u: 0, v: 0, w: 0 };
  const xs: number[] = [];
  let maxTilt = 0;
  for (let i = 0; i < 8000; i++) {
    p = step(p, s, 1 / 1000);
    if (i > 2000) { xs.push(p.x); maxTilt = Math.max(maxTilt, Math.abs(p.th)); }
  }
  const turns = xs.filter((x, i) => i > 0 && i < xs.length - 1 && (x - xs[i - 1]) * (xs[i + 1] - x) < 0).length;
  expect(turns).toBeGreaterThanOrEqual(4);
  expect(maxTilt).toBeGreaterThan(0.4);
  expect(maxTilt).toBeLessThan(Math.PI / 2);
  expect(p.y).toBeLessThan(-0.5);
});
