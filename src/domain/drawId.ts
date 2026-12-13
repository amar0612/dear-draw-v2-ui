import { isCalendarDate } from "./time";

export const DEFINITION_ID_RE = /^[a-z0-9][a-z0-9-]{2,60}$/;
const DRAW_ID_RE = /^([a-z0-9][a-z0-9-]{2,60}):([0-9]{4}-[0-9]{2}-[0-9]{2})$/;

export function makeDrawId(definitionId: string, date: string): string {
  return `${definitionId}:${date}`;
}

export function parseDrawId(id: string): { definitionId: string; date: string } | null {
  const [, definitionId, date] = DRAW_ID_RE.exec(id) ?? [];
  if (!definitionId || !date || !isCalendarDate(date)) return null;
  return { definitionId, date };
}
