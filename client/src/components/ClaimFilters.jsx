const FILTERS = ["All", "Pending", "Approved", "Rejected"];

export default function ClaimFilters({ value, onChange }) {
  return (
    <div className="filter-group" role="tablist" aria-label="Filter claims by status">
      {FILTERS.map((status) => {
        const active = value === status;
        return (
          <button
            key={status}
            type="button"
            role="tab"
            aria-selected={active}
            className={`filter-pill ${active ? "active" : ""}`}
            onClick={() => onChange(status)}
          >
            {status}
          </button>
        );
      })}
    </div>
  );
}
