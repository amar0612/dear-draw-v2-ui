import type { PhotoKind } from "../../account/shopCheck";

const wrap = (body: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240">${body}<rect y="204" width="320" height="36" fill="#3a1d10"/><text x="160" y="229" font-family="sans-serif" font-weight="700" font-size="20" fill="#ffe3a1" text-anchor="middle">SAMPLE, not a real photo</text></svg>`)}`;
/** Drawn stand-ins for the demo, where a camera may be blocked. Never offered on the real service. */
export const SAMPLE_PHOTO: Record<PhotoKind, string> = {
  owner_photo: wrap('<rect width="320" height="240" fill="#bfe0d6"/><path d="M80 210c0-50 34-66 80-66s80 16 80 66z" fill="#17855a"/><circle cx="160" cy="98" r="46" fill="#a9714b"/><path d="M112 92c0-40 22-54 48-54s48 14 48 54c-14-22-30-26-48-26s-34 4-48 26z" fill="#1d1410"/><circle cx="144" cy="100" r="4"/><circle cx="176" cy="100" r="4"/><path d="M144 120q16 12 32 0" fill="none" stroke="#5b2b18" stroke-width="4"/>'),
  shop_photo: wrap('<rect width="320" height="240" fill="#cfe6f5"/><path d="M0 190h320v20H0z" fill="#b99b74"/><path d="M50 70h220v124H50z" fill="#f1e0b8"/><path d="M50 44h220v30H50z" fill="#6d1826"/><text x="160" y="66" font-family="sans-serif" font-weight="700" font-size="18" fill="#ffe3a1" text-anchor="middle">LOTTERY</text><path d="M66 90h188v60H66z" fill="#3a2114"/><path d="M80 98h30v40H80zM122 98h30v40h-30zM164 98h30v40h-30zM206 98h30v40h-30z" fill="#ffd98a"/><path d="M58 150h204v44H58z" fill="#8a5a2b"/>')
};
