import { useState } from "react";
import { api } from "../api.js";

export default function ClaimForm({ user, onCreated }) {
  const [category, setCategory] = useState("Travel");
  const [amount, setAmount] = useState("");
  const [purpose, setPurpose] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setFieldErrors({});
    setFormError("");
    setSuccessMessage("");
    setSubmitting(true);

    try {
      // Send only claim details; employee identity is derived from the server session.
      const data = await api.createClaim({ category, amount, purpose });
      setAmount("");
      setPurpose("");
      setCategory("Travel");
      setSuccessMessage(
        `Submitted ${data.claim.claimCode} with status ${data.claim.status}.`
      );
      onCreated(data.claim);
    } catch (err) {
      if (err.details && typeof err.details === "object") {
        setFieldErrors(err.details);
      }
      setFormError(err.message || "Could not submit claim.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>New expense claim</h2>
          <p className="muted">
            Submitted under your verified account. All fields are required.
          </p>
        </div>
      </div>

      {/* noValidate lets server-side validation run and return field errors to React */}
      <form onSubmit={handleSubmit} noValidate className="claim-form">
        {formError && (
          <div className="alert alert-error span-full" role="alert">
            {formError}
          </div>
        )}
        {successMessage && (
          <div className="alert alert-success span-full" role="status">
            {successMessage}
          </div>
        )}

        <div className="field">
          <label htmlFor="claim-employee">Employee</label>
          <input
            id="claim-employee"
            type="text"
            value={`${user.name} (${user.email})`}
            disabled
            readOnly
          />
        </div>

        <div className="field">
          <label htmlFor="claim-category">Category</label>
          <select
            id="claim-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-invalid={Boolean(fieldErrors.category)}
          >
            <option value="Travel">Travel</option>
            <option value="Meals">Meals</option>
          </select>
          {fieldErrors.category && (
            <span className="field-error" role="alert">
              {fieldErrors.category}
            </span>
          )}
        </div>

        <div className="field">
          <label htmlFor="claim-amount">Amount (INR)</label>
          <input
            id="claim-amount"
            type="text"
            inputMode="decimal"
            placeholder="e.g. 10000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-invalid={Boolean(fieldErrors.amount)}
          />
          {fieldErrors.amount && (
            <span className="field-error" role="alert">
              {fieldErrors.amount}
            </span>
          )}
        </div>

        <div className="field span-full">
          <label htmlFor="claim-purpose">Purpose</label>
          <textarea
            id="claim-purpose"
            rows={2}
            placeholder="e.g. Client visit"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            aria-invalid={Boolean(fieldErrors.purpose)}
          />
          {fieldErrors.purpose && (
            <span className="field-error" role="alert">
              {fieldErrors.purpose}
            </span>
          )}
        </div>

        <div className="form-actions span-full">
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? "Submitting..." : "Submit claim"}
          </button>
        </div>
      </form>
    </section>
  );
}
