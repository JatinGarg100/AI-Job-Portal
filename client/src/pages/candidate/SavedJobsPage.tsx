import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getSavedJobs, unsaveJob } from '../../services/application.service.js';
import { formatApiError } from '../../services/api.js';
import type { SavedJob } from '../../services/application.service.js';
import {
  BookmarkIcon,
  MapPinIcon,
  TrashIcon,
  ArrowRightIcon,
  BuildingIcon,
  DollarSignIcon,
} from '../../components/icons/Icons.js';

export default function SavedJobsPage() {
  const navigate = useNavigate();

  const [savedJobs, setSavedJobs]   = useState<SavedJob[]>([]);
  const [loading, setLoading]       = useState(true);
  const [errorMsg, setErrorMsg]     = useState('');
  const [unsavingId, setUnsavingId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg('');

    getSavedJobs()
      .then((res) => {
        if (cancelled) return;
        if (res.success && res.data) {
          setSavedJobs(res.data);
        } else {
          setErrorMsg(res.message ?? 'Failed to load saved jobs.');
        }
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(formatApiError(err, 'Failed to load saved jobs.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleUnsave(jobId: number) {
    setUnsavingId(jobId);
    try {
      const res = await unsaveJob(jobId);
      if (res.success) {
        setSavedJobs((prev) => prev.filter((j) => j.job_id !== jobId));
      }
    } catch {
      // silently handle
    } finally {
      setUnsavingId(null);
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '5rem 1rem', gap: '1rem' }}>
        <span className="loading-spinner" aria-hidden="true" />
        <span style={{ color: 'var(--color-secondary-text)', fontSize: '0.9rem', fontWeight: 500 }}>
          Loading bookmarked roles…
        </span>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-ink-navy)' }}>Saved Bookmarks</h1>
        <div className="auth-alert-error" role="alert">
          <span>{errorMsg}</span>
        </div>
      </div>
    );
  }

  if (savedJobs.length === 0) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
        <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-ink-navy)', letterSpacing: '-0.035em' }}>Saved Bookmarks</h1>
        <div className="saas-card" style={{ padding: '3.5rem 2rem', textAlign: 'center' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: 'var(--radius-md)', background: 'var(--color-warm-ivory)', color: 'var(--color-coral)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem', border: '1px solid var(--color-soft-stone)' }}>
            <BookmarkIcon width={28} height={28} />
          </div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-ink-navy)', marginBottom: '0.35rem' }}>
            No Saved Jobs
          </h2>
          <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.925rem', maxWidth: '420px', margin: '0 auto 1.5rem' }}>
            Bookmark roles while browsing the job board to review, compare, and apply to later.
          </p>
          <button onClick={() => navigate('/jobs')} className="btn btn-primary" style={{ display: 'inline-flex' }}>
            <span>Explore Job Board</span>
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
            Candidate Shortlist
          </span>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-ink-navy)', letterSpacing: '-0.035em' }}>
            Saved Bookmarks
          </h1>
          <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.925rem', marginTop: '0.25rem' }}>
            Roles shortlisted for future applications and match analysis.
          </p>
        </div>

        <div style={{ background: 'var(--color-surface-white)', border: '1px solid var(--color-soft-stone)', borderRadius: 'var(--radius-full)', padding: '0.35rem 0.95rem', fontSize: '0.8125rem', fontWeight: 700, color: 'var(--color-ink-navy)', display: 'flex', alignItems: 'center', gap: '0.45rem', boxShadow: 'var(--shadow-xs)' }}>
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--color-coral)' }} />
          <span>{savedJobs.length} Bookmarked Position{savedJobs.length !== 1 ? 's' : ''}</span>
        </div>
      </div>

      {/* ── Saved Cards List ───────────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {savedJobs.map((job) => (
          <div
            key={job.job_id}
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
                  {job.title}
                </h2>
                {job.company_name && (
                  <div style={{ fontSize: '0.9rem', color: 'var(--color-secondary-text)', fontWeight: 600, marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <BuildingIcon width={14} height={14} style={{ color: 'var(--color-text-subtle)' }} />
                    <span>{job.company_name}</span>
                  </div>
                )}
              </div>

              {job.salary_range && (
                <div style={{ background: 'var(--color-coral-light)', color: 'var(--color-coral-dark)', padding: '0.35rem 0.75rem', borderRadius: 'var(--radius-sm)', fontSize: '0.85rem', fontWeight: 700, border: '1px solid var(--color-coral-border)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                  <DollarSignIcon width={13} height={13} />
                  <span>{job.salary_range}</span>
                </div>
              )}
            </div>

            {/* Meta Row */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem 1.25rem', fontSize: '0.8125rem', color: 'var(--color-secondary-text)', alignItems: 'center' }}>
              {job.location && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <MapPinIcon width={14} height={14} />
                  <span>{job.location}</span>
                </span>
              )}

              {job.job_type && (
                <span className={`job-type-badge job-type-badge--${job.job_type}`}>
                  {job.job_type}
                </span>
              )}
            </div>

            {/* Skills */}
            {job.required_skills && job.required_skills.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                {job.required_skills.map((skill) => {
                  const skillName = typeof skill === 'string' ? skill : (skill as { name: string })?.name;
                  if (!skillName) return null;
                  return (
                    <span
                      key={typeof skill === 'object' && 'id' in skill ? skill.id : skillName}
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        color: 'var(--color-ink-navy)',
                        background: 'var(--color-warm-ivory)',
                        border: '1px solid var(--color-soft-stone)',
                        borderRadius: 'var(--radius-sm)',
                        padding: '0.2rem 0.55rem',
                      }}
                    >
                      {skillName}
                    </span>
                  );
                })}
              </div>
            )}

            {/* Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--color-soft-stone)' }}>
              <button
                onClick={() => handleUnsave(job.job_id)}
                disabled={unsavingId === job.job_id}
                className="btn btn-ghost btn-sm"
                style={{ color: 'var(--color-danger)' }}
              >
                <TrashIcon width={14} height={14} />
                <span>{unsavingId === job.job_id ? 'Removing…' : 'Remove Bookmark'}</span>
              </button>
              <button
                onClick={() => navigate(`/jobs/${job.job_id}`)}
                className="btn btn-secondary btn-sm"
              >
                <span>View Role</span>
                <ArrowRightIcon width={14} height={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
