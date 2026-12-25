import mongoose from "mongoose";
import { Notification } from "../models/Notification.js";

export async function listNotifications(req, res, next) {
  try {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ recipientId: req.user._id })
        .sort({ createdAt: -1 })
        .limit(30),
      Notification.countDocuments({
        recipientId: req.user._id,
        isRead: false,
      }),
    ]);

    return res.json({
      notifications: notifications.map((item) => item.toPublicJSON()),
      unreadCount,
    });
  } catch (err) {
    return next(err);
  }
}

export async function markNotificationRead(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: "Invalid notification ID." });
    }

    const updated = await Notification.findOneAndUpdate(
      { _id: id, recipientId: req.user._id },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ error: "Notification not found." });
    }

    const unreadCount = await Notification.countDocuments({
      recipientId: req.user._id,
      isRead: false,
    });

    return res.json({
      notification: updated.toPublicJSON(),
      unreadCount,
    });
  } catch (err) {
    return next(err);
  }
}

export async function markAllNotificationsRead(req, res, next) {
  try {
    await Notification.updateMany(
      { recipientId: req.user._id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );

    return res.json({ unreadCount: 0 });
  } catch (err) {
    return next(err);
  }
}
