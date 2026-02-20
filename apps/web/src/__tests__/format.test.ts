import { formatCLP } from "@/lib/format";
import { describe, expect, it } from "vitest";

describe("formatCLP", () => {
  it("formats zero", () => {
    expect(formatCLP(0)).toBe("$0");
  });

  it("formats positive numbers with thousands separator", () => {
    const result = formatCLP(1500000);
    expect(result).toContain("$");
    expect(result).toContain("1");
    expect(result).toContain("500");
    expect(result).toContain("000");
  });

  it("formats small numbers", () => {
    expect(formatCLP(100)).toContain("100");
  });

  it("formats negative numbers", () => {
    const result = formatCLP(-5000);
    expect(result).toContain("5");
    expect(result).toContain("000");
  });
});
