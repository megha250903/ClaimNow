import { useEffect, useState } from "react";
import { api, formatDateTime, formatINR } from "../api.js";

export default function ClaimDetailModal({ claimId, user, onClose, onUpdated }) {
  const [claim, setClaim] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reason, setReason] = useState("");
  const [busyAction, setBusyAction] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError("");
    setActionError("");
    setReason("");

    api
      .getClaim(claimId)
      .then((data) => {
        if (!cancelled) setClaim(data.claim);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message || "Could not load claim.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [claimId]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  async function handleApprove() {
    setActionError("");
    setBusyAction("approve");
    try {
      const data = await api.approveClaim(claim.id);
      setClaim(data.claim);
      onUpdated(data.claim);
    } catch (err) {
      setActionError(err.message || "Failed to approve claim.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleReject(event) {
    event.preventDefault();
    setActionError("");
    setBusyAction("reject");
    try {
      const data = await api.rejectClaim(claim.id, reason);
      setClaim(data.claim);
      setReason("");
      onUpdated(data.claim);
    } catch (err) {
      setActionError(err.message || "Failed to reject claim.");
    } finally {
      setBusyAction(null);
    }
  }

  const canDecide = claim && user.role === "finance" && claim.status === "Pending";

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Claim details"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <p className="eyebrow mono">{claim ? claim.claimCode : "Claim"}</p>
            <h2>{claim ? claim.purpose : "Loading claim..."}</h2>
          </div>
          <button
            type="button"
            className="btn-icon"
            aria-label="Close modal"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        {loading && <p className="empty-state">Loading details...</p>}
        {loadError && (
          <div className="alert alert-error" role="alert">
            {loadError}
          </div>
        )}

        {claim && !loading && (
          <div className="modal-body">
            <div className="detail-grid">
              <div>
                <span className="detail-label">Status</span>
                <div>
                  <span className={`status-badge status-${claim.status.toLowerCase()}`}>
                    {claim.status}
                  </span>
                </div>
              </div>
              <div>
                <span className="detail-label">Amount</span>
                <div className="detail-value strong">{formatINR(claim.amount)}</div>
              </div>
              <div>
                <span className="detail-label">Employee</span>
                <div className="detail-value">{claim.employeeName}</div>
              </div>
              <div>
                <span className="detail-label">Category</span>
                <div className="detail-value">{claim.category}</div>
              </div>
              {claim.rejectionReason && (
                <div className="span-full">
                  <span className="detail-label">Rejection reason</span>
                  <div className="rejection-box">{claim.rejectionReason}</div>
                </div>
              )}
            </div>

            {canDecide && (
              <div className="decision-panel">
                <h3>Finance decision</h3>
                {actionError && (
                  <div className="alert alert-error" role="alert">
                    {actionError}
                  </div>
                )}

                <div className="decision-approve-row">
                  <button
                    type="button"
                    className="btn btn-success"
                    disabled={busyAction !== null}
                    onClick={handleApprove}
                  >
                    {busyAction === "approve" ? "Approving..." : "Approve claim"}
                  </button>
                </div>

                <form onSubmit={handleReject} noValidate className="reject-form">
                  <label htmlFor="reject-reason">Rejection reason (required to reject)</label>
                  <textarea
                    id="reject-reason"
                    rows={2}
                    placeholder="Explain why this claim is being rejected"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                  <div>
                    <button
                      type="submit"
                      className="btn btn-danger"
                      disabled={busyAction !== null}
                    >
                      {busyAction === "reject" ? "Rejecting..." : "Reject claim"}
                    </button>
                  </div>
                </form>
              </div>
            )}

            <div className="history-section">
              <h3>History</h3>
              <ol className="history-list">
                {claim.history.map((entry, idx) => (
                  <li key={`${entry.status}-${entry.timestamp}-${idx}`} className="history-item">
                    <div className="history-top">
                      <span className={`status-badge status-${entry.status.toLowerCase()}`}>
                        {entry.status}
                      </span>
                      <span className="history-actor">
                        {entry.actorName}{" "}
                        <span className="muted">({entry.actorRole})</span>
                      </span>
                      <span className="muted history-time">
                        {formatDateTime(entry.timestamp)}
                      </span>
                    </div>
                    {entry.note && <p className="history-note">{entry.note}</p>}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
