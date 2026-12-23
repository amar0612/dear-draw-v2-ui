export class AccountError extends Error {
  constructor(readonly code: string) { super(code); }
}
