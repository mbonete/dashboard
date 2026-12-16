import { type Browser } from "@playwright/test";
import { loginToApp } from "../helpers/auth";
import { expect, test } from "../helpers/fixtures";

/**
 * Chrome on Android loads the used login callback again when the user toggles
 * "Desktop site".
 */

// Logs the owner in on a fresh page and keeps the callback URL the login went
// through, with its code and state.
async function loginAndCaptureCallback(browser: Browser) {
  const context = await browser.newContext({
    storageState: "e2e/fixtures/auth/owner.json",
  });
  const page = await context.newPage();
  let loginCallback: string | undefined;
  page.on("framenavigated", (frame) => {
    if (frame !== page.mainFrame()) return;
    const url = new URL(frame.url());
    if (url.searchParams.has("code") && url.searchParams.has("state")) {
      loginCallback ??= frame.url();
    }
  });
  await loginToApp(page, "owner");
  expect(loginCallback, "login should go through the callback").toBeTruthy();
  return { page, loginCallback: loginCallback!, close: () => context.close() };
}

test.describe.serial("Login callback @auth", () => {
  test("Should keep the user signed in when the used callback opens again", async ({
    browser,
  }) => {
    const { page, loginCallback, close } =
      await loginAndCaptureCallback(browser);
    try {
      const dashboard = new URL(loginCallback).origin;
      const visited: string[] = [];
      page.on("framenavigated", (frame) => {
        if (frame === page.mainFrame()) visited.push(frame.url());
      });
      // Notes it in the tab if the error screen renders, even for a moment.
      await page.addInitScript(() => {
        new MutationObserver(() => {
          if (document.querySelector('[data-testid="login-error"]')) {
            sessionStorage.setItem("e2e-login-error-shown", "true");
          }
        }).observe(document, { childList: true, subtree: true });
      });

      await page.goto(loginCallback, { waitUntil: "domcontentloaded" });

      await expect(
        page.getByTestId("left-navigation-item").first(),
      ).toBeVisible();
      expect(page.url()).not.toContain("code=");
      const errorShown = await page.evaluate(() =>
        sessionStorage.getItem("e2e-login-error-shown"),
      );
      expect(errorShown, "the error screen should never show").toBeNull();
      // Signed in with the session this tab already had, not by a silent
      // round trip to the identity provider.
      for (const url of visited) expect(new URL(url).origin).toBe(dashboard);
    } finally {
      await close();
    }
  });

  test("Should show the error when the used callback opens in a tab without a session", async ({
    browser,
  }) => {
    const { page, loginCallback, close } =
      await loginAndCaptureCallback(browser);
    try {
      // A new tab doesn't share the first tab's session.
      const tab = await page.context().newPage();

      await tab.goto(loginCallback, { waitUntil: "domcontentloaded" });

      await expect(tab.getByTestId("login-error")).toBeVisible();
    } finally {
      await close();
    }
  });

  test("Should show the error for a callback that doesn't match the login in progress", async ({
    browser,
  }) => {
    const { page, loginCallback, close } =
      await loginAndCaptureCallback(browser);
    try {
      // Another login is in progress in this tab (the dashboard starts one when
      // the API rejects the token), so this callback isn't one to recover from.
      await page.evaluate(() =>
        sessionStorage.setItem("oidc.state.default", "state-of-a-new-login"),
      );

      await page.goto(loginCallback, { waitUntil: "domcontentloaded" });

      await expect(page.getByTestId("login-error")).toBeVisible();
    } finally {
      await close();
    }
  });
});
