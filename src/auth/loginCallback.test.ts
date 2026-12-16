import {
  OidcError,
  OidcErrorCode,
  OidcStateError,
  OidcStateErrorCode,
} from "@axa-fr/react-oidc";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isStaleLoginCallback, leaveLoginCallback } from "./loginCallback";

describe("isStaleLoginCallback", () => {
  it("is true when no login waits for the callback", () => {
    const error = new OidcStateError(
      OidcStateErrorCode.STATE_MISSING,
      "",
      "callback",
    );
    expect(isStaleLoginCallback(error)).toBe(true);
  });

  it.each([
    [
      "a silent renew",
      new OidcStateError(OidcStateErrorCode.STATE_MISSING, "", "refresh"),
    ],
    [
      "a callback for another login",
      new OidcStateError(OidcStateErrorCode.STATE_MISMATCH, "", "callback"),
    ],
    [
      "an error from the identity provider",
      new OidcError(OidcErrorCode.OAUTH_ERROR, "", {
        phase: "callback",
        retryable: false,
      }),
    ],
    ["any other error", new Error("")],
  ])("is false for %s", (_, error) => {
    expect(isStaleLoginCallback(error)).toBe(false);
  });
});

describe("leaveLoginCallback", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shows the target address before loading it", () => {
    const replace = vi.fn();
    vi.stubGlobal("location", {
      href: "https://app.netbird.io/?code=c&state=s#callback",
      replace,
    });
    const replaceState = vi
      .spyOn(window.history, "replaceState")
      .mockImplementation(() => {});

    leaveLoginCallback("/peers");

    expect(replaceState).toHaveBeenCalledWith(
      window.history.state,
      "",
      "https://app.netbird.io/peers",
    );
    expect(replace).toHaveBeenCalledWith("https://app.netbird.io/peers");
    expect(replaceState.mock.invocationCallOrder[0]).toBeLessThan(
      replace.mock.invocationCallOrder[0],
    );
  });
});
