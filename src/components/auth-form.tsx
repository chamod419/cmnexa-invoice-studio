"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

export type AuthMode = "sign-in" | "sign-up" | "forgot-password" | "reset-password";

const actions: Record<AuthMode, string> = {
  "sign-in": "Sign in",
  "sign-up": "Create account",
  "forgot-password": "Send reset link",
  "reset-password": "Save new password",
};

const verificationCallback = "/?auth=sign-in&verified=1";
const subscribeToHydration = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

export function AuthForm({
  mode,
  resetToken,
}: {
  mode: AuthMode;
  resetToken?: string;
}) {
  const router = useRouter();
  const ready = useSyncExternalStore(subscribeToHydration, clientReady, serverReady);
  const [email, setEmail] = useState("");
  const [visiblePassword, setVisiblePassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [canResend, setCanResend] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const data = new FormData(event.currentTarget);
    const address = email.trim();
    const password = String(data.get("password") ?? "");

    setBusy(true);
    setError("");
    setNotice("");
    setCanResend(false);

    try {
      if (mode === "sign-up") {
        const result = await authClient.signUp.email({
          name: String(data.get("name") ?? "").trim(),
          email: address,
          password,
          callbackURL: verificationCallback,
        });

        if (result.error) {
          setError(
            result.error.status === 429
              ? "Too many requests. Try again later."
              : "We could not create the account. Check your details and try again.",
          );
          return;
        }

        setNotice("Check your inbox for a verification link. If you already have an account, sign in or reset your password.");
        setCanResend(true);
      } else if (mode === "sign-in") {
        const result = await authClient.signIn.email({ email: address, password });

        if (result.error?.code === "EMAIL_NOT_VERIFIED") {
          setError("Verify your email before signing in.");
          setCanResend(true);
          return;
        }

        if (result.error) {
          setError(
            result.error.status === 429
              ? "Too many sign-in attempts. Try again later."
              : "Unable to sign in with those details.",
          );
          return;
        }

        router.replace("/");
        router.refresh();
      } else if (mode === "forgot-password") {
        const result = await authClient.requestPasswordReset({
          email: address,
          redirectTo: "/?auth=reset-password",
        });

        if (result.error) {
          setError("The request could not be completed. Please try again later.");
          return;
        }

        setNotice("If an account exists for this email, a reset link will arrive shortly.");
      } else {
        if (!resetToken) {
          setError("Request a new password reset link.");
          return;
        }

        const result = await authClient.resetPassword({
          token: resetToken,
          newPassword: password,
        });

        if (result.error) {
          setError("Could not reset the password. Check the password length or request a new link.");
          return;
        }

        router.replace("/?auth=sign-in&reset=1");
        router.refresh();
      }
    } catch {
      setError("The request could not be completed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resendVerification() {
    if (busy || !email.trim()) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      const result = await authClient.sendVerificationEmail({
        email: email.trim(),
        callbackURL: verificationCallback,
      });

      if (result.error?.status === 429) {
        setError("Too many requests. Try again later.");
      } else {
        setNotice("If this account needs verification, another link will arrive shortly.");
      }
    } catch {
      setError("The request could not be completed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (mode === "reset-password" && !resetToken) {
    return (
      <div className="account-links">
        <p role="alert">This reset link is unavailable or has expired.</p>
        <Link href="/?auth=forgot-password">Request a new reset link</Link>
      </div>
    );
  }

  const needsPassword = mode !== "forgot-password";
  const settingPassword = mode === "sign-up" || mode === "reset-password";

  return (
    <form className="account-form" method="post" onSubmit={submit}>
      {mode === "sign-up" && (
        <label className="field">
          <span>Full name</span>
          <input name="name" autoComplete="name" minLength={2} maxLength={120} required />
        </label>
      )}

      {mode !== "reset-password" && (
        <label className="field">
          <span>Email</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setCanResend(false);
            }}
            required
          />
        </label>
      )}

      {needsPassword && (
        <>
          <label className="field">
            <span>{mode === "reset-password" ? "New password" : "Password"}</span>
            <input
              name="password"
              type={visiblePassword ? "text" : "password"}
              autoComplete={settingPassword ? "new-password" : "current-password"}
              minLength={settingPassword ? 12 : undefined}
              maxLength={128}
              required
            />
          </label>

          <label className="account-visible-password">
            <input
              type="checkbox"
              checked={visiblePassword}
              onChange={(event) => setVisiblePassword(event.target.checked)}
            />
            Show password
          </label>

          {settingPassword && <p className="hint">Use at least 12 characters.</p>}
        </>
      )}

      {error && <p className="error" role="alert">{error}</p>}
      {notice && <p className="account-notice" role="status">{notice}</p>}

      <button className="button primary" type="submit" disabled={!ready || busy}>
        {busy ? "Please wait…" : actions[mode]}
      </button>

      {canResend && (
        <button
          className="button"
          type="button"
          onClick={resendVerification}
          disabled={!ready || busy}
        >
          Send verification email again
        </button>
      )}
    </form>
  );
}
