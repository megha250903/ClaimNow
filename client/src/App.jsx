import { useCallback, useEffect, useState } from "react";
import { api } from "./api.js";
import ClaimDetailModal from "./components/ClaimDetailModal.jsx";
import ClaimFilters from "./components/ClaimFilters.jsx";
import ClaimForm from "./components/ClaimForm.jsx";
import ClaimTable from "./components/ClaimTable.jsx";
import LoginForm from "./components/LoginForm.jsx";
import NotificationBell from "./components/NotificationBell.jsx";

const VALID_FILTERS = ["All", "Pending", "Approved", "Rejected"];

function getInitialFilter() {
  const params = new URLSearchParams(window.location.search);
  const status = params.get("status");
  return VALID_FILTERS.includes(status) ? status : "All";
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [statusFilter, setStatusFilter] = useState(getInitialFilter);
  const [claims, setClaims] = useState([]);
  const [loadingClaims, setLoadingClaims] = useState(false);
  const [listError, setListError] = useState("");
  const [selectedClaimId, setSelectedClaimId] = useState(null);
  const [notificationRefreshToken, setNotificationRefreshToken] = useState(0);

  useEffect(() => {
    api
      .getMe()
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setAuthChecking(false));
  }, []);

  const loadClaims = useCallback(async (filter) => {
    setLoadingClaims(true);
    setListError("");
    try {
      const data = await api.listClaims(filter);
      setClaims(data.claims);
    } catch (err) {
      if (err.status === 401) {
        setUser(null);
        return;
      }
      setListError(err.message || "Failed to load claims.");
    } finally {
      setLoadingClaims(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    loadClaims(statusFilter);
  }, [user, statusFilter, loadClaims]);

  function handleFilterChange(nextFilter) {
    setStatusFilter(nextFilter);
    const url = new URL(window.location.href);
    if (nextFilter === "All") {
      url.searchParams.delete("status");
    } else {
      url.searchParams.set("status", nextFilter);
    }
    window.history.replaceState({}, "", url.toString());
  }

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // Clear local UI state even if session already expired
    }
    setUser(null);
    setClaims([]);
    setSelectedClaimId(null);
  }

  if (authChecking) {
    return (
      <div className="loading-screen">
        <p className="muted">Checking session...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginForm
        onLoginSuccess={(loggedInUser) => {
          setUser(loggedInUser);
        }}
      />
    );
  }

  const isFinance = user.role === "finance";

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-inline">
            <span className="brand-mark small" aria-hidden="true">₹</span>
            <span className="brand-title">ClaimNow</span>
          </div>

          <div className="user-bar">
            {isFinance && (
              <NotificationBell
                refreshToken={notificationRefreshToken}
                onOpenClaim={(claimId) => setSelectedClaimId(claimId)}
              />
            )}
            <div className="user-meta">
              <span className="user-name">{user.name}</span>
              <span className={`role-badge role-${user.role}`}>
                {isFinance ? "Finance" : "Employee"}
              </span>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        <div className="page-header">
          <div>
            <h1>{isFinance ? "All Expense Claims" : "My Expense Claims"}</h1>
            <p className="muted">
              {isFinance
                ? "Review pending employee claims, approve them, or reject with a reason."
                : "Submit new Travel or Meals claims in INR and track Finance decisions."}
            </p>
          </div>
        </div>

        <ClaimForm
          user={user}
          onCreated={() => {
            if (statusFilter === "All" || statusFilter === "Pending") {
              loadClaims(statusFilter);
            } else {
              handleFilterChange("Pending");
            }
            if (isFinance) {
              setNotificationRefreshToken((n) => n + 1);
            }
          }}
        />

        <section className="card">
          <div className="card-header list-header">
            <div>
              <h2>
                Claims{" "}
                <span className="count-badge">{claims.length}</span>
              </h2>
            </div>
            <div className="toolbar">
              <ClaimFilters value={statusFilter} onChange={handleFilterChange} />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => loadClaims(statusFilter)}
                disabled={loadingClaims}
              >
                Refresh
              </button>
            </div>
          </div>

          {listError && (
            <div className="alert alert-error" role="alert">
              {listError}
            </div>
          )}

          <ClaimTable
            claims={claims}
            loading={loadingClaims}
            isFinance={isFinance}
            onSelect={(id) => setSelectedClaimId(id)}
          />
        </section>
      </main>

      {selectedClaimId && (
        <ClaimDetailModal
          claimId={selectedClaimId}
          user={user}
          onClose={() => setSelectedClaimId(null)}
          onUpdated={() => loadClaims(statusFilter)}
        />
      )}
    </div>
  );
}
