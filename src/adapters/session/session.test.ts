import { ANONYMOUS_SESSION, createSessionPort, MOCK_RETAILER_SESSION } from ".";

describe("session port (FE0: no sign-in)", () => {
  it("is anonymous and customer-only by default", () => {
    expect(createSessionPort({ allowMock: true, requested: null }).current()).toEqual(ANONYMOUS_SESSION);
    expect(ANONYMOUS_SESSION.capabilities).toEqual(["customer"]);
  });

  it("gives the labelled mock session only when the build allows it AND it is asked for", () => {
    expect(createSessionPort({ allowMock: true, requested: "mock-retailer" }).current()).toEqual(MOCK_RETAILER_SESSION);
    expect(createSessionPort({ allowMock: false, requested: "mock-retailer" }).current()).toEqual(ANONYMOUS_SESSION);
  });

  it.each(["retailer", "MOCK-RETAILER", "admin", ""])("ignores other requests (%j)", (requested) => {
    expect(createSessionPort({ allowMock: true, requested }).current()).toEqual(ANONYMOUS_SESSION);
  });

  it("sessions cannot be changed at run time", () => {
    expect(Object.isFrozen(ANONYMOUS_SESSION) && Object.isFrozen(ANONYMOUS_SESSION.capabilities)).toBe(true);
    expect(() => { (ANONYMOUS_SESSION.capabilities as string[]).push("retailer"); }).toThrow();
  });
});
