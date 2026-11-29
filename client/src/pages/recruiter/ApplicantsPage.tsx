import { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  getJobApplicants,
  updateApplicationStatus,
} from '../../services/application.service.js';
import { getJobById } from '../../services/job.service.js';
import { formatApiError } from '../../services/api.js';
import type { RecruiterApplicant } from '../../services/application.service.js';
import type { ApplicationStatus, Job } from '../../types/index.js';
import {
  ArrowLeftIcon,
  EditIcon,
  UsersIcon,
  SearchIcon,
  MapPinIcon,
  BriefcaseIcon,
  GraduationCapIcon,
  DollarSignIcon,
  SparklesIcon,
  XIcon,
  ClockIcon,
  CheckCircleIcon,
} from '../../components/icons/Icons.js';
import ApplicationTimelineModal from '../../components/ApplicationTimelineModal.js';

const ALL_STATUSES: ApplicationStatus[] = [
  'applied',
  'under_review',
  'shortlisted',
  'interview',
  'selected',
  'rejected',
  'withdrawn',
];

const STATUS_LABEL: Record<ApplicationStatus, string> = {
  applied:      'Applied',
  under_review: 'Under Review',
  shortlisted:  'Shortlisted',
  interview:    'Interview Stage',
  selected:     'Selected / Offer',
  rejected:     'Archived / Rejected',
  withdrawn:    'Withdrawn by Candidate',
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year:  'numeric',
    month: 'short',
    day:   'numeric',
  });
}

type FilterTab = 'all' | ApplicationStatus;
type SortOption = 'score_desc' | 'score_asc' | 'date_desc' | 'date_asc';

export default function ApplicantsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const jobId = id ? Number(id) : null;

  const [job, setJob]               = useState<Job | null>(null);
  const [applicants, setApplicants] = useState<RecruiterApplicant[]>([]);
  const [loading, setLoading]       = useState(true);
  const [errorMsg, setErrorMsg]     = useState('');

  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [rowError, setRowError]     = useState<Record<number, string>>({});

  // Timeline & Status note modal states
  const [selectedTimelineAppId, setSelectedTimelineAppId] = useState<number | null>(null);
  const [statusModal, setStatusModal] = useState<{
    applicant: RecruiterApplicant;
    targetStatus: ApplicationStatus;
  } | null>(null);
  const [statusNote, setStatusNote] = useState('');

  // Filter & Search states
  const [filterTab, setFilterTab]   = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy]         = useState<SortOption>('score_desc');

  useEffect(() => {
    if (jobId === null || !Number.isFinite(jobId) || jobId <= 0) {
      setErrorMsg('Invalid job ID.');
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorMsg('');

    Promise.all([
      getJobById(jobId),
      getJobApplicants(jobId),
    ])
      .then(([jobRes, appRes]) => {
        if (cancelled) return;

        if (jobRes.success && jobRes.data) {
          setJob(jobRes.data);
        }

        if (appRes.success && appRes.data) {
          setApplicants(appRes.data);
        } else {
          setErrorMsg(appRes.message ?? 'Failed to load applicants.');
        }
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(formatApiError(err, 'Failed to load applicant records.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [jobId]);

  async function executeStatusChange(
    applicationId: number,
    prevStatus: ApplicationStatus,
    newStatus: ApplicationStatus,
    note?: string
  ) {
    if (newStatus === prevStatus) return;

    setUpdatingId(applicationId);
    setRowError((prev) => ({ ...prev, [applicationId]: '' }));

    try {
      const res = await updateApplicationStatus(applicationId, newStatus, note);
      if (res.success) {
        setApplicants((prev) =>
          prev.map((a) =>
            a.id === applicationId ? { ...a, status: newStatus } : a
          )
        );
      } else {
        setApplicants((prev) =>
          prev.map((a) =>
            a.id === applicationId ? { ...a, status: prevStatus } : a
          )
        );
        setRowError((prev) => ({
          ...prev,
          [applicationId]: res.message ?? 'Failed to update candidate status.',
        }));
      }
    } catch {
      setApplicants((prev) =>
        prev.map((a) =>
          a.id === applicationId ? { ...a, status: prevStatus } : a
        )
      );
      setRowError((prev) => ({
        ...prev,
        [applicationId]: 'Failed to update candidate status.',
      }));
    } finally {
      setUpdatingId(null);
      setStatusModal(null);
      setStatusNote('');
    }
  }

  function handleSelectStatus(
    applicant: RecruiterApplicant,
    newStatus: ApplicationStatus
  ) {
    if (newStatus === applicant.status) return;
    setStatusModal({ applicant, targetStatus: newStatus });
    setStatusNote('');
  }

  // Filtered & Sorted applicants
  const filteredApplicants = useMemo(() => {
    let result = [...applicants];

    // Status tab filter
    if (filterTab !== 'all') {
      result = result.filter((a) => a.status === filterTab);
    }

    // Search query (name, location, education, cover note)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter((a) => {
        const name = (a.candidate_name ?? '').toLowerCase();
        const loc = (a.candidate_location ?? '').toLowerCase();
        const edu = (a.candidate_education ?? '').toLowerCase();
        const note = (a.cover_note ?? '').toLowerCase();
        return name.includes(q) || loc.includes(q) || edu.includes(q) || note.includes(q);
      });
    }

    // Sorting
    result.sort((a, b) => {
      if (sortBy === 'score_desc') {
        return (b.match_score ?? 0) - (a.match_score ?? 0);
      }
      if (sortBy === 'score_asc') {
        return (a.match_score ?? 0) - (b.match_score ?? 0);
      }
      if (sortBy === 'date_desc') {
        return new Date(b.applied_at).getTime() - new Date(a.applied_at).getTime();
      }
      if (sortBy === 'date_asc') {
        return new Date(a.applied_at).getTime() - new Date(b.applied_at).getTime();
      }
      return 0;
    });

    return result;
  }, [applicants, filterTab, searchQuery, sortBy]);

  // Stage counts for badges
  const stageCounts = useMemo(() => {
    const map: Record<string, number> = { all: applicants.length };
    ALL_STATUSES.forEach((s) => {
      map[s] = applicants.filter((a) => a.status === s).length;
    });
    return map;
  }, [applicants]);

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '5rem 1rem', gap: '1rem' }}>
        <span className="loading-spinner" aria-hidden="true" style={{ width: 28, height: 28, borderWidth: 3 }} />
        <span style={{ color: 'var(--color-text-muted)', fontSize: '0.925rem', fontWeight: 500 }}>
          Retrieving candidate applications and AI scores…
        </span>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div>
          <button
            onClick={() => navigate('/recruiter/jobs')}
            className="btn btn-secondary"
            style={{ padding: '0.4rem 0.85rem', fontSize: '0.8125rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <ArrowLeftIcon width={14} height={14} />
            Back to Job Listings
          </button>
        </div>
        <div style={{ background: 'var(--color-danger-bg)', border: '1px solid var(--color-danger-border)', color: 'var(--color-danger-text)', padding: '1rem 1.25rem', borderRadius: 'var(--radius-md)' }}>
          {errorMsg}
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {/* ── Breadcrumb & Job Header Context ─────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1.25rem' }}>
        <div>
          <button
            onClick={() => navigate('/recruiter/jobs')}
            className="btn btn-secondary btn-sm"
            style={{ marginBottom: '0.85rem' }}
          >
            <ArrowLeftIcon width={14} height={14} />
            <span>Back to Job Listings</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-primary-navy)', margin: 0, letterSpacing: '-0.035em', fontFamily: 'var(--font-heading)' }}>
              {job ? job.title : 'Candidate Applicants'}
            </h1>
            <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: 'var(--color-primary-navy)', background: 'rgba(23, 37, 84, 0.08)', border: '1px solid rgba(23, 37, 84, 0.15)', borderRadius: 'var(--radius-full)', padding: '0.2rem 0.75rem' }}>
              {applicants.length} Applicant{applicants.length !== 1 ? 's' : ''}
            </span>
          </div>

          {job && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap', fontSize: '0.8125rem', color: 'var(--color-text-muted)', marginTop: '0.35rem' }}>
              {job.location && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                  <MapPinIcon width={13} height={13} />
                  {job.location}
                </span>
              )}
              {job.job_type && (
                <span className={`job-type-badge job-type-badge--${job.job_type}`}>
                  {job.job_type}
                </span>
              )}
              {job.salary_range && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: 'var(--color-teal)', fontWeight: 700 }}>
                  <DollarSignIcon width={13} height={13} />
                  {job.salary_range}
                </span>
              )}
              <span>Posted {formatDate(job.created_at)}</span>
            </div>
          )}
        </div>

        {job && (
          <button
            onClick={() => navigate(`/recruiter/jobs/${job.id}/edit`)}
            className="btn btn-secondary btn-sm"
          >
            <EditIcon width={14} height={14} />
            <span>Edit Role Criteria</span>
          </button>
        )}
      </div>

      {applicants.length === 0 ? (
        <div className="career-card" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '4.5rem 2rem', textAlign: 'center', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ width: '64px', height: '64px', borderRadius: 'var(--radius-lg)', background: 'rgba(23, 37, 84, 0.08)', color: 'var(--color-primary-navy)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem' }}>
            <UsersIcon width={28} height={28} />
          </div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: '0.35rem', color: 'var(--color-primary-navy)', fontFamily: 'var(--font-heading)' }}>
            No Candidate Submissions Yet
          </h2>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.925rem', maxWidth: '440px', margin: '0 auto 1.5rem', lineHeight: 1.6 }}>
            When candidates discover this opening and apply, their profiles, resumes, and automated Gemini ATS compatibility scores will appear here.
          </p>
          <button
            onClick={() => navigate('/recruiter/jobs')}
            className="btn btn-secondary"
            style={{ display: 'inline-flex' }}
          >
            Return to Job Catalog
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* ── Filter Bar & Search Controls ──────────────────────────── */}
          <div className="career-card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)' }}>
            {/* Top row: search + sort */}
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ flex: '1 1 280px', position: 'relative', display: 'flex', alignItems: 'center' }}>
                <span style={{ position: 'absolute', left: '0.85rem', color: 'var(--color-text-muted)', display: 'inline-flex', pointerEvents: 'none' }}>
                  <SearchIcon width={16} height={16} />
                </span>
                <input
                  type="text"
                  placeholder="Search applicants by name, location, or notes…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.55rem 0.85rem 0.55rem 2.45rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--color-border)',
                    fontSize: '0.875rem',
                    outline: 'none',
                    background: 'var(--color-canvas)',
                    color: 'var(--color-ink)',
                  }}
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    style={{ position: 'absolute', right: '0.75rem', background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer', padding: '0.2rem', display: 'inline-flex', alignItems: 'center' }}
                  >
                    <XIcon width={14} height={14} />
                  </button>
                )}
              </div>

              {/* Sort Order Selector */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>
                  Sort by:
                </span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="form-select"
                  style={{ padding: '0.5rem 0.85rem', fontSize: '0.8125rem', background: 'var(--color-canvas)', border: '1px solid var(--color-border)' }}
                >
                  <option value="score_desc">AI Match Score (High → Low)</option>
                  <option value="score_asc">AI Match Score (Low → High)</option>
                  <option value="date_desc">Most Recently Applied</option>
                  <option value="date_asc">Oldest Submissions</option>
                </select>
              </div>
            </div>

            {/* Pipeline Stage Tabs */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', borderTop: '1px solid var(--color-border)', paddingTop: '0.85rem' }}>
              <button
                onClick={() => setFilterTab('all')}
                style={{
                  padding: '0.35rem 0.85rem',
                  fontSize: '0.8125rem',
                  fontWeight: 700,
                  borderRadius: 'var(--radius-full)',
                  border: filterTab === 'all' ? '1px solid var(--color-primary-navy)' : '1px solid var(--color-border)',
                  background: filterTab === 'all' ? 'var(--color-primary-navy)' : 'var(--color-surface)',
                  color: filterTab === 'all' ? 'var(--color-warm-ivory)' : 'var(--color-text-muted)',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  transition: 'all 0.15s ease',
                }}
              >
                <span>All Candidates</span>
                <span style={{ fontSize: '0.725rem', background: filterTab === 'all' ? 'rgba(255, 255, 255, 0.2)' : 'var(--color-canvas)', color: filterTab === 'all' ? '#ffffff' : 'var(--color-text-muted)', padding: '0.1rem 0.45rem', borderRadius: 'var(--radius-full)' }}>
                  {stageCounts.all}
                </span>
              </button>

              {ALL_STATUSES.map((s) => {
                const active = filterTab === s;
                return (
                  <button
                    key={s}
                    onClick={() => setFilterTab(s)}
                    style={{
                      padding: '0.35rem 0.85rem',
                      fontSize: '0.8125rem',
                      fontWeight: 700,
                      borderRadius: 'var(--radius-full)',
                      border: active ? '1px solid var(--color-primary-navy)' : '1px solid var(--color-border)',
                      background: active ? 'var(--color-primary-navy)' : 'var(--color-surface)',
                      color: active ? 'var(--color-warm-ivory)' : 'var(--color-text-muted)',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <span>{STATUS_LABEL[s]}</span>
                    <span style={{ fontSize: '0.725rem', background: active ? 'rgba(255, 255, 255, 0.2)' : 'var(--color-canvas)', color: active ? '#ffffff' : 'var(--color-text-muted)', padding: '0.1rem 0.45rem', borderRadius: 'var(--radius-full)' }}>
                      {stageCounts[s]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── Results Summary ───────────────────────────────────────── */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8125rem', color: 'var(--color-text-muted)', padding: '0 0.25rem' }}>
            <span>
              Showing <strong>{filteredApplicants.length}</strong> of <strong>{applicants.length}</strong> candidates
              {stageCounts['withdrawn'] > 0 && (
                <span style={{ marginLeft: '0.5rem', color: 'var(--color-text-muted)' }}>
                  ({applicants.length - (stageCounts['withdrawn'] || 0)} active &middot; {stageCounts['withdrawn']} withdrawn)
                </span>
              )}
            </span>
            {(searchQuery || filterTab !== 'all') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setFilterTab('all');
                }}
                className="btn btn-ghost"
                style={{ padding: '0.2rem 0.5rem', fontSize: '0.8125rem' }}
              >
                Clear filters
              </button>
            )}
          </div>

          {/* ── Candidate Cards List ──────────────────────────────────── */}
          {filteredApplicants.length === 0 ? (
            <div className="career-card" style={{ background: 'var(--color-surface)', border: '1px dashed var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '3.5rem 2rem', textAlign: 'center' }}>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: '0.4rem', color: 'var(--color-primary-navy)', fontFamily: 'var(--font-heading)' }}>
                No Candidates Match Selected Criteria
              </h3>
              <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', marginBottom: '1.5rem', lineHeight: 1.6 }}>
                Adjust your pipeline stage filter or search keywords to see matching applicant profiles.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setFilterTab('all');
                }}
                className="btn btn-secondary"
                style={{ display: 'inline-flex' }}
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {filteredApplicants.map((applicant) => {
                const initial = applicant.candidate_name ? applicant.candidate_name.charAt(0).toUpperCase() : 'C';
                const score = applicant.match_score ?? null;

                return (
                  <div
                    key={applicant.id}
                    style={{
                      padding: '1.65rem 1.85rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '1.15rem',
                      background: 'var(--color-surface)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-lg)',
                      boxShadow: 'var(--shadow-sm)',
                      borderLeft: score != null
                        ? score >= 70
                          ? '4px solid var(--color-teal)'
                          : score >= 40
                          ? '4px solid #F59E0B'
                          : '4px solid var(--color-coral)'
                        : '4px solid var(--color-stone)',
                    }}
                  >
                    {/* Header Row: Candidate Info & AI Match Score Badge */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div
                          style={{
                            width: '48px',
                            height: '48px',
                            borderRadius: '50%',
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
                          {initial}
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                            <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--color-primary-navy)', margin: 0, letterSpacing: '-0.02em', fontFamily: 'var(--font-heading)' }}>
                              {applicant.candidate_name ?? 'Unnamed Candidate'}
                            </h2>
                            <span className={`status-pill status-pill--${applicant.status}`}>
                              &bull; {STATUS_LABEL[applicant.status]}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', marginTop: '0.25rem' }}>
                            Submitted application on {formatDate(applicant.applied_at)}
                          </div>
                        </div>
                      </div>

                      {/* AI Compatibility Score Badge with Gauge Sparkle */}
                      {score != null && (
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            fontSize: '0.875rem',
                            fontWeight: 800,
                            padding: '0.4rem 0.85rem',
                            borderRadius: 'var(--radius-full)',
                            background:
                              score >= 70
                                ? 'rgba(32, 184, 165, 0.12)'
                                : score >= 40
                                ? 'rgba(245, 158, 11, 0.12)'
                                : 'rgba(255, 112, 88, 0.12)',
                            border: `1px solid ${
                              score >= 70
                                ? 'rgba(32, 184, 165, 0.3)'
                                : score >= 40
                                ? 'rgba(245, 158, 11, 0.3)'
                                : 'rgba(255, 112, 88, 0.3)'
                            }`,
                            color:
                              score >= 70
                                ? 'var(--color-teal)'
                                : score >= 40
                                ? '#B45309'
                                : 'var(--color-coral)',
                          }}
                        >
                          <SparklesIcon width={15} height={15} />
                          <span>{score}% Gemini ATS Fit</span>
                        </div>
                      )}
                    </div>

                    {/* Metadata Details Chips */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem 1.5rem', fontSize: '0.8125rem', color: 'var(--color-text-muted)', alignItems: 'center' }}>
                      {applicant.candidate_location && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                          <MapPinIcon width={14} height={14} />
                          {applicant.candidate_location}
                        </span>
                      )}

                      {applicant.candidate_experience != null && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                          <BriefcaseIcon width={14} height={14} />
                          {applicant.candidate_experience} yr{applicant.candidate_experience !== 1 ? 's' : ''} total experience
                        </span>
                      )}

                      {applicant.candidate_education && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                          <GraduationCapIcon width={14} height={14} />
                          {applicant.candidate_education}
                        </span>
                      )}
                    </div>

                    {/* Candidate Cover Note */}
                    {applicant.cover_note && (
                      <div
                        style={{
                          background: 'var(--color-canvas)',
                          border: '1px solid var(--color-border)',
                          borderRadius: 'var(--radius-md)',
                          padding: '0.9rem 1.15rem',
                          fontSize: '0.875rem',
                          color: 'var(--color-text-main)',
                          lineHeight: 1.6,
                        }}
                      >
                        <span style={{ display: 'block', fontSize: '0.725rem', fontWeight: 800, color: 'var(--color-primary-navy)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.35rem' }}>
                          Candidate Cover Note &amp; Statement
                        </span>
                        {applicant.cover_note}
                      </div>
                    )}

                    {/* Pipeline Stage Transition Controller */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.85rem', paddingTop: '0.85rem', borderTop: '1px solid var(--color-border)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--color-primary-navy)' }}>
                          Recruitment Stage:
                        </span>
                        {applicant.status === 'withdrawn' ? (
                          <div
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.45rem',
                              padding: '0.38rem 0.85rem',
                              borderRadius: 'var(--radius-sm)',
                              background: 'var(--color-canvas)',
                              border: '1px solid var(--color-border)',
                              fontSize: '0.8125rem',
                              color: 'var(--color-text-muted)',
                              fontWeight: 600,
                            }}
                          >
                            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#64748B' }} />
                            <span>Application Withdrawn by Candidate (Locked)</span>
                          </div>
                        ) : (
                          <select
                            value={applicant.status}
                            disabled={updatingId === applicant.id}
                            onChange={(e) =>
                              handleSelectStatus(
                                applicant,
                                e.target.value as ApplicationStatus
                              )
                            }
                            className="form-select"
                            style={{ width: 'auto', padding: '0.4rem 0.95rem', fontSize: '0.8125rem', fontWeight: 700, background: 'var(--color-canvas)', border: '1px solid var(--color-border)' }}
                          >
                            {ALL_STATUSES.filter((s) => s !== 'withdrawn').map((s) => (
                              <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                            ))}
                          </select>
                        )}

                        <button
                          type="button"
                          onClick={() => setSelectedTimelineAppId(applicant.id)}
                          className="btn btn-secondary btn-sm"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8125rem', padding: '0.38rem 0.75rem' }}
                        >
                          <ClockIcon width={14} height={14} />
                          <span>View Timeline</span>
                        </button>

                        {updatingId === applicant.id && (
                          <span style={{ fontSize: '0.8125rem', color: 'var(--color-teal)', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
                            <span className="loading-spinner" aria-hidden="true" style={{ width: 13, height: 13, borderWidth: 2 }} />
                            Updating pipeline…
                          </span>
                        )}
                      </div>

                      <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                        Status updates notify candidates in their applicant workspace.
                      </span>
                    </div>

                    {rowError[applicant.id] && (
                      <p style={{ fontSize: '0.8rem', margin: 0, color: 'var(--color-coral)', fontWeight: 600 }}>
                        {rowError[applicant.id]}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Candidate Application Timeline Modal */}
      {selectedTimelineAppId !== null && (
        <ApplicationTimelineModal
          applicationId={selectedTimelineAppId}
          onClose={() => setSelectedTimelineAppId(null)}
        />
      )}

      {/* Recruiter Status Transition & Note Confirmation Modal */}
      {statusModal !== null && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && updatingId === null) {
              setStatusModal(null);
            }
          }}
        >
          <div
            className="saas-card"
            style={{
              width: '100%',
              maxWidth: '520px',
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
                  Candidate Stage Transition
                </span>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-primary-navy)', margin: 0 }}>
                  Update Application Status
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setStatusModal(null)}
                disabled={updatingId !== null}
                className="btn-ghost"
                style={{ padding: '0.35rem', borderRadius: 'var(--radius-sm)', border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--color-text-muted)' }}
              >
                <XIcon width={18} height={18} />
              </button>
            </div>

            <div style={{ background: 'var(--color-canvas)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '0.9rem 1.15rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>
                Candidate: <strong style={{ color: 'var(--color-primary-navy)' }}>{statusModal.applicant.candidate_name ?? 'Candidate'}</strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem' }}>
                <span className={`status-pill status-pill--${statusModal.applicant.status}`}>
                  {STATUS_LABEL[statusModal.applicant.status]}
                </span>
                <span style={{ color: 'var(--color-text-muted)' }}>&rarr;</span>
                <span className={`status-pill status-pill--${statusModal.targetStatus}`}>
                  {STATUS_LABEL[statusModal.targetStatus]}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <label htmlFor="status-note-input" style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--color-primary-navy)' }}>
                Stage Note / Feedback (Optional)
              </label>
              <textarea
                id="status-note-input"
                rows={3}
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="e.g., Phone screen passed with high scores; moving candidate to panel interview round."
                className="form-input"
                style={{ width: '100%', resize: 'vertical', fontSize: '0.875rem', lineHeight: 1.5 }}
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                This note will be recorded in the candidate&apos;s live application timeline.
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.5rem' }}>
              <button
                type="button"
                onClick={() => setStatusModal(null)}
                disabled={updatingId !== null}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={updatingId !== null}
                onClick={() =>
                  executeStatusChange(
                    statusModal.applicant.id,
                    statusModal.applicant.status,
                    statusModal.targetStatus,
                    statusNote.trim() || undefined
                  )
                }
                className="btn btn-primary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
              >
                {updatingId !== null ? (
                  <>
                    <span className="loading-spinner" aria-hidden="true" style={{ width: 14, height: 14, borderWidth: 2 }} />
                    <span>Updating...</span>
                  </>
                ) : (
                  <>
                    <CheckCircleIcon width={15} height={15} />
                    <span>Confirm &amp; Update</span>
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
