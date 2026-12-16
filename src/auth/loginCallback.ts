import {
  isOidcStateError,
  OidcClient,
  OidcStateErrorCode,
} from "@axa-fr/react-oidc";

/**
 * The library found no login waiting for this callback, most often because
 * the browser loaded a used callback again.
 */
export const isStaleLoginCallback = (error: unknown) =>
  isOidcStateError(error) &&
  error.code === OidcStateErrorCode.STATE_MISSING &&
  error.phase === "callback";

export const restoreExistingSession = async (configurationName: string) => {
  try {
    const oidc = OidcClient.get(configurationName);
    if (!oidc) return false;
    // Returns false when the tokens are loaded already, so check them instead.
    await oidc.tryKeepExistingSessionAsync();
    return oidc.tokens != null;
  } catch {
    return false;
  }
};

/**
 * Leaves the login callback with a full page load. Chrome keeps the address
 * a page load starts from and, on Android, loads that address again when the
 * user toggles "Desktop site". Showing the target address first makes Chrome
 * keep it instead of the used login callback.
 */
export const leaveLoginCallback = (url: string) => {
  const target = new URL(url, window.location.href).href;
  window.history.replaceState(window.history.state, "", target);
  window.location.replace(target);
};
