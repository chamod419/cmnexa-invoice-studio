"use client";

import { useState } from "react";
// import { createAuthClient } from "better-auth/react";
import { authClient } from "@/lib/auth-client";
// const authClient = createAuthClient();

export function AuthButton({ mode }: { mode: "sign-in" | "sign-out" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleClick() {
    setBusy(true);
    setError("");

    try {
      if (mode === "sign-in") {
        const result = await authClient.signIn.social({
          provider: "google",
          callbackURL: "/",
          errorCallbackURL: "/?auth=sign-in",
          disableRedirect: true,
        });

        if (result.error || !result.data?.url) {
          throw new Error("Sign-in did not start.");
        }

        window.location.assign(result.data.url);
      } else {
        const result = await authClient.signOut();

        if (result.error) throw new Error("Sign-out did not finish.");

        window.location.reload();
      }
    } catch {
      setError(
        mode === "sign-in"
          ? "Google sign-in could not start. Please try again."
          : "Sign-out could not finish. Please try again.",
      );
      setBusy(false);
    }
  }

  return (
    <div className="account-control">
      <button
        className={mode === "sign-in" ? "button primary" : "button"}
        type="button"
        disabled={busy}
        onClick={handleClick}
      >
        {busy
          ? "Please wait…"
          : mode === "sign-in"
            ? "Continue with Google"
            : "Sign out"}
      </button>

      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
