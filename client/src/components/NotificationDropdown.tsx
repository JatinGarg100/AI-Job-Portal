import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getNotifications,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from '../services/notification.service.js';
import type { InAppNotification } from '../types/index.js';
import {
  BellIcon,
  ArrowRightIcon,
} from './icons/Icons.js';

function formatRelativeTime(dateString: string): string {
  const now = Date.now();
  const past = new Date(dateString).getTime();
  const diffInSecs = Math.max(0, Math.floor((now - past) / 1000));

  if (diffInSecs < 60) return 'Just now';
  const mins = Math.floor(diffInSecs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateString).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export default function NotificationDropdown() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [recentNotifications, setRecentNotifications] = useState<InAppNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Poll for unread notification count periodically
  useEffect(() => {
    let mounted = true;

    async function fetchCount() {
      try {
        const res = await getUnreadNotificationCount();
        if (mounted && res.success && res.data) {
          setUnreadCount(res.data.unread_count);
        }
      } catch {
        // Silent fail for polling
      }
    }

    fetchCount();
    const interval = setInterval(fetchCount, 30000); // Poll every 30 seconds

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  // Fetch recent notifications when dropdown is opened
  useEffect(() => {
    if (!isOpen) return;

    let mounted = true;
    setLoading(true);

    getNotifications(6)
      .then((res) => {
        if (mounted && res.success && res.data) {
          setRecentNotifications(res.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [isOpen]);

  // Click outside listener to close dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  async function handleMarkAsRead(notif: InAppNotification, e?: React.MouseEvent) {
    if (e) e.stopPropagation();
    if (notif.is_read) return;

    try {
      await markNotificationAsRead(notif.id);
      setRecentNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Ignore error
    }
  }

  async function handleMarkAllAsRead() {
    try {
      await markAllNotificationsAsRead();
      setRecentNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // Ignore error
    }
  }

  function handleNotificationClick(notif: InAppNotification) {
    handleMarkAsRead(notif);
    setIsOpen(false);

    // Contextual navigation
    if (notif.type.includes('status') || notif.type.includes('application')) {
      navigate('/applications');
    } else if (notif.type.includes('applicant')) {
      navigate('/recruiter/jobs');
    } else {
      navigate('/notifications');
    }
  }

  return (
    <div ref={dropdownRef} style={{ position: 'relative', display: 'inline-block' }}>
      {/* Bell Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={isOpen}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          width: '38px',
          height: '38px',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--color-border)',
          background: isOpen ? 'var(--color-surface-hover)' : 'var(--color-surface)',
          color: unreadCount > 0 ? 'var(--color-coral)' : 'var(--color-text-main)',
          cursor: 'pointer',
          transition: 'all 0.15s ease',
        }}
        title="Notifications"
      >
        <BellIcon width={18} height={18} />
        {unreadCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: '-4px',
              right: '-4px',
              minWidth: '18px',
              height: '18px',
              padding: '0 4px',
              borderRadius: '9px',
              background: 'var(--color-coral)',
              color: '#FFFFFF',
              fontSize: '0.6875rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 0 2px var(--color-surface)',
            }}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Panel */}
      {isOpen && (
        <div
          role="region"
          aria-label="Notification center"
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            width: '360px',
            maxWidth: 'calc(100vw - 2rem)',
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-xl)',
            zIndex: 1050,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.9rem 1.15rem',
              borderBottom: '1px solid var(--color-border)',
              background: 'var(--color-canvas)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontWeight: 800, fontSize: '0.9375rem', color: 'var(--color-primary-navy)' }}>
                Notifications
              </span>
              {unreadCount > 0 && (
                <span
                  style={{
                    fontSize: '0.725rem',
                    fontWeight: 700,
                    padding: '0.1rem 0.5rem',
                    borderRadius: 'var(--radius-full)',
                    background: 'rgba(139, 92, 246, 0.15)',
                    color: 'var(--color-coral)',
                  }}
                >
                  {unreadCount} new
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--color-teal)',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  padding: '0.2rem 0.4rem',
                  borderRadius: 'var(--radius-sm)',
                }}
              >
                Mark all read
              </button>
            )}
          </div>

          {/* List Content */}
          <div
            style={{
              maxHeight: '340px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {loading ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem', gap: '0.65rem' }}>
                <span className="loading-spinner" aria-hidden="true" style={{ width: 16, height: 16 }} />
                <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>Loading notifications…</span>
              </div>
            ) : recentNotifications.length === 0 ? (
              <div style={{ padding: '2.5rem 1.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{ width: '42px', height: '42px', borderRadius: '50%', background: 'var(--color-canvas)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-text-muted)' }}>
                  <BellIcon width={20} height={20} />
                </div>
                <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-primary-navy)' }}>
                  No notifications yet
                </div>
                <p style={{ margin: 0, fontSize: '0.8125rem', color: 'var(--color-text-muted)', lineHeight: 1.4 }}>
                  You&apos;ll be notified about application updates, status changes, and new candidates.
                </p>
              </div>
            ) : (
              recentNotifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => handleNotificationClick(notif)}
                  style={{
                    padding: '0.85rem 1.15rem',
                    borderBottom: '1px solid var(--color-border)',
                    background: notif.is_read ? 'transparent' : 'rgba(34, 211, 238, 0.08)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.35rem',
                    transition: 'background 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'var(--color-surface-hover)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = notif.is_read
                      ? 'transparent'
                      : 'rgba(34, 211, 238, 0.08)';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      {!notif.is_read && (
                        <span
                          style={{
                            width: '7px',
                            height: '7px',
                            borderRadius: '50%',
                            background: 'var(--color-coral)',
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <span
                        style={{
                          fontSize: '0.84rem',
                          fontWeight: notif.is_read ? 600 : 800,
                          color: 'var(--color-primary-navy)',
                        }}
                      >
                        {notif.title}
                      </span>
                    </div>

                    <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
                      {formatRelativeTime(notif.created_at)}
                    </span>
                  </div>

                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.785rem',
                      color: 'var(--color-text-muted)',
                      lineHeight: 1.45,
                      paddingLeft: notif.is_read ? 0 : '0.9rem',
                    }}
                  >
                    {notif.message}
                  </p>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div
            style={{
              padding: '0.65rem 1.15rem',
              borderTop: '1px solid var(--color-border)',
              background: 'var(--color-canvas)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                navigate('/notifications');
              }}
              style={{
                border: 'none',
                background: 'transparent',
                color: 'var(--color-primary-navy)',
                fontSize: '0.8125rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <span>View All Notifications</span>
              <ArrowRightIcon width={13} height={13} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
