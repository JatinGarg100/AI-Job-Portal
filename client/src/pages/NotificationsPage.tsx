import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
} from '../services/notification.service.js';
import { formatApiError } from '../services/api.js';
import type { InAppNotification } from '../types/index.js';
import {
  BellIcon,
  CheckCircleIcon,
  ClockIcon,
  XIcon,
  ArrowRightIcon,
} from '../components/icons/Icons.js';

type FilterTab = 'all' | 'unread' | 'read';

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function NotificationsPage() {
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [loading, setLoading]             = useState(true);
  const [errorMsg, setErrorMsg]           = useState('');
  const [activeTab, setActiveTab]         = useState<FilterTab>('all');
  const [actionInProgress, setActionInProgress] = useState<number | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setErrorMsg('');

    getNotifications(100)
      .then((res) => {
        if (!mounted) return;
        if (res.success && res.data) {
          setNotifications(res.data);
        } else {
          setErrorMsg(res.message ?? 'Failed to load notifications.');
        }
      })
      .catch((err) => {
        if (mounted) setErrorMsg(formatApiError(err, 'Failed to load notifications.'));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  const filteredNotifications = useMemo(() => {
    if (activeTab === 'unread') return notifications.filter((n) => !n.is_read);
    if (activeTab === 'read') return notifications.filter((n) => n.is_read);
    return notifications;
  }, [notifications, activeTab]);

  async function handleMarkRead(id: number) {
    try {
      setActionInProgress(id);
      const res = await markNotificationAsRead(id);
      if (res.success) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
        );
      }
    } catch {
      // Ignore
    } finally {
      setActionInProgress(null);
    }
  }

  async function handleMarkAllRead() {
    if (unreadCount === 0) return;
    try {
      const res = await markAllNotificationsAsRead();
      if (res.success) {
        setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      }
    } catch {
      // Ignore
    }
  }

  async function handleDelete(id: number) {
    try {
      setActionInProgress(id);
      const res = await deleteNotification(id);
      if (res.success) {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
      }
    } catch {
      // Ignore
    } finally {
      setActionInProgress(null);
    }
  }

  function handleActionClick(notif: InAppNotification) {
    if (!notif.is_read) {
      handleMarkRead(notif.id);
    }
    if (notif.type.includes('status') || notif.type.includes('application')) {
      navigate('/applications');
    } else if (notif.type.includes('applicant')) {
      navigate('/recruiter/jobs');
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '5rem 1rem', gap: '1rem' }}>
        <span className="loading-spinner" aria-hidden="true" />
        <span style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', fontWeight: 500 }}>
          Loading your notifications…
        </span>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem', maxWidth: '900px', margin: '0 auto', width: '100%' }}>
      {/* ── Page Header ────────────────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: 'var(--color-coral)',
              display: 'block',
              marginBottom: '0.25rem',
            }}
          >
            Activity Stream
          </span>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-primary-navy)', letterSpacing: '-0.035em', fontFamily: 'var(--font-heading)' }}>
            Notifications &amp; Activity
          </h1>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.925rem', marginTop: '0.25rem' }}>
            Real-time stage transitions, candidate submissions, and recruitment alerts.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="btn btn-secondary"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8125rem' }}
          >
            <CheckCircleIcon width={14} height={14} />
            <span>Mark all as read</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="auth-alert-error" role="alert">
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ── Filter Tabs Bar ─────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '1px solid var(--color-border)', paddingBottom: '0.75rem' }}>
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          style={{
            padding: '0.4rem 0.95rem',
            borderRadius: 'var(--radius-full)',
            fontSize: '0.8125rem',
            fontWeight: 700,
            cursor: 'pointer',
            border: activeTab === 'all' ? '1px solid var(--color-primary-navy)' : '1px solid var(--color-border)',
            background: activeTab === 'all' ? 'var(--color-primary-navy)' : 'var(--color-surface)',
            color: activeTab === 'all' ? 'var(--color-warm-ivory)' : 'var(--color-text-muted)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            transition: 'all 0.15s ease',
          }}
        >
          <span>All</span>
          <span style={{ fontSize: '0.725rem', background: activeTab === 'all' ? 'rgba(255,255,255,0.2)' : 'var(--color-canvas)', color: activeTab === 'all' ? '#fff' : 'var(--color-text-muted)', padding: '0.1rem 0.45rem', borderRadius: 'var(--radius-full)' }}>
            {notifications.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('unread')}
          style={{
            padding: '0.4rem 0.95rem',
            borderRadius: 'var(--radius-full)',
            fontSize: '0.8125rem',
            fontWeight: 700,
            cursor: 'pointer',
            border: activeTab === 'unread' ? '1px solid var(--color-coral)' : '1px solid var(--color-border)',
            background: activeTab === 'unread' ? 'var(--color-coral)' : 'var(--color-surface)',
            color: activeTab === 'unread' ? '#ffffff' : 'var(--color-text-muted)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            transition: 'all 0.15s ease',
          }}
        >
          <span>Unread</span>
          <span style={{ fontSize: '0.725rem', background: activeTab === 'unread' ? 'rgba(255,255,255,0.25)' : 'var(--color-canvas)', color: activeTab === 'unread' ? '#fff' : 'var(--color-coral)', padding: '0.1rem 0.45rem', borderRadius: 'var(--radius-full)', fontWeight: 800 }}>
            {unreadCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('read')}
          style={{
            padding: '0.4rem 0.95rem',
            borderRadius: 'var(--radius-full)',
            fontSize: '0.8125rem',
            fontWeight: 700,
            cursor: 'pointer',
            border: activeTab === 'read' ? '1px solid var(--color-primary-navy)' : '1px solid var(--color-border)',
            background: activeTab === 'read' ? 'var(--color-primary-navy)' : 'var(--color-surface)',
            color: activeTab === 'read' ? 'var(--color-warm-ivory)' : 'var(--color-text-muted)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            transition: 'all 0.15s ease',
          }}
        >
          <span>Read</span>
          <span style={{ fontSize: '0.725rem', background: activeTab === 'read' ? 'rgba(255,255,255,0.2)' : 'var(--color-canvas)', color: activeTab === 'read' ? '#fff' : 'var(--color-text-muted)', padding: '0.1rem 0.45rem', borderRadius: 'var(--radius-full)' }}>
            {notifications.length - unreadCount}
          </span>
        </button>
      </div>

      {/* ── Notifications List ───────────────────────────────────────── */}
      {filteredNotifications.length === 0 ? (
        <div
          className="saas-card"
          style={{
            padding: '4rem 2rem',
            textAlign: 'center',
            background: 'var(--color-surface)',
            border: '1px dashed var(--color-border)',
            borderRadius: 'var(--radius-lg)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.75rem',
          }}
        >
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--color-canvas)',
              color: 'var(--color-coral)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid var(--color-border)',
            }}
          >
            <BellIcon width={28} height={28} />
          </div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-primary-navy)', margin: 0, fontFamily: 'var(--font-heading)' }}>
            {activeTab === 'unread' ? 'No unread notifications' : 'No notifications found'}
          </h2>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.925rem', maxWidth: '420px', margin: 0 }}>
            {activeTab === 'unread'
              ? 'You have caught up with all your notifications!'
              : 'Updates regarding your applications, status timeline changes, and hiring updates will appear here.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {filteredNotifications.map((notif) => (
            <div
              key={notif.id}
              className="saas-interactive-card"
              style={{
                padding: '1.25rem 1.5rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
                background: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderLeft: notif.is_read
                  ? '4px solid var(--color-border)'
                  : '4px solid var(--color-coral)',
                borderRadius: 'var(--radius-lg)',
                boxShadow: 'var(--shadow-xs)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  {!notif.is_read && (
                    <span
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        background: 'var(--color-coral)',
                        flexShrink: 0,
                      }}
                      title="Unread"
                    />
                  )}
                  <h3
                    style={{
                      fontSize: '1rem',
                      fontWeight: notif.is_read ? 700 : 800,
                      color: 'var(--color-primary-navy)',
                      margin: 0,
                      fontFamily: 'var(--font-heading)',
                    }}
                  >
                    {notif.title}
                  </h3>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      color: 'var(--color-text-muted)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                    }}
                  >
                    <ClockIcon width={13} height={13} />
                    <span>{formatDateTime(notif.created_at)}</span>
                  </span>

                  <button
                    type="button"
                    title="Delete notification"
                    onClick={() => handleDelete(notif.id)}
                    disabled={actionInProgress === notif.id}
                    className="btn-ghost"
                    style={{
                      padding: '0.25rem',
                      borderRadius: 'var(--radius-sm)',
                      border: 'none',
                      background: 'transparent',
                      color: 'var(--color-text-muted)',
                      cursor: 'pointer',
                    }}
                  >
                    <XIcon width={15} height={15} />
                  </button>
                </div>
              </div>

              <p
                style={{
                  margin: 0,
                  fontSize: '0.875rem',
                  color: 'var(--color-text-main)',
                  lineHeight: 1.55,
                  paddingLeft: notif.is_read ? 0 : '1.15rem',
                }}
              >
                {notif.message}
              </p>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  alignItems: 'center',
                  gap: '0.65rem',
                  paddingTop: '0.5rem',
                  borderTop: '1px solid var(--color-border)',
                }}
              >
                {!notif.is_read && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(notif.id)}
                    disabled={actionInProgress === notif.id}
                    className="btn btn-ghost"
                    style={{ fontSize: '0.8125rem', padding: '0.3rem 0.65rem' }}
                  >
                    Mark as read
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleActionClick(notif)}
                  className="btn btn-secondary btn-sm"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8125rem' }}
                >
                  <span>View Details</span>
                  <ArrowRightIcon width={13} height={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
