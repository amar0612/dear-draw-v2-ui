import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { drawOf, stubApi } from "../test/fixtures";
import { renderApp } from "../test/render";
import { en } from "./en";
import { DICTS, format, getLang, resetLang, translate, type Lang } from "./index";

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

afterEach(() => {
  resetLang();
  localStorage.clear();
});

describe("translations", () => {
  for (const lang of ["hi", "bn"] as Lang[]) {
    it(`${lang} has every string, none empty, with the same placeholders as English`, () => {
      const dict = DICTS[lang];
      for (const key of Object.keys(en) as (keyof typeof en)[]) {
        const text = dict[key];
        expect(text, `${lang}: ${key}`).toBeTruthy();
        expect(placeholders(text ?? ""), `${lang}: ${key}`).toEqual(placeholders(en[key]));
      }
      expect(Object.keys(dict).sort()).toEqual(Object.keys(en).sort());
    });
  }
  it("fills placeholders and falls back to English", () => {
    expect(format("{n} of {m}", { n: 1, m: 2 })).toBe("1 of 2");
    expect(translate("hi", "lg.left", { amount: "₹50" })).toBe("₹50 बाकी");
    expect(translate("en", "lg.left", { amount: "₹50" })).toBe("₹50 left");
  });
});

describe("language switch", () => {
  it("switches the app to Hindi, remembers it, and sets the page language", async () => {
    renderApp("/", stubApi({ draw: drawOf("pending"), result: null }), "mock");
    await userEvent.click((await screen.findAllByTestId("lang-button"))[0] as HTMLElement);
    await userEvent.click(screen.getByTestId("lang-hi"));
    expect(getLang()).toBe("hi");
    expect(localStorage.getItem("dd.lang.v1")).toBe("hi");
    expect(document.documentElement.lang).toBe("hi-IN");
    expect((await screen.findAllByText("इतिहास")).length).toBeGreaterThan(0);
    expect(screen.getByText("नकली डेमो डेटा।")).toBeInTheDocument();
  });

  it("shows the Bengali login popup", async () => {
    renderApp("/premium/login/customer", stubApi({ draw: drawOf("pending"), result: null }), "mock");
    await screen.findByTestId("login-customer");
    // The language button is in the page header; the desktop sidebar has a second one.
    await userEvent.click(screen.getAllByTestId("lang-button")[0] as HTMLElement);
    await userEvent.click(screen.getByTestId("lang-bn"));
    expect(screen.getByRole("heading", { name: "লগইন" })).toBeInTheDocument();
    expect(screen.getByLabelText("ফোন নম্বর বা ইউজার নেম")).toBeInTheDocument();
  });
});
