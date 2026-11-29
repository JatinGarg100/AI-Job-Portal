import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { searchJobs } from '../../services/job.service.js';
import { getMyApplications } from '../../services/application.service.js';
import { formatApiError } from '../../services/api.js';
import type { Job } from '../../types/index.js';
import {
  SearchIcon,
  MapPinIcon,
  BriefcaseIcon,
  GraduationCapIcon,
  CheckIcon,
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  BuildingIcon,
  DollarSignIcon,
} from '../../components/icons/Icons.js';

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

type JobType = '' | 'full-time' | 'part-time' | 'internship' | 'remote';

function formatEducation(val: Job['education_required'] | undefined): string {
  if (!val) return '—';
  const map: Record<string, string> = {
    any:         'Any Degree',
    high_school: 'High School',
    bachelors:   "Bachelor's",
    masters:     "Master's",
    phd:         'PhD',
    other:       'Other Credential',
  };
  return map[val] ?? val;
}

const DEFAULT_LIMIT = 10;

export default function JobBoardPage() {
  const navigate = useNavigate();

  // ── Filter state ──────────────────────────────────────────────────────────
  const [keyword,    setKeyword]  = useState('');
  const [jobType,    setJobType]  = useState<JobType>('');
  const [location,   setLocation] = useState('');
  const [page,       setPage]     = useState(1);

  // ── Result state ──────────────────────────────────────────────────────────
  const [jobs,       setJobs]     = useState<Job[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading,    setLoading]  = useState(true);
  const [errorMsg,   setErrorMsg] = useState('');

  // ── Debounced inputs ──────────────────────────────────────────────────────
  const [committedKeyword,  setCommittedKeyword]  = useState('');
  const [committedLocation, setCommittedLocation] = useState('');

  // ── Applied job IDs ───────────────────────────────────────────────────────
  const [appliedJobIds, setAppliedJobIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    const id = setTimeout(() => {
      setCommittedKeyword(keyword);
      setPage(1);
    }, 400);
    return () => clearTimeout(id);
  }, [keyword]);

  useEffect(() => {
    const id = setTimeout(() => {
      setCommittedLocation(location);
      setPage(1);
    }, 400);
    return () => clearTimeout(id);
  }, [location]);

  useEffect(() => {
    setPage(1);
  }, [jobType]);

  useEffect(() => {
    getMyApplications()
      .then((res) => {
        if (res.success && res.data) {
          setAppliedJobIds(new Set(res.data.map((a) => a.job_id)));
        }
      })
      .catch(() => {});
  }, []);

  const fetchJobs = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg('');

    searchJobs({
      keyword:  committedKeyword  || undefined,
      job_type: jobType           || undefined,
      location: committedLocation || undefined,
      page,
      limit: DEFAULT_LIMIT,
    })
      .then((res) => {
        if (cancelled) return;
        if (res.success && res.data) {
          setJobs(res.data.jobs);
          setPagination(res.data.pagination);
        } else {
          setErrorMsg(res.message ?? 'Failed to load jobs.');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(formatApiError(err, 'Failed to load jobs. Check network or backend connection.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [committedKeyword, committedLocation, jobType, page]);

  useEffect(() => {
    const cancel = fetchJobs();
    return cancel;
  }, [fetchJobs]);

  const hasActiveFilters = !!(committedKeyword || committedLocation || jobType);

  function clearFilters() {
    setKeyword('');
    setLocation('');
    setJobType('');
    setPage(1);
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
            Requisition Discovery
          </span>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-ink-navy)', letterSpacing: '-0.035em' }}>
            Job Board &amp; Opportunities
          </h1>
          <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.925rem', marginTop: '0.25rem' }}>
            Discover and apply to open engineering, product, and leadership positions with verified employers.
          </p>
        </div>
      </div>

      {/* ── Filter Console Card ─────────────────────────────────────── */}
      <div className="saas-card" style={{ padding: '1.5rem 1.75rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '1rem', alignItems: 'center' }}>
          {/* Keyword Search */}
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-subtle)', display: 'flex', pointerEvents: 'none' }}>
              <SearchIcon width={16} height={16} />
            </span>
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Search by title, skill, or keyword…"
              className="form-input"
              style={{ paddingLeft: '2.5rem', width: '100%' }}
            />
          </div>

          {/* Job Type Select */}
          <select
            value={jobType}
            onChange={(e) => setJobType(e.target.value as JobType)}
            className="form-select"
            style={{ width: '100%' }}
          >
            <option value="">All Employment Types</option>
            <option value="full-time">Full-time</option>
            <option value="part-time">Part-time</option>
            <option value="internship">Internship</option>
            <option value="remote">Remote Only</option>
          </select>

          {/* Location Input */}
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-subtle)', display: 'flex', pointerEvents: 'none' }}>
              <MapPinIcon width={16} height={16} />
            </span>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location or City…"
              className="form-input"
              style={{ paddingLeft: '2.5rem', width: '100%' }}
            />
          </div>
        </div>

        {hasActiveFilters && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid var(--color-soft-stone)', fontSize: '0.8125rem' }}>
            <span style={{ color: 'var(--color-secondary-text)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--color-coral)' }} />
              Active filters applied
            </span>
            <button onClick={clearFilters} className="btn btn-secondary btn-sm" style={{ padding: '0.2rem 0.65rem' }}>
              Reset Filters
            </button>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="auth-alert-error" role="alert" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
          <span>{errorMsg}</span>
          <button onClick={() => fetchJobs()} className="btn btn-secondary btn-sm" style={{ padding: '0.25rem 0.75rem', fontSize: '0.8rem', flexShrink: 0 }}>
            Retry
          </button>
        </div>
      )}

      {/* ── Results Bar ────────────────────────────────────────────── */}
      {!loading && pagination && jobs.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem', color: 'var(--color-secondary-text)' }}>
          <span>
            Showing <strong style={{ color: 'var(--color-ink-navy)' }}>{(pagination.page - 1) * pagination.limit + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)}</strong> of <strong style={{ color: 'var(--color-ink-navy)' }}>{pagination.total}</strong> open roles
          </span>
          <span style={{ fontSize: '0.8rem' }}>Page {pagination.page} of {pagination.totalPages}</span>
        </div>
      )}

      {/* ── Loading Skeleton ───────────────────────────────────────── */}
      {loading && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '5rem 1rem', gap: '1rem' }}>
          <span className="loading-spinner" aria-hidden="true" />
          <span style={{ color: 'var(--color-secondary-text)', fontSize: '0.9rem', fontWeight: 500 }}>
            Loading job requisitions…
          </span>
        </div>
      )}

      {/* ── Empty State ────────────────────────────────────────────── */}
      {!loading && !errorMsg && jobs.length === 0 && (
        <div className="saas-card" style={{ padding: '3.5rem 2rem', textAlign: 'center' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: 'var(--radius-md)', background: 'var(--color-warm-ivory)', color: 'var(--color-coral)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem', border: '1px solid var(--color-soft-stone)' }}>
            <SearchIcon width={26} height={26} />
          </div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-ink-navy)', marginBottom: '0.35rem' }}>
            {hasActiveFilters ? 'No jobs match your search filters' : 'No open jobs available currently'}
          </h2>
          <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.925rem', maxWidth: '420px', margin: '0 auto 1.5rem' }}>
            {hasActiveFilters
              ? 'Try relaxing keyword, job type, or location filters to see more opportunities.'
              : 'New openings are published regularly by our partner recruiters.'}
          </p>
          {hasActiveFilters && (
            <button onClick={clearFilters} className="btn btn-secondary">
              Clear All Filters
            </button>
          )}
        </div>
      )}

      {/* ── Job Cards List ─────────────────────────────────────────── */}
      {!loading && jobs.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {jobs.map((job) => {
            const companyInitial = job.company_name ? job.company_name.charAt(0).toUpperCase() : 'C';
            const isApplied = appliedJobIds.has(job.id);

            return (
              <div
                key={job.id}
                className="saas-interactive-card"
                style={{
                  padding: '1.5rem 1.75rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1rem',
                }}
              >
                {/* Header row */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                    <div
                      style={{
                        width: '46px',
                        height: '46px',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--color-deep-navy)',
                        color: 'var(--color-coral)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 800,
                        fontSize: '1.15rem',
                        flexShrink: 0,
                      }}
                    >
                      {companyInitial}
                    </div>

                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                        <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--color-ink-navy)', margin: 0, letterSpacing: '-0.02em' }}>
                          {job.title}
                        </h2>
                        {isApplied && (
                          <span className="status-pill status-pill--applied">
                            <CheckIcon width={12} height={12} />
                            <span>Applied</span>
                          </span>
                        )}
                      </div>

                      {job.company_name && (
                        <div style={{ fontSize: '0.9125rem', color: 'var(--color-secondary-text)', fontWeight: 600, marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <BuildingIcon width={14} height={14} style={{ color: 'var(--color-text-subtle)' }} />
                          <span>{job.company_name}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {job.salary_range && (
                    <div style={{ background: 'var(--color-coral-light)', color: 'var(--color-coral-dark)', padding: '0.35rem 0.75rem', borderRadius: 'var(--radius-sm)', fontSize: '0.85rem', fontWeight: 800, border: '1px solid var(--color-coral-border)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                      <DollarSignIcon width={13} height={13} />
                      <span>{job.salary_range}</span>
                    </div>
                  )}
                </div>

                {/* Metadata pill list */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.8125rem', color: 'var(--color-secondary-text)' }}>
                  {job.job_type && (
                    <span className={`job-type-badge job-type-badge--${job.job_type}`}>
                      {job.job_type}
                    </span>
                  )}
                  {job.location && (
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <MapPinIcon width={14} height={14} />
                      <span>{job.location}</span>
                    </span>
                  )}
                  {job.experience_required != null && (
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <BriefcaseIcon width={14} height={14} />
                      <span>{job.experience_required} yr{job.experience_required !== 1 ? 's' : ''} exp</span>
                    </span>
                  )}
                  {job.education_required && (
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <GraduationCapIcon width={14} height={14} />
                      <span>{formatEducation(job.education_required)}</span>
                    </span>
                  )}
                </div>

                {/* Description Snippet */}
                {job.description && (
                  <p style={{ fontSize: '0.875rem', color: 'var(--color-secondary-text)', lineHeight: 1.6, margin: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {job.description}
                  </p>
                )}

                {/* Footer with skills & action */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.25rem', paddingTop: '0.85rem', borderTop: '1px solid var(--color-soft-stone)' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', maxWidth: '65%' }}>
                    {job.required_skills && job.required_skills.length > 0 ? (
                      job.required_skills.slice(0, 4).map((skill, idx) => {
                        const skillName = typeof skill === 'string' ? skill : skill?.name || '';
                        if (!skillName) return null;
                        return (
                          <span
                            key={idx}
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
                      })
                    ) : (
                      <span style={{ fontSize: '0.78125rem', color: 'var(--color-text-subtle)' }}>No skill tags</span>
                    )}
                    {job.required_skills && job.required_skills.length > 4 && (
                      <span style={{ fontSize: '0.75rem', color: 'var(--color-secondary-text)', alignSelf: 'center' }}>
                        +{job.required_skills.length - 4} more
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() => navigate(`/jobs/${job.id}`)}
                    className="btn btn-primary btn-sm"
                  >
                    <span>View Role &amp; Apply</span>
                    <ArrowRightIcon width={14} height={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Pagination Controls ─────────────────────────────────────── */}
      {!loading && pagination && pagination.totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', marginTop: '1.5rem' }}>
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="btn btn-secondary btn-sm"
          >
            <ChevronLeftIcon width={14} height={14} />
            <span>Previous</span>
          </button>

          <span style={{ fontSize: '0.85rem', color: 'var(--color-secondary-text)', padding: '0 0.5rem' }}>
            Page {page} of {pagination.totalPages}
          </span>

          <button
            onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            disabled={page >= pagination.totalPages}
            className="btn btn-secondary btn-sm"
          >
            <span>Next</span>
            <ChevronRightIcon width={14} height={14} />
          </button>
        </div>
      )}
    </div>
  );
}
