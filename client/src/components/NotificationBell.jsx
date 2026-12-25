import { useCallback, useEffect, useRef, useState } from "react";
import { api, formatDateTime } from "../api.js";

const POLL_INTERVAL_MS = 10000;

export default function NotificationBell({ refreshToken, onOpenClaim }) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState("");
  const containerRef = useRef(null);

  const loadNotifications = useCallback(async () => {
    try {
      const data = await api.listNotifications();
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load notifications.");
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    const intervalId = window.setInterval(loadNotifications, POLL_INTERVAL_MS);
    const handleFocus = () => loadNotifications();
    window.addEventListener("focus", handleFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
    };
  }, [loadNotifications, refreshToken]);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  async function handleToggle() {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      loadNotifications();
    }
  }

  async function handleNotificationClick(item) {
    if (!item.isRead) {
      try {
        const data = await api.markNotificationRead(item.id);
        setUnreadCount(data.unreadCount);
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? data.notification : n))
        );
      } catch {
        // Still open the claim even if marking read fails
      }
    }
    setOpen(false);
    onOpenClaim(item.claimId);
  }

  async function handleMarkAllRead() {
    try {
      await api.markAllNotificationsRead();
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (err) {
      setError(err.message || "Could not mark notifications as read.");
    }
  }

  const badgeLabel = unreadCount > 99 ? "99+" : String(unreadCount);

  return (
    <div className="bell-wrapper" ref={containerRef}>
      <button
        type="button"
        className={`bell-button ${unreadCount > 0 ? "has-unread" : ""}`}
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : "Notifications"
        }
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={handleToggle}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && <span className="bell-badge">{badgeLabel}</span>}
      </button>

      {open && (
        <div className="bell-popover" role="menu" aria-label="Finance notifications">
          <div className="bell-popover-header">
            <h3>Notifications</h3>
            <button
              type="button"
              className="link-button"
              disabled={unreadCount === 0}
              onClick={handleMarkAllRead}
            >
              Mark all read
            </button>
          </div>

          {error && <div className="bell-error">{error}</div>}

          {notifications.length === 0 ? (
            <p className="bell-empty">No new claim notifications yet.</p>
          ) : (
            <ul className="bell-list">
              {notifications.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`bell-item ${item.isRead ? "read" : "unread"}`}
                    onClick={() => handleNotificationClick(item)}
                  >
                    <span className="bell-dot" aria-hidden="true" />
                    <span className="bell-item-body">
                      <span className="bell-message">{item.message}</span>
                      <span className="bell-time">
                        {formatDateTime(item.createdAt)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
