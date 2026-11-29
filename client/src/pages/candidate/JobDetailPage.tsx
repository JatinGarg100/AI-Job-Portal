import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getJobById } from '../../services/job.service.js';
import {
  getSavedJobs,
  saveJob,
  unsaveJob,
  applyToJob,
} from '../../services/application.service.js';
import { getMatchScore } from '../../services/ai.service.js';
import type { Job } from '../../types/index.js';
import type { MatchResult } from '../../services/ai.service.js';
import {
  MapPinIcon,
  BriefcaseIcon,
  GraduationCapIcon,
  CheckIcon,
  BookmarkIcon,
  BookmarkFilledIcon,
  SparklesIcon,
  ArrowLeftIcon,
  AlertCircleIcon,
  DollarSignIcon,
  BuildingIcon,
} from '../../components/icons/Icons.js';

function formatEducation(val: Job['education_required'] | undefined): string {
  if (!val) return '—';
  const map: Record<string, string> = {
    any: 'Any Degree',
    high_school: 'High School',
    bachelors: "Bachelor's Degree",
    masters: "Master's Degree",
    phd: 'PhD / Doctorate',
    other: 'Other Credential',
  };
  return map[val] ?? val;
}

function scoreColor(score: number): string {
  if (score >= 75) return 'var(--color-teal)';
  if (score >= 50) return 'var(--color-warning)';
  return 'var(--color-danger)';
}

function extractMessage(err: unknown, fallback: string): string {
  if (
    typeof err === 'object' &&
    err !== null &&
    'response' in err &&
    typeof (err as { response?: { data?: { message?: string } } }).response?.data?.message === 'string'
  ) {
    return (err as { response: { data: { message: string } } }).response.data.message;
  }
  return fallback;
}

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const jobId = id ? Number(id) : null;

  // ── Job ──────────────────────────────────────────────────────────────────
  const [job, setJob]                 = useState<Job | null>(null);
  const [loadingJob, setLoadingJob]   = useState(true);
  const [jobError, setJobError]       = useState('');

  // ── Save state ───────────────────────────────────────────────────────────
  const [isSaved, setIsSaved]         = useState(false);
  const [savingState, setSavingState] = useState<'idle' | 'loading'>('idle');
  const [saveError, setSaveError]     = useState('');

  // ── Match ─────────────────────────────────────────────────────────────────
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchError, setMatchError]   = useState('');

  // ── Apply ─────────────────────────────────────────────────────────────────
  const [applyOpen, setApplyOpen]     = useState(false);
  const [coverNote, setCoverNote]     = useState('');
  const [applyLoading, setApplyLoading] = useState(false);
  const [applyError, setApplyError]   = useState('');
  const [applySuccess, setApplySuccess] = useState(false);
  const [alreadyApplied, setAlreadyApplied] = useState(false);

  useEffect(() => {
    if (jobId === null || isNaN(jobId)) {
      setJobError('Invalid job ID.');
      setLoadingJob(false);
      return;
    }

    let cancelled = false;
    setLoadingJob(true);
    setJobError('');

    getJobById(jobId)
      .then((res) => {
        if (cancelled) return;
        if (res.success && res.data) {
          setJob(res.data);
        } else {
          setJobError(res.message ?? 'Job not found.');
        }
      })
      .catch(() => {
        if (!cancelled) setJobError('Failed to load job.');
      })
      .finally(() => {
        if (!cancelled) setLoadingJob(false);
      });

    return () => {
      cancelled = true;
    };
  }, [jobId]);

  useEffect(() => {
    if (!jobId) return;
    let cancelled = false;

    getSavedJobs()
      .then((res) => {
        if (cancelled) return;
        if (res.success && res.data) {
          setIsSaved(res.data.some((s) => s.job_id === jobId));
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [jobId]);

  async function handleToggleSave() {
    if (!jobId || savingState === 'loading') return;
    setSavingState('loading');
    setSaveError('');
    try {
      if (isSaved) {
        await unsaveJob(jobId);
        setIsSaved(false);
      } else {
        await saveJob(jobId);
        setIsSaved(true);
      }
    } catch (err) {
      setSaveError(extractMessage(err, isSaved ? 'Failed to unsave job.' : 'Failed to save job.'));
    } finally {
      setSavingState('idle');
    }
  }

  async function handleCalculateMatch() {
    if (!jobId || matchLoading) return;
    setMatchLoading(true);
    setMatchError('');
    try {
      const res = await getMatchScore(jobId);
      if (res.success && res.data) {
        setMatchResult(res.data);
      } else {
        setMatchError(res.message ?? 'Failed to calculate match score.');
      }
    } catch (err) {
      setMatchError(extractMessage(err, 'Failed to calculate match score.'));
    } finally {
      setMatchLoading(false);
    }
  }

  async function handleApply() {
    if (!jobId || applyLoading) return;
    setApplyLoading(true);
    setApplyError('');
    try {
      const res = await applyToJob(jobId, coverNote);
      if (res.success) {
        setApplySuccess(true);
        setApplyOpen(false);
        setCoverNote('');
      } else {
        setApplyError(res.message ?? 'Failed to submit application.');
      }
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number; data?: { message?: string } } })?.response?.status;
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;

      if (status === 409) {
        setAlreadyApplied(true);
        setApplyOpen(false);
        setApplyError('You have already applied to this job.');
      } else if (status === 400 && msg?.toLowerCase().includes('resume')) {
        setApplyError(msg ?? 'An active resume is required before applying.');
      } else {
        setApplyError(msg ?? 'Failed to submit application.');
      }
    } finally {
      setApplyLoading(false);
    }
  }

  if (loadingJob) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '5rem 1rem', gap: '1rem' }}>
        <span className="loading-spinner" aria-hidden="true" />
        <span style={{ color: 'var(--color-secondary-text)', fontSize: '0.9rem', fontWeight: 500 }}>Loading job details…</span>
      </div>
    );
  }

  if (jobError || !job) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div className="auth-alert-error" role="alert">
          <AlertCircleIcon width={18} height={18} />
          <span>{jobError || 'Job not found.'}</span>
        </div>
        <div>
          <button onClick={() => navigate('/jobs')} className="btn btn-secondary">
            <ArrowLeftIcon width={14} height={14} />
            <span>Back to Job Board</span>
          </button>
        </div>
      </div>
    );
  }

  const isClosed = job.status === 'closed';
  const canApply = !isClosed && !applySuccess && !alreadyApplied;
  const companyInitial = job.company_name ? job.company_name.charAt(0).toUpperCase() : 'C';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
      {/* ── Breadcrumb / Back button ──────────────────────────────────── */}
      <div>
        <button
          onClick={() => navigate('/jobs')}
          className="btn btn-secondary btn-sm"
        >
          <ArrowLeftIcon width={14} height={14} />
          <span>Back to Job Board</span>
        </button>
      </div>

      {/* ── Two Column Responsive Layout ───────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '2rem', alignItems: 'start' }}>
        {/* ════════════ LEFT COLUMN: MAIN CONTENT ════════════ */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', minWidth: 0 }}>
          {/* Header Card */}
          <div className="saas-card" style={{ padding: '2rem' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1.25rem', marginBottom: '1.25rem' }}>
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--color-deep-navy)',
                  color: 'var(--color-coral)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 800,
                  fontSize: '1.4rem',
                  flexShrink: 0,
                  boxShadow: '0 4px 12px rgba(23, 37, 84, 0.25)',
                }}
              >
                {companyInitial}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--color-ink-navy)', margin: 0, letterSpacing: '-0.03em' }}>
                    {job.title}
                  </h1>
                  {isClosed && (
                    <span className="status-pill status-pill--rejected">
                      Position Closed
                    </span>
                  )}
                </div>
                {job.company_name && (
                  <div style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--color-secondary-text)', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <BuildingIcon width={16} height={16} style={{ color: 'var(--color-text-subtle)' }} />
                    <span>{job.company_name}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Meta Row */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem 1.25rem', fontSize: '0.85rem', color: 'var(--color-secondary-text)', paddingTop: '1.25rem', borderTop: '1px solid var(--color-soft-stone)' }}>
              {job.location && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <MapPinIcon width={15} height={15} />
                  <span>{job.location}</span>
                </span>
              )}

              {job.job_type && (
                <span className={`job-type-badge job-type-badge--${job.job_type}`}>
                  {job.job_type}
                </span>
              )}

              {job.salary_range && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: 'var(--color-coral-dark)', fontWeight: 700 }}>
                  <DollarSignIcon width={15} height={15} />
                  <span>{job.salary_range}</span>
                </span>
              )}

              {job.experience_required != null && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <BriefcaseIcon width={15} height={15} />
                  <span>{job.experience_required}+ yrs experience</span>
                </span>
              )}

              {job.education_required && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <GraduationCapIcon width={15} height={15} />
                  <span>{formatEducation(job.education_required)}</span>
                </span>
              )}
            </div>
          </div>

          {/* Required Skills Card */}
          {job.required_skills && job.required_skills.length > 0 && (
            <div className="saas-card" style={{ padding: '1.75rem' }}>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--color-ink-navy)', marginBottom: '0.85rem' }}>
                Required Technical Skills &amp; Competencies
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                {job.required_skills.map((skill, i) => {
                  const skillName = typeof skill === 'string' ? skill : (skill as { name: string }).name;
                  if (!skillName) return null;
                  return (
                    <span
                      key={i}
                      style={{
                        fontSize: '0.8125rem',
                        fontWeight: 600,
                        color: 'var(--color-ink-navy)',
                        background: 'var(--color-warm-ivory)',
                        border: '1px solid var(--color-soft-stone)',
                        borderRadius: 'var(--radius-sm)',
                        padding: '0.3rem 0.75rem',
                      }}
                    >
                      {skillName}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Job Description Card */}
          {job.description && (
            <div className="saas-card" style={{ padding: '2rem' }}>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--color-ink-navy)', marginBottom: '1rem' }}>
                Role Description &amp; Responsibilities
              </h2>
              <div style={{ fontSize: '0.925rem', lineHeight: 1.7, color: 'var(--color-secondary-text)', whiteSpace: 'pre-wrap' }}>
                {job.description}
              </div>
            </div>
          )}
        </div>

        {/* ════════════ RIGHT COLUMN: ACTIONS & AI MATCH ════════════ */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', position: 'sticky', top: '80px' }}>
          {/* Action Box */}
          <div className="saas-card" style={{ padding: '1.75rem' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--color-ink-navy)', marginBottom: '0.35rem' }}>
              {isClosed ? 'Position Status' : 'Candidate Actions'}
            </h3>
            <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.8125rem', marginBottom: '1.25rem' }}>
              {isClosed ? 'This listing is no longer accepting new submissions.' : 'Direct submission to employer hiring pipeline.'}
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {canApply && (
                <button
                  onClick={() => setApplyOpen((o) => !o)}
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center', padding: '0.65rem' }}
                >
                  <span>{applyOpen ? 'Cancel Application' : 'Apply for this Position'}</span>
                </button>
              )}

              {(applySuccess || alreadyApplied) && (
                <div style={{ background: 'var(--color-teal-light)', border: '1px solid var(--color-teal-border)', color: 'var(--color-teal-dark)', padding: '0.75rem', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.45rem', justifyContent: 'center' }}>
                  <CheckIcon width={16} height={16} />
                  <span>Application Submitted</span>
                </div>
              )}

              {isClosed && (
                <div style={{ background: 'var(--color-warm-ivory)', border: '1px solid var(--color-soft-stone)', padding: '0.75rem', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', color: 'var(--color-secondary-text)', textAlign: 'center' }}>
                  Applications are currently closed
                </div>
              )}

              {/* Bookmark Toggle */}
              <button
                onClick={handleToggleSave}
                disabled={savingState === 'loading'}
                className="btn btn-secondary"
                style={{ width: '100%', justifyContent: 'center' }}
              >
                {isSaved ? <BookmarkFilledIcon width={15} height={15} style={{ color: 'var(--color-coral)' }} /> : <BookmarkIcon width={15} height={15} />}
                <span>{savingState === 'loading' ? 'Updating…' : isSaved ? 'Bookmarked' : 'Save Job'}</span>
              </button>

              {/* AI Match Button */}
              {!matchResult && (
                <button
                  onClick={handleCalculateMatch}
                  disabled={matchLoading}
                  className="btn btn-teal"
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  <SparklesIcon width={15} height={15} />
                  <span>{matchLoading ? 'Analyzing Fit…' : 'Calculate AI Fit Score'}</span>
                </button>
              )}
            </div>

            {saveError && (
              <div className="form-error" style={{ marginTop: '0.75rem' }}>
                {saveError}
              </div>
            )}

            {applyError && (
              <div style={{ marginTop: '0.75rem' }}>
                <div className="form-error" style={{ marginBottom: '0.5rem' }}>
                  {applyError}
                </div>
                {applyError.toLowerCase().includes('resume') && (
                  <button
                    onClick={() => navigate('/candidate/resume')}
                    className="btn btn-secondary btn-sm"
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    Upload Active Resume &rarr;
                  </button>
                )}
              </div>
            )}

            {applySuccess && (
              <p style={{ color: 'var(--color-teal-dark)', marginTop: '0.75rem', marginBottom: 0, fontSize: '0.85rem', fontWeight: 600 }}>
                Your application has been received by the employer!
              </p>
            )}
          </div>

          {/* Apply Form Dropdown */}
          {applyOpen && canApply && (
            <div className="saas-card" style={{ padding: '1.5rem' }}>
              <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--color-ink-navy)', marginBottom: '0.35rem' }}>
                Application Cover Note
              </h4>
              <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.78125rem', marginBottom: '0.85rem' }}>
                Highlight relevant projects or why you are a strong fit.
              </p>
              <textarea
                value={coverNote}
                onChange={(e) => setCoverNote(e.target.value)}
                rows={4}
                placeholder="Brief introduction or relevant highlights (optional)…"
                className="form-textarea"
                style={{ width: '100%', marginBottom: '0.85rem' }}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <button
                  onClick={handleApply}
                  disabled={applyLoading}
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  {applyLoading ? 'Submitting…' : 'Submit Application'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setApplyOpen(false);
                    setApplyError('');
                  }}
                  className="btn btn-secondary"
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {matchError && (
            <div className="auth-alert-error" role="alert">
              <AlertCircleIcon width={18} height={18} />
              <span>{matchError}</span>
            </div>
          )}

          {/* AI Match Result Card */}
          {matchResult && (
            <div className="saas-card" style={{ padding: '1.75rem', borderColor: 'var(--color-teal-border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8125rem', fontWeight: 800, color: 'var(--color-teal-dark)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    <SparklesIcon width={15} height={15} />
                    <span>AI Match Assessment</span>
                  </div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-secondary-text)' }}>Powered by Gemini AI</span>
                </div>

                {/* Circular Mini Gauge */}
                <div className="ats-gauge-wrapper" style={{ width: 64, height: 64 }}>
                  <svg width="64" height="64" className="ats-gauge-svg">
                    <circle cx="32" cy="32" r="26" strokeWidth="5" fill="none" className="ats-gauge-bg" />
                    <circle
                      cx="32"
                      cy="32"
                      r="26"
                      strokeWidth="5"
                      fill="none"
                      className="ats-gauge-fill"
                      stroke={scoreColor(matchResult.match_score)}
                      strokeDasharray={2 * Math.PI * 26}
                      strokeDashoffset={2 * Math.PI * 26 * (1 - Math.min(100, Math.max(0, matchResult.match_score)) / 100)}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="ats-gauge-text">
                    <span style={{ fontSize: '1rem', fontWeight: 800, color: scoreColor(matchResult.match_score) }}>
                      {matchResult.match_score}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Progress Bar */}
              <div style={{ background: 'var(--color-soft-stone)', borderRadius: 'var(--radius-full)', height: '6px', overflow: 'hidden', marginBottom: '1.25rem' }}>
                <div
                  style={{
                    width: `${matchResult.match_score}%`,
                    background: scoreColor(matchResult.match_score),
                    height: '100%',
                    borderRadius: 'var(--radius-full)',
                    transition: 'width 0.4s ease',
                  }}
                />
              </div>

              {/* Missing skills */}
              {matchResult.missing_skills.length > 0 && (
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-warning-text)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.35rem' }}>
                    Skill Gaps Identified
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                    {matchResult.missing_skills.map((s, i) => (
                      <span key={i} style={{ background: 'var(--color-warning-bg)', border: '1px solid var(--color-warning-border)', color: 'var(--color-warning-text)', padding: '0.15rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600 }}>
                        {s.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* AI Explanation */}
              {matchResult.explanation && (
                <div style={{ marginBottom: '1rem', background: 'var(--color-teal-light)', border: '1px solid var(--color-teal-border)', borderLeft: '3px solid var(--color-teal)', borderRadius: 'var(--radius-sm)', padding: '0.85rem 1rem' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--color-teal-dark)', textTransform: 'uppercase', marginBottom: '0.25rem' }}>
                    Gemini Rationale
                  </div>
                  <p style={{ margin: 0, fontSize: '0.8125rem', color: 'var(--color-teal-dark)', lineHeight: 1.55 }}>
                    {matchResult.explanation}
                  </p>
                </div>
              )}

              {/* Learning Suggestions */}
              {matchResult.learning_suggestions && matchResult.learning_suggestions.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-secondary-text)', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
                    Recommendations
                  </div>
                  <ul style={{ margin: 0, paddingLeft: '1.15rem', fontSize: '0.8125rem', color: 'var(--color-secondary-text)', lineHeight: 1.6 }}>
                    {matchResult.learning_suggestions.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
