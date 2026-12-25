import express from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  getDemoConfig,
  getMe,
  login,
  logout,
} from "../controllers/authController.js";

const router = express.Router();

router.get("/demo-config", getDemoConfig);
router.post("/login", login);
router.post("/logout", requireAuth, logout);
router.get("/me", requireAuth, getMe);

export default router;
