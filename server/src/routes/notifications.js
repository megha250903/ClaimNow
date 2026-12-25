import express from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../controllers/notificationController.js";

const router = express.Router();

// Notification bell is for Finance reviewers only.
router.use(requireAuth, requireRole("finance"));

router.get("/", listNotifications);
router.patch("/:id/read", markNotificationRead);
router.post("/read-all", markAllNotificationsRead);

export default router;
