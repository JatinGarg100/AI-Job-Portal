import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { getMyJobs, deleteJob } from '../../services/job.service.js';
import { getJobApplicants } from '../../services/application.service.js';
import { formatApiError } from '../../services/api.js';
import type { Job } from '../../types/index.js';
import {
  BriefcaseIcon,
  SearchIcon,
  PlusIcon,
  UsersIcon,
  EditIcon,
  TrashIcon,
  MapPinIcon,
  DollarSignIcon,
  GraduationCapIcon,
  CheckIcon,
} from '../../components/icons/Icons.js';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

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

type StatusFilter = 'all' | 'open' | 'closed';

export default function RecruiterJobsPage() {
  const navigate = useNavigate();

  const [jobs, setJobs]                       = useState<Job[]>([]);
  const [applicantCounts, setApplicantCounts] = useState<Record<number, number>>({});
  const [loading, setLoading]                 = useState(true);
  const [errorMsg, setErrorMsg]               = useState('');
  const [successMsg, setSuccessMsg]           = useState('');
  const [deletingId, setDeletingId]           = useState<number | null>(null);

  // Search & Filter state
  const [searchKeyword, setSearchKeyword]     = useState('');
  const [statusFilter, setStatusFilter]       = useState<StatusFilter>('all');
  const [jobTypeFilter, setJobTypeFilter]     = useState<string>('all');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg('');

    getMyJobs()
      .then(async (res) => {
        if (cancelled) return;
        if (res.success && res.data) {
          const loadedJobs = res.data;
          setJobs(loadedJobs);

          // Fetch applicant counts in parallel
          if (loadedJobs.length > 0) {
            try {
              const applicantResults = await Promise.allSettled(
                loadedJobs.map((j) => getJobApplicants(j.id))
              );
              if (!cancelled) {
                const countsMap: Record<number, number> = {};
                applicantResults.forEach((result, idx) => {
                  const jobId = loadedJobs[idx].id;
                  if (result.status === 'fulfilled' && result.value.success && result.value.data) {
                    countsMap[jobId] = result.value.data.length;
                  } else {
                    countsMap[jobId] = 0;
                  }
                });
                setApplicantCounts(countsMap);
              }
            } catch {
              // Non-blocking fallback
            }
          }
        } else {
          setErrorMsg(res.message ?? 'Failed to load jobs.');
        }
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(formatApiError(err, 'Failed to load jobs.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleClose(job: Job) {
    const confirmed = window.confirm(
      `Are you sure you want to close the job "${job.title}"? Candidates will no longer be able to submit applications.`
    );
    if (!confirmed) return;

    setDeletingId(job.id);
    setSuccessMsg('');
    setErrorMsg('');

    try {
      const res = await deleteJob(job.id);
      if (res.success) {
        setJobs((prev) =>
          prev.map((j) =>
            j.id === job.id
              ? { ...j, ...(res.data ?? {}), status: 'closed' as const }
              : j
          )
        );
        setSuccessMsg(`"${job.title}" has been successfully closed.`);
      } else {
        setErrorMsg(res.message ?? 'Failed to close job.');
      }
    } catch {
      setErrorMsg('Failed to close job.');
    } finally {
      setDeletingId(null);
    }
  }

  // Filtered list
  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      // Status filter
      if (statusFilter !== 'all' && job.status !== statusFilter) {
        return false;
      }
      // Job type filter
      if (jobTypeFilter !== 'all' && job.job_type !== jobTypeFilter) {
        return false;
      }
      // Keyword search (title, location, description)
      if (searchKeyword.trim()) {
        const q = searchKeyword.toLowerCase();
        const matchesTitle = job.title.toLowerCase().includes(q);
        const matchesLoc = (job.location ?? '').toLowerCase().includes(q);
        const matchesDesc = (job.description ?? '').toLowerCase().includes(q);
        if (!matchesTitle && !matchesLoc && !matchesDesc) {
          return false;
        }
      }
      return true;
    });
  }, [jobs, statusFilter, jobTypeFilter, searchKeyword]);

  const openCount   = jobs.filter((j) => j.status === 'open').length;
  const closedCount = jobs.filter((j) => j.status === 'closed').length;

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '5rem 1rem', gap: '1rem' }}>
        <span className="loading-spinner" aria-hidden="true" style={{ width: 28, height: 28, borderWidth: 3 }} />
        <span style={{ color: 'var(--color-text-muted)', fontSize: '0.925rem', fontWeight: 500 }}>
          Loading recruiter job catalog…
        </span>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {/* ── Page Header ────────────────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1.25rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
            <span style={{ fontSize: '0.725rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', background: 'rgba(23, 37, 84, 0.08)', color: 'var(--color-primary-navy)', padding: '0.2rem 0.65rem', borderRadius: 'var(--radius-full)', border: '1px solid rgba(23, 37, 84, 0.15)' }}>
              Requisition Catalog
            </span>
            <span style={{ fontSize: '0.75rem', color: 'var(--color-text-subtle)' }}>•</span>
            <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>
              {jobs.length} Positions Total
            </span>
          </div>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-primary-navy)', letterSpacing: '-0.035em', fontFamily: 'var(--font-heading)' }}>
            Job Postings &amp; Vacancies
          </h1>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.95rem', marginTop: '0.25rem' }}>
            Manage active vacancies, inspect applicants, update hiring criteria, or archive filled roles.
          </p>
        </div>

        <button
          onClick={() => navigate('/recruiter/jobs/new')}
          className="btn btn-primary"
          style={{ padding: '0.65rem 1.4rem' }}
        >
          <PlusIcon width={16} height={16} />
          <span>Post New Job Opening</span>
        </button>
      </div>

      {errorMsg && (
        <div style={{ padding: '1rem 1.25rem', background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: 'var(--radius-md)', color: '#991B1B' }} role="alert">
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div style={{ background: 'rgba(32, 184, 165, 0.1)', border: '1px solid rgba(32, 184, 165, 0.3)', color: 'var(--color-teal)', padding: '0.9rem 1.25rem', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <CheckIcon width={16} height={16} />
          <span>{successMsg}</span>
        </div>
      )}

      {jobs.length === 0 ? (
        <div className="career-card" style={{ padding: '4.5rem 2rem', textAlign: 'center', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)' }}>
          <div style={{ width: '64px', height: '64px', borderRadius: 'var(--radius-lg)', background: 'rgba(23, 37, 84, 0.08)', color: 'var(--color-primary-navy)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem' }}>
            <BriefcaseIcon width={28} height={28} />
          </div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 800, marginBottom: '0.4rem', color: 'var(--color-primary-navy)', fontFamily: 'var(--font-heading)' }}>
            No Job Listings Created Yet
          </h2>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.925rem', maxWidth: '440px', margin: '0 auto 1.75rem', lineHeight: 1.6 }}>
            Create your first job listing to start receiving candidate applications and AI-calculated match scores.
          </p>
          <button
            onClick={() => navigate('/recruiter/jobs/new')}
            className="btn btn-primary"
            style={{ padding: '0.65rem 1.5rem' }}
          >
            <PlusIcon width={16} height={16} />
            <span>Create First Job Opening</span>
          </button>
        </div>
      ) : (
        <>
          {/* ── Search & Filter Controls Card ───────────────────────── */}
          <div className="career-card" style={{ padding: '1.25rem 1.5rem', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', alignItems: 'center' }}>
              {/* Search Bar */}
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)', display: 'flex', pointerEvents: 'none' }}>
                  <SearchIcon width={16} height={16} />
                </span>
                <input
                  type="text"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  placeholder="Search listings by title or location…"
                  className="form-input"
                  style={{ paddingLeft: '2.5rem', width: '100%', background: 'var(--color-canvas)', border: '1px solid var(--color-border)' }}
                />
              </div>

              {/* Status Segmented Filter */}
              <div style={{ display: 'flex', background: 'var(--color-canvas)', border: '1px solid var(--color-border)', padding: '0.25rem', borderRadius: 'var(--radius-md)', gap: '0.25rem' }}>
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`btn btn-sm ${statusFilter === 'all' ? 'btn-secondary' : 'btn-ghost'}`}
                  style={{ flex: 1, padding: '0.35rem 0.5rem', fontSize: '0.78125rem' }}
                >
                  All ({jobs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('open')}
                  className={`btn btn-sm ${statusFilter === 'open' ? 'btn-secondary' : 'btn-ghost'}`}
                  style={{ flex: 1, padding: '0.35rem 0.5rem', fontSize: '0.78125rem', color: statusFilter === 'open' ? 'var(--color-teal)' : undefined, fontWeight: statusFilter === 'open' ? 700 : 500 }}
                >
                  Active ({openCount})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('closed')}
                  className={`btn btn-sm ${statusFilter === 'closed' ? 'btn-secondary' : 'btn-ghost'}`}
                  style={{ flex: 1, padding: '0.35rem 0.5rem', fontSize: '0.78125rem', color: statusFilter === 'closed' ? 'var(--color-coral)' : undefined, fontWeight: statusFilter === 'closed' ? 700 : 500 }}
                >
                  Closed ({closedCount})
                </button>
              </div>

              {/* Job Type Selector */}
              <select
                value={jobTypeFilter}
                onChange={(e) => setJobTypeFilter(e.target.value)}
                className="form-select"
                style={{ width: '100%', background: 'var(--color-canvas)', border: '1px solid var(--color-border)' }}
              >
                <option value="all">All Employment Types</option>
                <option value="full-time">Full-time</option>
                <option value="part-time">Part-time</option>
                <option value="internship">Internship</option>
                <option value="remote">Remote Only</option>
              </select>
            </div>
          </div>

          {/* ── Filter Results Summary ──────────────────────────────── */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
            <span>
              Showing <strong style={{ color: 'var(--color-midnight)' }}>{filteredJobs.length}</strong> of <strong style={{ color: 'var(--color-midnight)' }}>{jobs.length}</strong> listings
            </span>
          </div>

          {/* ── Job Postings List ───────────────────────────────────── */}
          {filteredJobs.length === 0 ? (
            <div className="career-card" style={{ padding: '3.5rem 2rem', textAlign: 'center', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)' }}>
              <p style={{ color: 'var(--color-text-muted)', margin: 0, fontSize: '0.925rem' }}>
                No job postings match the selected filter criteria.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {filteredJobs.map((job) => {
                const count = applicantCounts[job.id] || 0;
                const isDeleting = deletingId === job.id;

                return (
                  <div
                    key={job.id}
                    style={{
                      padding: '1.5rem 1.75rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1.15rem',
                      background: 'var(--color-surface)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-lg)',
                      boxShadow: 'var(--shadow-sm)',
                    }}
                  >
                    {/* Header Row */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                        <div
                          style={{
                            width: '46px',
                            height: '46px',
                            borderRadius: 'var(--radius-md)',
                            background: 'var(--color-primary-navy)',
                            color: 'var(--color-warm-ivory)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 800,
                            fontSize: '1.15rem',
                            flexShrink: 0,
                          }}
                        >
                          {job.title.charAt(0).toUpperCase()}
                        </div>

                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                            <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--color-primary-navy)', margin: 0, fontFamily: 'var(--font-heading)' }}>
                              {job.title}
                            </h2>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                padding: '0.2rem 0.65rem',
                                borderRadius: 'var(--radius-full)',
                                background: job.status === 'open' ? 'rgba(32, 184, 165, 0.12)' : 'rgba(255, 112, 88, 0.12)',
                                color: job.status === 'open' ? 'var(--color-teal)' : 'var(--color-coral)',
                                border: `1px solid ${job.status === 'open' ? 'rgba(32, 184, 165, 0.3)' : 'rgba(255, 112, 88, 0.3)'}`,
                              }}
                            >
                              &bull; {job.status === 'open' ? 'Active' : 'Closed'}
                            </span>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8125rem', color: 'var(--color-text-muted)', marginTop: '0.25rem' }}>
                            <span>Created {formatDate(job.created_at)}</span>
                            {job.company_name && (
                              <>
                                <span>•</span>
                                <span style={{ fontWeight: 600, color: 'var(--color-text-main)' }}>{job.company_name}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Applicants Pill Badge */}
                      <button
                        onClick={() => navigate(`/recruiter/jobs/${job.id}/applicants`)}
                        style={{
                          background: count > 0 ? 'rgba(23, 37, 84, 0.08)' : 'var(--color-canvas)',
                          color: count > 0 ? 'var(--color-primary-navy)' : 'var(--color-text-muted)',
                          border: `1px solid ${count > 0 ? 'rgba(23, 37, 84, 0.15)' : 'var(--color-border)'}`,
                          padding: '0.35rem 0.85rem',
                          borderRadius: 'var(--radius-full)',
                          fontSize: '0.8125rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                        }}
                      >
                        <UsersIcon width={14} height={14} />
                        <span>{count} Applicant{count !== 1 ? 's' : ''}</span>
                      </button>
                    </div>

                    {/* Metadata Badges */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
                      {job.job_type && (
                        <span className={`job-type-badge job-type-badge--${job.job_type}`}>
                          {job.job_type}
                        </span>
                      )}

                      {job.location && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                          <MapPinIcon width={14} height={14} />
                          <span>{job.location}</span>
                        </span>
                      )}

                      {job.salary_range && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: 'var(--color-teal)', fontWeight: 700 }}>
                          <DollarSignIcon width={14} height={14} />
                          <span>{job.salary_range}</span>
                        </span>
                      )}

                      {job.experience_required != null && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                          <BriefcaseIcon width={14} height={14} />
                          <span>{job.experience_required}+ yrs exp</span>
                        </span>
                      )}

                      {job.education_required && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                          <GraduationCapIcon width={14} height={14} />
                          <span>{formatEducation(job.education_required)}</span>
                        </span>
                      )}
                    </div>

                    {/* Description preview */}
                    {job.description && (
                      <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)', lineHeight: 1.6, margin: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {job.description}
                      </p>
                    )}

                    {/* Required Skills Chips */}
                    {job.required_skills && job.required_skills.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                        {job.required_skills.map((skill, idx) => {
                          const skillName = typeof skill === 'string' ? skill : skill?.name || '';
                          if (!skillName) return null;
                          return (
                            <span
                              key={idx}
                              style={{
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                color: 'var(--color-primary-navy)',
                                background: 'var(--color-canvas)',
                                border: '1px solid var(--color-border)',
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

                    {/* Actions Footer */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', paddingTop: '0.85rem', borderTop: '1px solid var(--color-border)' }}>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          onClick={() => navigate(`/recruiter/jobs/${job.id}/edit`)}
                          className="btn btn-secondary btn-sm"
                        >
                          <EditIcon width={14} height={14} />
                          <span>Edit Requisition</span>
                        </button>

                        {job.status === 'open' && (
                          <button
                            onClick={() => handleClose(job)}
                            disabled={isDeleting}
                            className="btn btn-ghost btn-sm"
                            style={{ color: 'var(--color-coral)' }}
                          >
                            <TrashIcon width={14} height={14} />
                            <span>{isDeleting ? 'Closing…' : 'Close Listing'}</span>
                          </button>
                        )}
                      </div>

                      <button
                        onClick={() => navigate(`/recruiter/jobs/${job.id}/applicants`)}
                        className="btn btn-primary btn-sm"
                      >
                        <UsersIcon width={14} height={14} />
                        <span>View Ranked Applicants ({count})</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
