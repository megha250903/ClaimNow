import express from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  approveClaim,
  createClaim,
  getClaimById,
  listClaims,
  rejectClaim,
} from "../controllers/claimController.js";

const router = express.Router();

// Every claims endpoint requires a server-verified session.
router.use(requireAuth);

router.get("/", listClaims);
router.get("/:id", getClaimById);
router.post("/", createClaim);
router.post("/:id/approve", requireRole("finance"), approveClaim);
router.post("/:id/reject", requireRole("finance"), rejectClaim);

export default router;
