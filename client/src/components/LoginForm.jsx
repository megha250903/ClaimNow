import { useEffect, useState } from "react";
import { api } from "../api.js";

const DEFAULT_DEMO_ACCOUNTS = [
  { name: "Asha Rao", email: "asha.rao@claimnow.example", role: "Employee" },
  { name: "Rohan Mehta", email: "rohan.mehta@claimnow.example", role: "Employee" },
  { name: "Priya Nair", email: "priya.nair@claimnow.example", role: "Finance" },
];

export default function LoginForm({ onLoginSuccess }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState(DEFAULT_DEMO_ACCOUNTS);
  const [demoPassword, setDemoPassword] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .getDemoConfig()
      .then((data) => {
        if (cancelled) return;
        if (Array.isArray(data.accounts) && data.accounts.length > 0) {
          setDemoAccounts(data.accounts);
        }
        if (data.enabled && typeof data.demoPassword === "string") {
          setDemoPassword(data.demoPassword);
        }
      })
      .catch(() => {
        // Keep email-only demo list if config cannot be fetched
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const data = await api.login(email, password);
      onLoginSuccess(data.user);
    } catch (err) {
      setError(err.message || "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="brand-row">
          <span className="brand-mark" aria-hidden="true">₹</span>
          <div>
            <h1>ClaimNow</h1>
            <p className="subtitle">Expense approvals for Employees &amp; Finance</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="stack-md">
          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          <div className="field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="name@claimnow.example"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="demo-accounts">
          <p className="demo-heading">
            Fictional demo accounts (
            {demoPassword ? "click to fill email & password" : "click to fill email"})
          </p>
          <div className="demo-list">
            {demoAccounts.map((account) => (
              <button
                key={account.email}
                type="button"
                className="demo-chip"
                onClick={() => {
                  setEmail(account.email);
                  if (demoPassword) {
                    setPassword(demoPassword);
                  }
                  setError("");
                }}
              >
                <span className="demo-name">{account.name}</span>
                <span className={`role-badge role-${account.role.toLowerCase()}`}>
                  {account.role}
                </span>
                <span className="demo-email">{account.email}</span>
              </button>
            ))}
          </div>

        </div>
      </div>
    </div>
  );
}
