import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getMyApplications, withdrawApplication } from '../../services/application.service.js';
import { formatApiError } from '../../services/api.js';
import type { Application, ApplicationStatus } from '../../types/index.js';
import {
  FileTextIcon,
  SparklesIcon,
  ClockIcon,
  ArrowRightIcon,
  BuildingIcon,
  XIcon,
  AlertCircleIcon,
  CheckCircleIcon,
} from '../../components/icons/Icons.js';
import ApplicationTimelineModal from '../../components/ApplicationTimelineModal.js';

const STATUS_LABEL: Record<ApplicationStatus, string> = {
  applied:      'Applied',
  under_review: 'Under Review',
  shortlisted:  'Shortlisted',
  interview:    'Interview Stage',
  selected:     'Selected / Offer',
  rejected:     'Not Selected',
  withdrawn:    'Withdrawn',
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year:  'numeric',
    month: 'short',
    day:   'numeric',
  });
}

export default function MyApplicationsPage() {
  const navigate = useNavigate();

  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading]           = useState(true);
  const [errorMsg, setErrorMsg]         = useState('');
  const [selectedTimelineAppId, setSelectedTimelineAppId] = useState<number | null>(null);

  // Withdraw confirmation states
  const [confirmWithdrawApp, setConfirmWithdrawApp] = useState<Application | null>(null);
  const [withdrawNote, setWithdrawNote]             = useState('');
  const [withdrawing, setWithdrawing]               = useState(false);
  const [withdrawError, setWithdrawError]           = useState('');
  const [successBanner, setSuccessBanner]           = useState('');

  async function handleConfirmWithdraw() {
    if (!confirmWithdrawApp) return;
    setWithdrawing(true);
    setWithdrawError('');
    try {
      const res = await withdrawApplication(confirmWithdrawApp.id, withdrawNote);
      if (res.success) {
        setApplications((prev) =>
          prev.map((a) => (a.id === confirmWithdrawApp.id ? { ...a, status: 'withdrawn' } : a))
        );
        setSuccessBanner(`Your application for "${confirmWithdrawApp.job_title ?? 'the position'}" has been successfully withdrawn.`);
        setConfirmWithdrawApp(null);
        setWithdrawNote('');
      } else {
        setWithdrawError(res.message ?? 'Failed to withdraw application.');
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Failed to withdraw application.';
      setWithdrawError(msg);
    } finally {
      setWithdrawing(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg('');

    getMyApplications()
      .then((res) => {
        if (cancelled) return;
        if (res.success && res.data) {
          setApplications(res.data);
        } else {
          setErrorMsg(res.message ?? 'Failed to load applications.');
        }
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(formatApiError(err, 'Failed to load applications.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '5rem 1rem', gap: '1rem' }}>
        <span className="loading-spinner" aria-hidden="true" />
        <span style={{ color: 'var(--color-secondary-text)', fontSize: '0.9rem', fontWeight: 500 }}>
          Loading submitted applications…
        </span>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-ink-navy)' }}>My Applications</h1>
        <div className="auth-alert-error" role="alert">
          <span>{errorMsg}</span>
        </div>
      </div>
    );
  }

  if (applications.length === 0) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
        <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-ink-navy)', letterSpacing: '-0.035em' }}>My Applications</h1>
        <div className="saas-card" style={{ padding: '3.5rem 2rem', textAlign: 'center' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: 'var(--radius-md)', background: 'var(--color-warm-ivory)', color: 'var(--color-coral)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem', border: '1px solid var(--color-soft-stone)' }}>
            <FileTextIcon width={28} height={28} />
          </div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-ink-navy)', marginBottom: '0.35rem' }}>
            No Submitted Applications
          </h2>
          <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.925rem', maxWidth: '420px', margin: '0 auto 1.5rem' }}>
            You haven&apos;t submitted any job applications yet. Browse the job board to find open roles matching your skillset.
          </p>
          <button onClick={() => navigate('/jobs')} className="btn btn-primary" style={{ display: 'inline-flex' }}>
            <span>Browse Open Jobs</span>
            <ArrowRightIcon width={14} height={14} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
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
            Candidate Pipeline
          </span>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-ink-navy)', letterSpacing: '-0.035em' }}>
            Application Pipeline
          </h1>
          <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.925rem', marginTop: '0.25rem' }}>
            Track active stage updates across your submitted job candidacies.
          </p>
        </div>

        <div style={{ background: 'var(--color-surface-white)', border: '1px solid var(--color-soft-stone)', borderRadius: 'var(--radius-full)', padding: '0.35rem 0.95rem', fontSize: '0.8125rem', fontWeight: 700, color: 'var(--color-ink-navy)', display: 'flex', alignItems: 'center', gap: '0.45rem', boxShadow: 'var(--shadow-xs)' }}>
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--color-coral)' }} />
          <span>
            {applications.filter((a) => a.status !== 'withdrawn' && a.status !== 'rejected').length} Active &middot; {applications.length} Total Submitted
          </span>
        </div>
      </div>

      {/* Success banner */}
      {successBanner && (
        <div
          className="auth-alert-success"
          role="status"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <CheckCircleIcon width={18} height={18} />
            <span>{successBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessBanner('')}
            className="btn-ghost"
            style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: '0.2rem' }}
          >
            <XIcon width={16} height={16} />
          </button>
        </div>
      )}

      {/* ── Applications Cards List ─────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {applications.map((app) => (
          <div
            key={app.id}
            className="saas-interactive-card"
            style={{
              padding: '1.5rem 1.75rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
              <div>
                <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--color-ink-navy)', margin: 0, letterSpacing: '-0.02em' }}>
                  {app.job_title ?? 'Untitled Position'}
                </h2>
                {app.company_name && (
                  <div style={{ fontSize: '0.9rem', color: 'var(--color-secondary-text)', fontWeight: 600, marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <BuildingIcon width={14} height={14} style={{ color: 'var(--color-text-subtle)' }} />
                    <span>{app.company_name}</span>
                  </div>
                )}
              </div>

              {/* Status Badge */}
              <span className={`status-pill status-pill--${app.status}`}>
                &bull; {STATUS_LABEL[app.status] ?? app.status}
              </span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem 1.5rem', fontSize: '0.8125rem', color: 'var(--color-secondary-text)', alignItems: 'center', paddingTop: '0.75rem', borderTop: '1px solid var(--color-soft-stone)' }}>
              {/* Applied Date */}
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <ClockIcon width={14} height={14} />
                <span>Applied on {formatDate(app.applied_at)}</span>
              </span>

              {/* Match Score (if recorded) */}
              {app.match_score != null && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: 'var(--color-teal-dark)', fontWeight: 700 }}>
                  <SparklesIcon width={14} height={14} />
                  <span>{app.match_score}% Match Score</span>
                </span>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.5rem', flexWrap: 'wrap' }}>
              {app.status !== 'withdrawn' && app.status !== 'selected' && app.status !== 'rejected' && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmWithdrawApp(app);
                    setWithdrawNote('');
                    setWithdrawError('');
                  }}
                  className="btn btn-secondary btn-sm"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    color: 'var(--color-danger)',
                    borderColor: 'rgba(225, 29, 72, 0.3)',
                  }}
                >
                  <XIcon width={13} height={13} />
                  <span>Withdraw Application</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setSelectedTimelineAppId(app.id)}
                className="btn btn-secondary btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
              >
                <ClockIcon width={14} height={14} />
                <span>Track Application</span>
              </button>
              <button
                onClick={() => navigate(`/jobs/${app.job_id}`)}
                className="btn btn-secondary btn-sm"
              >
                <span>View Job Details</span>
                <ArrowRightIcon width={14} height={14} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Application Timeline Modal */}
      {selectedTimelineAppId !== null && (
        <ApplicationTimelineModal
          applicationId={selectedTimelineAppId}
          onClose={() => setSelectedTimelineAppId(null)}
        />
      )}

      {/* Withdraw Application Confirmation Modal */}
      {confirmWithdrawApp !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="withdraw-dialog-title"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem',
            background: 'var(--color-modal-bg)',
            backdropFilter: 'blur(5px)',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !withdrawing) {
              setConfirmWithdrawApp(null);
            }
          }}
        >
          <div
            className="saas-card"
            style={{
              width: '100%',
              maxWidth: '500px',
              padding: '1.75rem',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-xl)',
              background: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '50%',
                    background: 'rgba(225, 29, 72, 0.12)',
                    color: 'var(--color-danger)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <AlertCircleIcon width={20} height={20} />
                </div>
                <div>
                  <h3
                    id="withdraw-dialog-title"
                    style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-ink-navy)', margin: 0 }}
                  >
                    Withdraw Job Application
                  </h3>
                  <span style={{ fontSize: '0.8125rem', color: 'var(--color-secondary-text)' }}>
                    Confirmation of voluntary candidacy withdrawal
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setConfirmWithdrawApp(null)}
                disabled={withdrawing}
                className="btn-ghost"
                style={{ padding: '0.35rem', borderRadius: 'var(--radius-sm)', border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--color-secondary-text)' }}
              >
                <XIcon width={18} height={18} />
              </button>
            </div>

            <div style={{ background: 'var(--color-canvas)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '1rem 1.15rem' }}>
              <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-ink-navy)', marginBottom: '0.25rem' }}>
                {confirmWithdrawApp.job_title ?? 'Position Requisition'}
              </div>
              <div style={{ fontSize: '0.8125rem', color: 'var(--color-secondary-text)' }}>
                {confirmWithdrawApp.company_name ?? 'Hiring Organization'}
              </div>
            </div>

            <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--color-text-main)', lineHeight: 1.55 }}>
              Are you sure you want to withdraw this application? This action cannot be undone.
            </p>

            {withdrawError && (
              <div className="auth-alert-error" role="alert">
                <span>{withdrawError}</span>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <label htmlFor="withdraw-reason" style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--color-ink-navy)' }}>
                Withdrawal Reason (Optional)
              </label>
              <textarea
                id="withdraw-reason"
                rows={2}
                value={withdrawNote}
                onChange={(e) => setWithdrawNote(e.target.value)}
                placeholder="e.g., Accepted another position, relocating, or personal reasons..."
                className="form-input"
                style={{ width: '100%', resize: 'vertical', fontSize: '0.85rem' }}
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--color-secondary-text)' }}>
                This note will be recorded in your application timeline and shared with the hiring team.
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.5rem' }}>
              <button
                type="button"
                onClick={() => setConfirmWithdrawApp(null)}
                disabled={withdrawing}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmWithdraw}
                disabled={withdrawing}
                className="btn btn-danger"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
              >
                {withdrawing ? (
                  <>
                    <span className="loading-spinner" aria-hidden="true" style={{ width: 14, height: 14, borderWidth: 2 }} />
                    <span>Withdrawing…</span>
                  </>
                ) : (
                  <>
                    <XIcon width={15} height={15} />
                    <span>Confirm Withdrawal</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
