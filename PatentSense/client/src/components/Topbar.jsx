import React, { useCallback, useEffect, useState } from "react";
import { useLocation, Link, useNavigate } from "react-router-dom";
import { Search, Plus, Bell, Check, CheckCheck, RotateCw } from "lucide-react";
import Button from "./Button";

function formatLocalDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time unavailable";
  return new Intl.DateTimeFormat(undefined, {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short"
  }).format(date);
}

export default function Topbar({ user }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [showNotifs, setShowNotifs] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [adminNotifications, setAdminNotifications] = useState([]);
  const [notificationsError, setNotificationsError] = useState("");
  const [busyNotificationId, setBusyNotificationId] = useState(null);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const isAdmin = user?.role === "admin";

  const loadAdminNotifications = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const response = await fetch("/api/admin/notifications", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
      setAdminNotifications(data);
      setNotificationsError("");
    } catch (error) {
      setNotificationsError(error.message || "Could not load notifications.");
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) {
      setAdminNotifications([]);
      return undefined;
    }
    loadAdminNotifications();
    const timer = window.setInterval(loadAdminNotifications, 30000);
    return () => window.clearInterval(timer);
  }, [isAdmin, loadAdminNotifications]);

  const unreadNotificationCount = adminNotifications.filter(item => !item.is_read).length;

  async function updateNotificationReadState(item, isRead) {
    setBusyNotificationId(item.id);
    try {
      const response = await fetch(`/api/admin/notifications/${item.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`
        },
        body: JSON.stringify({ is_read: isRead })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || `Request failed (${response.status})`);
      setAdminNotifications(current => current.map(notification =>
        notification.id === item.id ? { ...notification, is_read: isRead ? 1 : 0 } : notification
      ));
    } catch (error) {
      setNotificationsError(error.message || "Could not update notification.");
    } finally {
      setBusyNotificationId(null);
    }
  }

  async function markAllNotificationsRead() {
    setMarkingAllRead(true);
    try {
      const response = await fetch("/api/admin/notifications/read-all", {
        method: "POST",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || `Request failed (${response.status})`);
      setAdminNotifications(current => current.map(item => ({ ...item, is_read: 1 })));
      setNotificationsError("");
    } catch (error) {
      setNotificationsError(error.message || "Could not mark notifications as read.");
    } finally {
      setMarkingAllRead(false);
    }
  }

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  const handleGlobalSearch = (e) => {
    if (e.key === "Enter" && searchQuery.trim()) {
      navigate(`/patent-library?search=${encodeURIComponent(searchQuery)}`);
    }
  };

  return (
    <header className="h-16 border-b border-[#262626] bg-[#0A0A0A] px-8 flex items-center justify-between z-10 sticky top-0 no-print text-[#D4D4D4]">
      {/* Title & Greeting */}
      <div>
        <h2 className="font-display font-bold text-sm text-white">
          {getGreeting()},{" "}
          <span className="text-[#A3A3A3] font-normal">
            {user?.fullName || "Researcher"}
          </span>
        </h2>
        <p className="text-[11px] text-[#666666]">
          Analyze patent novelty and discover relevant prior art.
        </p>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-4">
        {/* Quick Search */}
        <div className="hidden lg:flex items-center relative w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#666666]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleGlobalSearch}
            placeholder="Search patents or IPC codes..."
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-[#262626] bg-[#111111] text-white text-xs placeholder-[#525252] outline-none focus:border-white focus:ring-1 focus:ring-white/20"
          />
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => { setShowNotifs(!showNotifs); loadAdminNotifications(); }}
            className="p-2 rounded-xl border border-[#262626] bg-[#111111] text-[#A3A3A3] hover:text-white hover:border-[#404040] transition-colors relative"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {isAdmin && unreadNotificationCount > 0 && (
              <span className="absolute -top-2 -right-2 min-w-5 h-5 px-1 rounded-full bg-white text-black text-[10px] font-bold flex items-center justify-center">
                {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
              </span>
            )}
          </button>

          {showNotifs && (
            <div className="absolute right-0 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#262626] bg-[#111111] shadow-2xl p-4 space-y-3 z-50 text-xs">
              <div className="flex justify-between items-center border-b border-[#262626] pb-2 font-bold text-white">
                <span>Notifications</span>
                {isAdmin && <span className="text-[10px] text-[#A3A3A3]">{unreadNotificationCount} unread</span>}
              </div>
              {isAdmin && (
                <div className="flex justify-end">
                  <button type="button" onClick={markAllNotificationsRead} disabled={!unreadNotificationCount || markingAllRead} className="text-[11px] text-[#A3A3A3] hover:text-white disabled:opacity-40">
                    {markingAllRead ? "Saving…" : "Mark all read"}
                  </button>
                </div>
              )}
              {notificationsError && <p role="alert" className="text-[11px] text-red-300">{notificationsError}</p>}
              <div className="space-y-2 max-h-[60vh] overflow-y-auto" aria-live="polite">
                {isAdmin ? adminNotifications.map(item => (
                  <article key={item.id} className={`p-2.5 rounded-xl border ${item.is_read ? "border-[#262626] bg-[#0A0A0A]" : "border-[#404040] bg-[#1A1A1A]"}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="text-[10px] font-bold uppercase tracking-wide text-[#A3A3A3]">{item.level}{!item.is_read && " · Unread"}</div>
                        <p className="text-xs text-white break-words">{item.message}</p>
                        <p className="text-[10px] text-[#777]">{item.actor_email || "System"} · {formatLocalDateTime(item.created_at_utc)}</p>
                      </div>
                      <button type="button" onClick={() => updateNotificationReadState(item, !item.is_read)} disabled={busyNotificationId === item.id} className="shrink-0 rounded-md p-1.5 text-[#A3A3A3] hover:bg-[#262626] hover:text-white disabled:opacity-40" aria-label={item.is_read ? "Mark as unread" : "Mark as read"} title={item.is_read ? "Mark as unread" : "Mark as read"}>
                        {item.is_read ? <RotateCw className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </article>
                )) : <p className="py-3 text-center text-[#777]">No notifications available.</p>}
                {isAdmin && adminNotifications.length === 0 && !notificationsError && (
                  <div className="py-4 text-center text-[#777]"><CheckCheck className="mx-auto mb-2 h-4 w-4" />You are all caught up.</div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Primary CTA */}
        {location.pathname !== "/new-analysis" &&
          location.pathname !== "/search" && (
            <Link to="/new-analysis">
              <Button variant="primary" size="sm" icon={Plus}>
                New Patent Analysis
              </Button>
            </Link>
          )}

        {/* Profile Avatar */}
        <Link
          to="/settings"
          className="flex items-center gap-2 border-l border-[#262626] pl-4"
        >
          <div className="w-8 h-8 rounded-full bg-white text-black font-black flex items-center justify-center text-xs">
            {user?.fullName?.charAt(0) || "U"}
          </div>
          <div className="hidden md:block text-left leading-tight">
            <span className="block text-xs font-semibold text-white">
              {user?.fullName || "User"}
            </span>
            <span className="block text-[10px] text-[#666666]">
              {user?.email}
            </span>
          </div>
        </Link>
      </div>
    </header>
  );
}
