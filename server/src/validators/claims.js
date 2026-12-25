import { CLAIM_CATEGORIES, CLAIM_STATUSES } from "../models/Claim.js";

const DECIMAL_NUMBER_PATTERN = /^-?\d+(\.\d+)?$/;

export function validateCreateClaim(body) {
  const errors = {};
  const source = body && typeof body === "object" && !Array.isArray(body) ? body : {};

  // Category: only "Travel" or "Meals"
  const rawCategory = source.category;
  const category = typeof rawCategory === "string" ? rawCategory.trim() : "";
  if (!category) {
    errors.category = "Category is required.";
  } else if (!CLAIM_CATEGORIES.includes(category)) {
    errors.category = `Category must be one of: ${CLAIM_CATEGORIES.join(", ")}.`;
  }

  // Amount: required, finite number in INR strictly > 0, up to 2 decimal places
  const rawAmount = source.amount;
  let amount = null;
  if (
    rawAmount === undefined ||
    rawAmount === null ||
    (typeof rawAmount === "string" && rawAmount.trim() === "")
  ) {
    errors.amount = "Amount is required.";
  } else if (
    typeof rawAmount === "boolean" ||
    (typeof rawAmount !== "number" && typeof rawAmount !== "string")
  ) {
    errors.amount = "Amount must be a valid number.";
  } else {
    const normalized = typeof rawAmount === "string" ? rawAmount.trim() : String(rawAmount);
    if (!DECIMAL_NUMBER_PATTERN.test(normalized)) {
      errors.amount = "Amount must be a valid number.";
    } else {
      const parsed = Number(normalized);
      if (!Number.isFinite(parsed)) {
        errors.amount = "Amount must be a valid finite number.";
      } else if (parsed <= 0) {
        errors.amount = "Amount must be greater than 0.";
      } else if (normalized.includes(".") && normalized.split(".")[1].length > 2) {
        errors.amount = "Amount can have at most 2 decimal places.";
      } else {
        amount = parsed;
      }
    }
  }

  // Purpose: required non-blank text
  const rawPurpose = source.purpose;
  const purpose = typeof rawPurpose === "string" ? rawPurpose.trim() : "";
  if (!purpose) {
    errors.purpose = "Purpose is required.";
  } else if (purpose.length > 500) {
    errors.purpose = "Purpose must be 500 characters or fewer.";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: { category, amount, purpose },
  };
}

export function validateRejectClaim(body) {
  const source = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  const reason = typeof source.reason === "string" ? source.reason.trim() : "";

  if (!reason) {
    return {
      isValid: false,
      errors: { reason: "A rejection reason is required." },
      data: null,
    };
  }
  if (reason.length > 500) {
    return {
      isValid: false,
      errors: { reason: "Rejection reason must be 500 characters or fewer." },
      data: null,
    };
  }

  return {
    isValid: true,
    errors: {},
    data: { reason },
  };
}

export function validateStatusFilter(rawStatus) {
  if (rawStatus === undefined || rawStatus === null || rawStatus === "") {
    return { isValid: true, status: null };
  }
  if (typeof rawStatus !== "string" || !CLAIM_STATUSES.includes(rawStatus)) {
    return {
      isValid: false,
      status: null,
      error: `Invalid status filter. Use one of: ${CLAIM_STATUSES.join(", ")}.`,
    };
  }
  return { isValid: true, status: rawStatus };
}
