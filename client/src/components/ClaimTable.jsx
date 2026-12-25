import { formatDateTime, formatINR } from "../api.js";

export default function ClaimTable({ claims, loading, isFinance, onSelect }) {
  if (loading) {
    return <p className="empty-state">Loading claims...</p>;
  }

  if (claims.length === 0) {
    return <p className="empty-state">No claims match this filter yet.</p>;
  }

  return (
    <div className="table-wrap">
      <table className="claims-table">
        <thead>
          <tr>
            <th>Claim ID</th>
            <th>Employee</th>
            <th>Category</th>
            <th className="num">Amount</th>
            <th>Purpose</th>
            <th>Status</th>
            <th>Submitted</th>
            <th className="actions-col">Action</th>
          </tr>
        </thead>
        <tbody>
          {claims.map((claim) => (
            <tr key={claim.id} onClick={() => onSelect(claim.id)} className="clickable-row">
              <td className="mono">{claim.claimCode}</td>
              <td>{claim.employeeName}</td>
              <td>{claim.category}</td>
              <td className="num strong">{formatINR(claim.amount)}</td>
              <td className="purpose-cell">{claim.purpose}</td>
              <td>
                <span className={`status-badge status-${claim.status.toLowerCase()}`}>
                  {claim.status}
                </span>
              </td>
              <td className="muted nowrap">{formatDateTime(claim.createdAt)}</td>
              <td className="actions-col">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(claim.id);
                  }}
                >
                  {isFinance && claim.status === "Pending" ? "Review" : "View"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
