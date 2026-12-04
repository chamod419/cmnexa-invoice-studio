import Link from "next/link";
import { Suspense } from "react";
import { AuthButton } from "@/components/auth-button";
import { AuthForm, type AuthMode } from "@/components/auth-form";
import { categoryGroups, defaultCategoryId } from "@/lib/business-categories";
import { currencies } from "@/lib/quotation";
import { getStudioUser, isGoogleEnabled } from "@/lib/server-auth";
import { createWorkspace, findWorkspaceForUser } from "@/lib/workspaces";
import QuotationEditor from "./quotation-editor";

type Query = Promise<{
  auth?: string;
  token?: string;
  verified?: string;
  reset?: string;
  error?: string;
  setupError?: string;
}>;

const titles: Record<AuthMode, string> = {
  "sign-in": "Sign in to your workspace",
  "sign-up": "Create your account",
  "forgot-password": "Forgot your password?",
  "reset-password": "Set a new password",
};

function readAuthMode(mode?: string): AuthMode | null {
  if (mode === "sign-in" || mode === "sign-up" || mode === "forgot-password" || mode === "reset-password") {
    return mode;
  }

  return null;
}

async function AccountGate({ searchParams }: { searchParams: Query }) {
  const [user, query] = await Promise.all([getStudioUser(), searchParams]);
  const requestedMode = readAuthMode(query.auth);
  const hasAuthNotice = Boolean(query.error || query.verified === "1" || query.reset === "1");

  if (!user && !requestedMode && !hasAuthNotice) {
    return <QuotationEditor key="guest" />;
  }

  if (!user || requestedMode === "reset-password") {
    const mode = requestedMode ?? "sign-in";
    const showGoogle =
      isGoogleEnabled() && (mode === "sign-in" || mode === "sign-up");

    return (
      <main className="account-page">
        <section className="account-card">
          <p className="brand-name">CMNexa Invoice Studio</p>
          <h1>{titles[mode]}</h1>

          {query.error && mode !== "reset-password" && (
            <p className="error" role="alert">
              This link or sign-in attempt could not be completed. Please try again.
            </p>
          )}

          {query.verified === "1" && !query.error && (
            <p className="account-notice" role="status">
              Email verified. You can sign in now.
            </p>
          )}

          {query.reset === "1" && (
            <p className="account-notice" role="status">
              Password updated. Sign in with your new password.
            </p>
          )}

          <AuthForm
            key={mode}
            mode={mode}
            resetToken={
              typeof query.token === "string" && !query.error ? query.token : undefined
            }
          />

          {showGoogle && (
            <>
              <p className="account-divider">or</p>
              <AuthButton mode="sign-in" />
            </>
          )}

          <nav className="account-links" aria-label="Account options">
            {mode === "sign-in" ? (
              <Link href="/?auth=sign-up">Create an account</Link>
            ) : (
              <Link href="/?auth=sign-in">Back to sign in</Link>
            )}
            {(mode === "sign-in" || mode === "sign-up") && (
              <Link href="/?auth=forgot-password">Forgot password?</Link>
            )}
            <Link href="/">Back to quotations</Link>
          </nav>
        </section>
      </main>
    );
  }

  const workspace = await findWorkspaceForUser(user.id);

  if (!workspace) {
    return (
      <main className="account-page">
        <section className="account-card">
          <p className="brand-name">CMNexa Invoice Studio</p>
          <h1>Set up your business</h1>
          <p>Signed in as {user.email}</p>

          {query.setupError && (
            <p className="error" role="alert">
              Enter a valid business name, category, and currency.
            </p>
          )}

          <form className="account-form" action={createWorkspace}>
            <label className="field">
              <span>Business name</span>
              <input
                name="name"
                autoComplete="organization"
                minLength={2}
                maxLength={120}
                required
              />
            </label>

            <div className="field">
              <label htmlFor="workspace-category">Business type</label>
              <select
                id="workspace-category"
                name="categoryId"
                defaultValue={defaultCategoryId}
              >
                {categoryGroups.map((group) => (
                  <optgroup key={group.name} label={group.name}>
                    {group.categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <label className="field">
              <span>Default currency</span>
              <select name="currency" defaultValue="LKR">
                {currencies.map((currency) => (
                  <option key={currency}>{currency}</option>
                ))}
              </select>
            </label>

            <button className="button primary" type="submit">
              Create workspace
            </button>
          </form>

          <AuthButton mode="sign-out" />
        </section>
      </main>
    );
  }

  return <QuotationEditor key={user.id} workspace={workspace} />;
}

export default function Home({ searchParams }: { searchParams: Query }) {
  return (
    <Suspense
      fallback={
        <main className="account-page">
          <p>Loading workspace…</p>
        </main>
      }
    >
      <AccountGate searchParams={searchParams} />
    </Suspense>
  );
}
