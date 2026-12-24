import privacyHtml from "../../docs/store/privacy.html?raw";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { ApiProvider } from "../api/context";
import { resetLang, setLang } from "../i18n";
import { en } from "../i18n/en";
import { drawOf, makeResult, stubApi } from "../test/fixtures";
import { nativeFetch } from "./nativeFetch";
import { isAndroidString } from "./strings";
import { androidRoutes } from "./routes";
import { createAndroidRuntime } from "./runtime";

vi.mock("../app/features", () => ({ RESULTS_ONLY: true }));
const get = vi.hoisted(() => vi.fn());
vi.mock("@capacitor/core", () => ({ CapacitorHttp: { get }, Capacitor: { isNativePlatform: () => true } }));
vi.stubGlobal("__APP_VERSION__", "1.0.0");

const result = makeResult({
  tiers: [
    { id: "first", label: "1st prize", ordered: false, entries: ["67Z 98148"] },
    { id: "fifth", label: "5th prize", ordered: false, entries: ["0003", "8190"] }
  ]
});
const earlier = makeResult({ draw_id: "nl-dear-1pm:2026-12-01", scheduled_at: "2026-12-01T07:30:00Z", tiers: [{ id: "first", label: "1st prize", ordered: false, entries: ["10A 98190"] }] });

function open(path: string) {
  const listResults = vi.fn(async () => ({ data: [result, earlier], page: { limit: 100, next_cursor: null } }));
  const api = stubApi({ draw: drawOf("published", result.draw_id), result }, { getLatestResults: async () => ({ data: [result] }), listResults });
  const router = createMemoryRouter(androidRoutes, { initialEntries: [path] });
  render(
    <ApiProvider runtime={{ api, mode: "api", scenario: null, baseUrl: "https://results.example" }}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><RouterProvider router={router} /></QueryClientProvider>
    </ApiProvider>
  );
  return { listResults };
}

afterEach(() => { vi.unstubAllEnvs(); get.mockReset(); resetLang(); });

describe("results-only Android app", () => {
  it("offers only home, the three draws, history and settings", async () => {
    open("/");
    const nav = screen.getAllByRole("navigation", { name: "Main" }).at(-1);
    expect(within(nav as HTMLElement).getAllByRole("link").map((l) => l.textContent)).toEqual(["Home", "1 PM", "6 PM", "8 PM", "History"]);
    await screen.findByTestId("ticker");
    expect(document.querySelector(".topbar")).toBeNull();
    expect(screen.getAllByRole("link", { name: "Settings" }).map((a) => a.getAttribute("href"))).toEqual(["/about", "/about"]);
    expect(screen.queryByTestId("scratch")).toBeNull();
    for (const a of document.querySelectorAll("a[href]")) expect(a.getAttribute("href")).toMatch(/^(#main|\/(|about|history|results\/.*|draws\/.*))$/);
  });

  it.each(["/premium", "/insights", "/saved", "/play", "/numbers/98148", "/settings/administration"])("has no screen at %s", async (path) => {
    open(path);
    expect(await screen.findByText("Page not found")).toBeInTheDocument();
  });

  it.each([
    ["en", "Won before: less", "8190: won 1 time before, including 1st prize. Show past wins", "1st prize"],
    ["hi", "पहले जीता: कम", "8190: पहले 1 बार जीता, पहला इनाम। पिछली जीत देखें", "पहला इनाम"],
    ["bn", "আগে জিতেছে: কম", "8190: আগে 1 বার জিতেছে, প্রথম পুরস্কার। আগের জয় দেখুন", "প্রথম পুরস্কার"]
  ] as const)("marks numbers that won before and shows where, in %s", async (lang, legend, label, first) => {
    setLang(lang);
    open(`/draws/${result.draw_id}`);
    const board = await screen.findByTestId("result-board");
    const warm = await within(board).findByRole("button", { name: label });
    expect(warm).toHaveAttribute("data-fire", "true");
    expect(within(board).getByTestId("warmth-legend")).toHaveTextContent(legend);
    expect(within(board).queryByRole("button", { name: /0003/ })).toBeNull();
    await userEvent.click(warm);
    const popup = await screen.findByTestId("hit-popup");
    expect(popup).toHaveTextContent("10A 98190");
    expect(popup).toHaveTextContent(first);
    if (lang !== "en") expect(popup.textContent).not.toMatch(/[०-९০-৯]|prize|appeared|Matched|Dec/);
    // The number history page is not in the app, so nothing links to it.
    expect(within(popup).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([`/draws/${encodeURIComponent(earlier.draw_id)}?hl=8190`]);
  });

  it("finds a number on the sheet, but offers no near numbers or saving", async () => {
    open(`/draws/${result.draw_id}`);
    await userEvent.click(await screen.findByTestId("sheet-search-open"));
    const box = screen.getByTestId("sheet-search");
    await userEvent.type(within(box).getByRole("textbox"), "8191{Enter}");
    expect(within(box).getByTestId("sheet-search-miss")).toHaveTextContent("8191 is not on this result.");
    expect(within(box).queryByTestId("sheet-search-near")).toBeNull();
    expect(within(box).queryAllByRole("link")).toHaveLength(0);
  });

  it("says it is independent and links to the official lotteries", async () => {
    open("/about");
    expect(await screen.findByText(/not run by, approved by or connected to any government/)).toBeInTheDocument();
    expect(screen.getByText(/does not sell or promote online lottery tickets.*18 and over/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Nagaland State Lotteries" })).toHaveAttribute("href", "https://www.nagalandlotteries.com");
    expect(screen.getByRole("link", { name: "Sikkim State Lotteries" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "A product by EVALIXON" })).toHaveAttribute("href", "https://www.evalixon.com");
    expect(screen.getByRole("heading", { name: "Thank you, Sambad" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "sambad.com" })).toHaveAttribute("href", "https://sambad.com");
    await userEvent.click(screen.getByRole("button", { name: "हिन्दी" }));
    expect(document.documentElement.lang).toBe("hi-IN");
    expect(screen.getByRole("heading", { name: "धन्यवाद, Sambad" })).toBeInTheDocument();
  });
});

describe("privacy", () => {
  it("says the same in the app and on the public page", async () => {
    open("/privacy");
    const flat = (el: Element | null) => [...(el?.querySelectorAll("h2, p") ?? [])].map((e) => e.textContent?.replace(/\s+/g, " ").trim());
    const web = new DOMParser().parseFromString(privacyHtml, "text/html");
    const here = flat((await screen.findByRole("heading", { name: "Privacy" })).parentElement);
    expect(here.length).toBeGreaterThan(10);
    expect(flat(web.querySelector("main"))).toEqual(here);
  });
});

describe("strings", () => {
  const shared = import.meta.glob(["./*.tsx", "../i18n/format.ts", "../components/**/*.tsx", "../pages/{Dashboard,Definition,Draw,History,NotFound}Page.tsx", "!./*.test.tsx", "!../components/layout/{AppShell,TopMenu,SellerMenu,MockBanner}.tsx", "!../components/{AlertsControl,LanguageSwitch}.tsx"], { query: "?raw", import: "default", eager: true });

  it("keeps every translated string the app's screens use", () => {
    const used = Object.values(shared).flatMap((src) => [...String(src).matchAll(/"((?:r|an|lang|nav|set|shell|menu)\.[\w.]+)"/g)].map((m) => m[1] ?? ""));
    expect(used.length).toBeGreaterThan(100);
    for (const key of used) { expect(en, key).toHaveProperty([key]); expect(isAndroidString(key), key).toBe(true); }
    expect(isAndroidString("nav.sellerDesk")).toBe(false);
  });

  it.each([["hi", "ताज़ा परिणाम", "पहला इनाम", /अस्थायी/], ["bn", "সর্বশেষ ফলাফল", "প্রথম পুরস্কার", /অস্থায়ী/]] as const)("shows results in %s, with draw names and numbers as printed", async (lang, latest, first, provisional) => {
    setLang(lang);
    open("/");
    expect(await screen.findByRole("heading", { name: latest })).toBeInTheDocument();
    cleanup();
    open(`/draws/${result.draw_id}`);
    const board = await screen.findByTestId("result-board");
    expect(within(board).getByRole("heading", { name: first })).toBeInTheDocument();
    expect(within(board).getByTestId("provisional")).toHaveTextContent(provisional);
    expect(within(board).getAllByText("67Z 98148").length).toBeGreaterThan(0);
    expect(document.body).toHaveTextContent("Nagaland Dear 1 PM");
    expect(document.body.textContent).not.toMatch(/[०-९০-৯]|prize|Full result/);
  });
});

describe("network", () => {
  const url = "https://results.example/v1/health";
  // Addresses set for a build in the same shell must not reach the tests.
  beforeEach(() => { vi.stubEnv("VITE_API_BASE_URL", ""); vi.stubEnv("VITE_RESULTS_URL", ""); });
  afterEach(() => vi.unstubAllEnvs());

  it("reads the published files instead of the API when their address is set, through the same network stack", async () => {
    const feed = { schema: 1, checked_at: new Date().toISOString(), from: "2026-12-01", definitions: [], latest: [result], draws: [], months: [] };
    get.mockResolvedValue({ status: 200, data: feed });
    const { api, baseUrl } = createAndroidRuntime("https://api.example", "https://files.example");
    expect(baseUrl).toBe("https://files.example");
    await expect(api.getLatestResults()).resolves.toEqual({ data: [result] });
    expect(get.mock.calls.map(([o]) => (o as { url: string }).url)).toEqual(["https://files.example/v1/feed.json"]);
    // A bad files address fails closed; it never falls back to the API.
    await expect(createAndroidRuntime("https://api.example", "http://files.example").api.getLatestResults()).rejects.toMatchObject({ kind: "not_configured" });
  });

  it("reads results through the phone's own network stack", async () => {
    get.mockResolvedValue({ status: 200, data: { status: "ok" } });
    await expect(createAndroidRuntime("https://results.example").api.getHealth()).resolves.toEqual({ status: "ok" });
    expect(get).toHaveBeenCalledWith(expect.objectContaining({ url }));
  });

  it("reports an error status, a non-JSON answer and no connection as errors", async () => {
    const { api } = createAndroidRuntime("https://results.example");
    get.mockResolvedValueOnce({ status: 404, data: { error: { code: "not_found", message: "x" } } });
    await expect(api.getDraw("a:2026-12-01")).rejects.toMatchObject({ kind: "not_found" });
    get.mockResolvedValueOnce({ status: 503, data: "<html>" });
    await expect(api.getLatestResults()).rejects.toMatchObject({ kind: "unavailable" });
    get.mockRejectedValueOnce(new Error("offline"));
    await expect(api.getLatestResults()).rejects.toMatchObject({ kind: "unavailable" });
  });

  it("drops an answer nobody is waiting for", async () => {
    get.mockReturnValue(new Promise(() => undefined));
    const c = new AbortController();
    const p = nativeFetch(url, { signal: c.signal });
    c.abort();
    await expect(p).rejects.toMatchObject({ name: "AbortError" });
  });

  it.each([undefined, "", "http://results.example"])("fails closed for the address %s", async (address) => {
    await expect(createAndroidRuntime(address).api.getLatestResults()).rejects.toMatchObject({ kind: "not_configured" });
    expect(get).not.toHaveBeenCalled();
  });
});
