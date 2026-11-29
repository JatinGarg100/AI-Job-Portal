import { useEffect, useState } from 'react';
import { getApplicationTimeline } from '../services/application.service.js';
import type { ApplicationTimelineData, ApplicationStatus } from '../types/index.js';
import {
  XIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  ClockIcon,
  BuildingIcon,
  SparklesIcon,
} from './icons/Icons.js';

interface ApplicationTimelineModalProps {
  applicationId: number;
  onClose: () => void;
}

const STAGE_ORDER: ApplicationStatus[] = [
  'applied',
  'under_review',
  'shortlisted',
  'interview',
  'selected',
];

const STAGE_META: Record<ApplicationStatus, { label: string; desc: string }> = {
  applied: {
    label: 'Application Submitted',
    desc: 'Application and active resume received by hiring team.',
  },
  under_review: {
    label: 'Application Under Review',
    desc: 'Recruiters are screening candidate qualifications & ATS scores.',
  },
  shortlisted: {
    label: 'Candidate Shortlisted',
    desc: 'Application met technical requisitions and advanced to shortlist.',
  },
  interview: {
    label: 'Interview Scheduled',
    desc: 'Candidate invited for technical or behavioral interviews.',
  },
  selected: {
    label: 'Selected / Offer Extended',
    desc: 'Candidate selected for the position.',
  },
  rejected: {
    label: 'Application Not Selected',
    desc: 'Application was archived or not selected for this position.',
  },
  withdrawn: {
    label: 'Withdrawn by Candidate',
    desc: 'Application was voluntarily withdrawn by candidate.',
  },
};

function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    return (
      d.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }) +
      ' at ' +
      d.toLocaleTimeString(undefined, {
        hour: '2-digit',
        minute: '2-digit',
      })
    );
  } catch {
    return iso;
  }
}

export default function ApplicationTimelineModal({
  applicationId,
  onClose,
}: ApplicationTimelineModalProps) {
  const [data, setData] = useState<ApplicationTimelineData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg('');

    getApplicationTimeline(applicationId)
      .then((res) => {
        if (cancelled) return;
        if (res.success && res.data) {
          setData(res.data);
        } else {
          setErrorMsg(res.message ?? 'Failed to load application timeline.');
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
          'Failed to load application timeline.';
        setErrorMsg(msg);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [applicationId]);

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const currentStatus = data?.current_status;
  const isRejected = currentStatus === 'rejected';
  const isWithdrawn = currentStatus === 'withdrawn';
  const isTerminal = isRejected || isWithdrawn;

  // Map of completed statuses from actual history
  const historyMap = new Map<ApplicationStatus, ApplicationTimelineData['timeline'][0]>();
  if (data?.timeline) {
    data.timeline.forEach((item) => {
      historyMap.set(item.new_status, item);
    });
  }

  // Find index in standard stages (only for active non-terminal applications)
  const currentStageIndex = currentStatus && !isTerminal
    ? STAGE_ORDER.indexOf(currentStatus)
    : -1;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.25rem',
        background: 'rgba(17, 24, 39, 0.65)',
        backdropFilter: 'blur(6px)',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="career-card"
        style={{
          width: '100%',
          maxWidth: '680px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: '0 20px 40px rgba(0, 0, 0, 0.25)',
          overflow: 'hidden',
          animation: 'fadeIn 0.2s ease-out',
        }}
      >
        {/* ── Modal Header ──────────────────────────────────────── */}
        <div
          style={{
            padding: '1.5rem 1.75rem',
            borderBottom: '1px solid var(--color-border)',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '1rem',
            background: 'var(--color-surface)',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
              <span
                style={{
                  fontSize: '0.725rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  background: 'rgba(32, 184, 165, 0.12)',
                  color: 'var(--color-teal)',
                  padding: '0.2rem 0.65rem',
                  borderRadius: 'var(--radius-full)',
                  border: '1px solid rgba(32, 184, 165, 0.3)',
                }}
              >
                Application Status Timeline
              </span>
              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                ID #{applicationId}
              </span>
            </div>
            <h2
              style={{
                fontSize: '1.35rem',
                fontWeight: 900,
                color: 'var(--color-primary-navy)',
                margin: '0 0 0.35rem',
                fontFamily: 'var(--font-heading)',
                letterSpacing: '-0.02em',
              }}
            >
              {data ? data.job_title : 'Loading Requisition Details…'}
            </h2>
            {data && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.85rem',
                  fontSize: '0.8125rem',
                  color: 'var(--color-text-muted)',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}>
                  <BuildingIcon width={13} height={13} />
                  {data.company_name}
                </span>
                <span>•</span>
                <span>Applied {formatDateTime(data.applied_at)}</span>
              </div>
            )}
          </div>

          <button
            onClick={onClose}
            aria-label="Close timeline"
            style={{
              background: 'var(--color-canvas)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              width: '36px',
              height: '36px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: 'var(--color-text-muted)',
              transition: 'all 0.15s ease',
            }}
          >
            <XIcon width={18} height={18} />
          </button>
        </div>

        {/* ── Modal Content Body ─────────────────────────────────── */}
        <div style={{ padding: '1.75rem', overflowY: 'auto', flex: 1 }}>
          {loading && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '4rem 1rem',
                gap: '1rem',
              }}
            >
              <span className="loading-spinner" style={{ width: 28, height: 28, borderWidth: 3 }} />
              <span style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>
                Loading application status journey…
              </span>
            </div>
          )}

          {errorMsg && (
            <div
              style={{
                padding: '1rem 1.25rem',
                background: '#FEF2F2',
                border: '1px solid #FCA5A5',
                borderRadius: 'var(--radius-md)',
                color: '#991B1B',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
              }}
            >
              <AlertCircleIcon width={18} height={18} />
              <span>{errorMsg}</span>
            </div>
          )}

          {data && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
              {/* Current Status Callout */}
              <div
                style={{
                  padding: '1rem 1.25rem',
                  borderRadius: 'var(--radius-md)',
                  background: isRejected
                    ? 'rgba(255, 112, 88, 0.08)'
                    : isWithdrawn
                    ? 'rgba(100, 116, 139, 0.12)'
                    : 'rgba(32, 184, 165, 0.08)',
                  border: `1px solid ${
                    isRejected
                      ? 'rgba(255, 112, 88, 0.25)'
                      : isWithdrawn
                      ? 'rgba(100, 116, 139, 0.3)'
                      : 'rgba(32, 184, 165, 0.25)'
                  }`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      background: isRejected
                        ? 'var(--color-coral)'
                        : isWithdrawn
                        ? '#64748B'
                        : 'var(--color-teal)',
                      color: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {isRejected ? (
                      <AlertCircleIcon width={18} height={18} />
                    ) : isWithdrawn ? (
                      <XIcon width={18} height={18} />
                    ) : (
                      <SparklesIcon width={18} height={18} />
                    )}
                  </div>
                  <div>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        color: isRejected
                          ? 'var(--color-coral)'
                          : isWithdrawn
                          ? 'var(--color-text-muted)'
                          : 'var(--color-teal)',
                      }}
                    >
                      Current Status
                    </span>
                    <h3
                      style={{
                        margin: 0,
                        fontSize: '1.05rem',
                        fontWeight: 800,
                        color: 'var(--color-primary-navy)',
                      }}
                    >
                      {STAGE_META[data.current_status]?.label ?? data.current_status}
                    </h3>
                  </div>
                </div>

                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    padding: '0.25rem 0.75rem',
                    borderRadius: 'var(--radius-full)',
                    background: 'var(--color-surface)',
                    border: '1px solid var(--color-border)',
                    color: 'var(--color-primary-navy)',
                  }}
                >
                  {data.timeline.length} Status Event{data.timeline.length !== 1 ? 's' : ''} Recorded
                </span>
              </div>

              {/* ── Vertical Timeline Track ──────────────────────────── */}
              <div style={{ position: 'relative', paddingLeft: '2.5rem', display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
                {/* Continuous Vertical Line */}
                <div
                  style={{
                    position: 'absolute',
                    left: '17px',
                    top: '12px',
                    bottom: '12px',
                    width: '2px',
                    background: 'var(--color-stone)',
                  }}
                />

                {/* Actual Recorded History Events */}
                {data.timeline.map((event, idx) => {
                  const isLatest = idx === data.timeline.length - 1;
                  const isRejectEvent = event.new_status === 'rejected';
                  const isWithdrawEvent = event.new_status === 'withdrawn';

                  return (
                    <div key={event.id} style={{ position: 'relative' }}>
                      {/* Node Bullet */}
                      <div
                        style={{
                          position: 'absolute',
                          left: '-2.5rem',
                          top: '2px',
                          width: '36px',
                          height: '36px',
                          borderRadius: '50%',
                          background: isRejectEvent
                            ? 'var(--color-coral)'
                            : isWithdrawEvent
                            ? '#64748B'
                            : isLatest
                            ? 'var(--color-teal)'
                            : 'var(--color-primary-navy)',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                          border: '3px solid var(--color-surface)',
                          zIndex: 2,
                        }}
                      >
                        {isRejectEvent || isWithdrawEvent ? (
                          <XIcon width={16} height={16} />
                        ) : (
                          <CheckCircleIcon width={18} height={18} />
                        )}
                      </div>

                      {/* Content Card */}
                      <div
                        style={{
                          padding: '1.15rem 1.35rem',
                          background: isLatest ? 'var(--color-canvas)' : 'var(--color-surface)',
                          border: isLatest
                            ? '1px solid var(--color-teal)'
                            : '1px solid var(--color-border)',
                          borderRadius: 'var(--radius-md)',
                          boxShadow: 'var(--shadow-xs)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.35rem' }}>
                          <span
                            style={{
                              fontSize: '0.95rem',
                              fontWeight: 800,
                              color: 'var(--color-primary-navy)',
                              fontFamily: 'var(--font-heading)',
                            }}
                          >
                            {STAGE_META[event.new_status]?.label ?? event.new_status}
                          </span>

                          <span
                            style={{
                              fontSize: '0.75rem',
                              color: 'var(--color-text-muted)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                            }}
                          >
                            <ClockIcon width={12} height={12} />
                            {formatDateTime(event.changed_at)}
                          </span>
                        </div>

                        <p
                          style={{
                            fontSize: '0.85rem',
                            color: 'var(--color-text-main)',
                            margin: '0 0 0.5rem',
                            lineHeight: 1.5,
                          }}
                        >
                          {STAGE_META[event.new_status]?.desc}
                        </p>

                        {/* Optional Recruiter / Candidate Note */}
                        {event.note && (
                          <div
                            style={{
                              marginTop: '0.5rem',
                              padding: '0.65rem 0.85rem',
                              background: 'var(--color-surface)',
                              border: '1px dashed var(--color-border)',
                              borderRadius: 'var(--radius-sm)',
                              fontSize: '0.8125rem',
                              color: 'var(--color-text-main)',
                              fontStyle: 'italic',
                            }}
                          >
                            &ldquo;{event.note}&rdquo;
                          </div>
                        )}

                        <div
                          style={{
                            marginTop: '0.5rem',
                            fontSize: '0.75rem',
                            color: 'var(--color-text-muted)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                          }}
                        >
                          <span>Updated by:</span>
                          <strong style={{ color: 'var(--color-primary-navy)' }}>
                            {event.changed_by_name || 'Hiring Coordinator'}
                          </strong>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Future Stages (Only shown if NOT terminal: rejected or withdrawn) */}
                {!isTerminal &&
                  currentStageIndex >= 0 &&
                  STAGE_ORDER.slice(currentStageIndex + 1).map((stage) => (
                    <div key={stage} style={{ position: 'relative', opacity: 0.55 }}>
                      {/* Node Bullet (Dashed / Inactive) */}
                      <div
                        style={{
                          position: 'absolute',
                          left: '-2.5rem',
                          top: '4px',
                          width: '36px',
                          height: '36px',
                          borderRadius: '50%',
                          background: 'var(--color-canvas)',
                          color: 'var(--color-text-muted)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          border: '2px dashed var(--color-stone)',
                          zIndex: 2,
                        }}
                      >
                        <ClockIcon width={16} height={16} />
                      </div>

                      {/* Content Card */}
                      <div
                        style={{
                          padding: '1rem 1.25rem',
                          background: 'transparent',
                          border: '1px dashed var(--color-border)',
                          borderRadius: 'var(--radius-md)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                          <span
                            style={{
                              fontSize: '0.9rem',
                              fontWeight: 700,
                              color: 'var(--color-text-muted)',
                            }}
                          >
                            {STAGE_META[stage]?.label}
                          </span>
                          <span
                            style={{
                              fontSize: '0.725rem',
                              fontWeight: 700,
                              color: 'var(--color-text-muted)',
                              textTransform: 'uppercase',
                              letterSpacing: '0.04em',
                            }}
                          >
                            Pending
                          </span>
                        </div>
                        <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', margin: 0 }}>
                          {STAGE_META[stage]?.desc}
                        </p>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* ── Modal Footer ──────────────────────────────────────── */}
        <div
          style={{
            padding: '1rem 1.75rem',
            borderTop: '1px solid var(--color-border)',
            display: 'flex',
            justifyContent: 'flex-end',
            background: 'var(--color-canvas)',
          }}
        >
          <button onClick={onClose} className="btn btn-secondary btn-sm">
            Close Timeline
          </button>
        </div>
      </div>
    </div>
  );
}
