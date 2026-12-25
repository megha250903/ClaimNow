import mongoose from "mongoose";
import { Claim } from "../models/Claim.js";
import { nextClaimCode } from "../models/Counter.js";
import { Notification } from "../models/Notification.js";
import { User } from "../models/User.js";
import {
  validateCreateClaim,
  validateRejectClaim,
  validateStatusFilter,
} from "../validators/claims.js";

export async function listClaims(req, res, next) {
  try {
    const filterCheck = validateStatusFilter(req.query.status);
    if (!filterCheck.isValid) {
      return res.status(400).json({ error: filterCheck.error });
    }

    const query = {};
    // Employees may only view their own claims; Finance views all claims.
    if (req.user.role !== "finance") {
      query.employeeId = req.user._id;
    }
    if (filterCheck.status) {
      query.status = filterCheck.status;
    }

    const claims = await Claim.find(query).sort({ createdAt: -1 });
    return res.json({ claims: claims.map((claim) => claim.toPublicJSON()) });
  } catch (err) {
    return next(err);
  }
}

export async function getClaimById(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: "Invalid claim ID." });
    }

    const claim = await Claim.findById(id);
    if (!claim) {
      return res.status(404).json({ error: "Claim not found." });
    }

    if (req.user.role !== "finance" && !claim.employeeId.equals(req.user._id)) {
      return res
        .status(403)
        .json({ error: "You do not have permission to view this claim." });
    }

    return res.json({ claim: claim.toPublicJSON() });
  } catch (err) {
    return next(err);
  }
}

export async function createClaim(req, res, next) {
  try {
    const validation = validateCreateClaim(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        error: "Please fix the highlighted errors.",
        details: validation.errors,
      });
    }

    const { category, amount, purpose } = validation.data;
    const claimCode = await nextClaimCode();
    const now = new Date();

    // Always derive employee and initial status from the server-verified identity.
    const claim = await Claim.create({
      claimCode,
      employeeId: req.user._id,
      employeeName: req.user.name,
      category,
      amount,
      purpose,
      status: "Pending",
      rejectionReason: null,
      decidedBy: null,
      decidedAt: null,
      history: [
        {
          status: "Pending",
          actorId: req.user._id,
          actorName: req.user.name,
          actorRole: req.user.role,
          note: "Claim submitted",
          timestamp: now,
        },
      ],
    });

    const financeUsers = await User.find({ role: "finance" }).select("_id").lean();
    if (financeUsers.length > 0) {
      const formattedAmount = amount.toLocaleString("en-IN", {
        maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
      });
      await Notification.insertMany(
        financeUsers.map((financeUser) => ({
          recipientId: financeUser._id,
          claimId: claim._id,
          claimCode: claim.claimCode,
          message: `${req.user.name} submitted ${category} claim ${claim.claimCode} for ₹${formattedAmount}`,
        }))
      );
    }

    return res.status(201).json({ claim: claim.toPublicJSON() });
  } catch (err) {
    return next(err);
  }
}

async function decideClaim({ req, res, next, nextStatus, note, rejectionReason }) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: "Invalid claim ID." });
    }

    const now = new Date();

    // Single atomic conditional update guarantees a Pending claim can only be
    // decided once, even when two requests arrive concurrently.
    const updated = await Claim.findOneAndUpdate(
      { _id: id, status: "Pending" },
      {
        $set: {
          status: nextStatus,
          decidedBy: req.user._id,
          decidedAt: now,
          rejectionReason,
        },
        $push: {
          history: {
            status: nextStatus,
            actorId: req.user._id,
            actorName: req.user.name,
            actorRole: req.user.role,
            note,
            timestamp: now,
          },
        },
      },
      { new: true, runValidators: true }
    );

    if (!updated) {
      const exists = await Claim.exists({ _id: id });
      if (!exists) {
        return res.status(404).json({ error: "Claim not found." });
      }
      return res.status(409).json({
        error: "Claim has already been decided and cannot be changed.",
      });
    }

    return res.json({ claim: updated.toPublicJSON() });
  } catch (err) {
    return next(err);
  }
}

export function approveClaim(req, res, next) {
  return decideClaim({
    req,
    res,
    next,
    nextStatus: "Approved",
    note: "Claim approved",
    rejectionReason: null,
  });
}

export function rejectClaim(req, res, next) {
  const validation = validateRejectClaim(req.body);
  if (!validation.isValid) {
    return res.status(400).json({
      error: validation.errors.reason,
      details: validation.errors,
    });
  }

  return decideClaim({
    req,
    res,
    next,
    nextStatus: "Rejected",
    note: validation.data.reason,
    rejectionReason: validation.data.reason,
  });
}
