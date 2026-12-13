import { describe, expect, it } from "vitest";
import { emptyForm, fieldChecks, isEmail, missingCount, statusLine } from "../src/lib/validation";

describe("validation", () => {
  it("recognises email addresses", () => {
    expect(isEmail("asha@example.com")).toBe(true);
    expect(isEmail("  asha@example.co  ")).toBe(true);
    expect(isEmail("asha@example")).toBe(false);
    expect(isEmail("asha example.com")).toBe(false);
  });

  it("counts what each mode still needs", () => {
    expect(missingCount("signin", emptyForm)).toBe(2);
    expect(missingCount("signup", emptyForm)).toBe(5);
    expect(missingCount("reset", emptyForm)).toBe(1);
    const filled = { name: "Asha Rai", email: "a@b.co", password: "12345678", confirm: "12345678", terms: true };
    expect(missingCount("signin", filled)).toBe(0);
    expect(missingCount("signup", filled)).toBe(0);
    expect(fieldChecks("signup", { ...filled, confirm: "1234567x" }).confirm).toBe(false);
  });

  it("explains how far the button is from standing still", () => {
    expect(statusLine(2, false, "signin")).toMatch(/^Two fields/);
    expect(statusLine(1, false, "signin")).toMatch(/slowing down/);
    expect(statusLine(0, false, "signin")).toMatch(/Locked in/);
    expect(statusLine(0, true, "signup")).toMatch(/Creating/);
  });
});
