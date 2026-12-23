import { practiceDesk } from "../premium/check/practice";
import { AccountError } from "./errors";
import { type Account, type Change, type Page } from "./client";
import { forget, session, setSession } from "./session";

export const PRACTICE_CODE = "123456";
const KEY = "dd.practice.cloud.v1";
interface Cloud { rev: number; at: string | null; records: Record<string, Change & { rev: number }> }

const read = (): Cloud => {
  try { return (JSON.parse(localStorage.getItem(KEY) ?? "null") as Cloud | null) ?? { rev: 0, at: null, records: {} }; } catch { return { rev: 0, at: null, records: {} }; }
};

/**
 * The demo's stand-in: the same steps and the same backup, but the "online"
 * copy is kept in this browser and no message is ever sent. It has no lock of
 * its own; the real one is on the server.
 */
export function createPracticeAccount(): Account {
  const code = (c: string) => { if (c !== PRACTICE_CODE) throw new AccountError("wrong_code"); };
  return {
    practice: true,
    shop: practiceDesk,
    sendCode: async () => undefined,
    checkCode: async (_phone, c) => { code(c); return "password"; },
    async password(phone, password) {
      if (password.length < 6) throw new AccountError("wrong_password");
      setSession({ signedIn: true, phone });
      return "done";
    },
    sendEmail: async () => undefined,
    checkEmail: async (_e, c) => { code(c); return "done"; },
    finish: async () => undefined,
    signOut: async () => forget(),
    async pull(since): Promise<Page> {
      if (!session().signedIn) throw new AccountError("signed_out");
      const c = read();
      return { exists: c.rev > 0, rev: c.rev, more: false, requests: [], backed_up_at: c.at, records: Object.values(c.records).filter((r) => r.rev > since).sort((a, b) => a.rev - b.rev).map(({ kind, id, v, body }) => ({ kind, id, v, body })) };
    },
    async push(changes) {
      if (!session().signedIn) throw new AccountError("signed_out");
      const c = read();
      const results = changes.map((x) => {
        const k = `${x.kind}|${x.id}`;
        const v = c.records[k]?.v ?? 0;
        if (v !== x.v) return { kind: x.kind, id: x.id, result: "conflict" as const, v: null };
        c.records[k] = { ...x, v: v + 1, rev: ++c.rev };
        return { kind: x.kind, id: x.id, result: "saved" as const, v: v + 1 };
      });
      c.at = new Date().toISOString();
      try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { throw new AccountError("service_unavailable"); }
      return { rev: c.rev, backed_up_at: c.at, results };
    },
    ask: async () => undefined,
    takeBack: async () => undefined,
    me: async () => ({ roles: ["operations_admin"], ready: true, can_answer: true }),
    requests: async () => ({ waiting: [], answered: [], waiting_total: 0 }),
    decide: async () => "approved",
    // The practice office keeps its own proof (premium/admin/office.ts).
    proof: { open: () => Promise.reject(new AccountError("request_not_found")), ask: async () => undefined, picture: () => Promise.reject(new AccountError("photo_not_found")), wanted: async () => [], send: async () => undefined }
  };
}
