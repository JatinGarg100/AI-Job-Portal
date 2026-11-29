import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getMyJobs } from '../../services/job.service.js';
import { getJobApplicants } from '../../services/application.service.js';
import { formatApiError } from '../../services/api.js';
import type { Job, ApplicationStatus } from '../../types/index.js';
import type { RecruiterApplicant } from '../../services/application.service.js';
import {
  BriefcaseIcon,
  UsersIcon,
  PlusIcon,
  BuildingIcon,
  ArrowRightIcon,
  ClockIcon,
  AwardIcon,
} from '../../components/icons/Icons.js';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

const RECENT_LIMIT = 5;

const PIPELINE_STAGES: { key: ApplicationStatus; label: string; color: string; bg: string }[] = [
  { key: 'applied', label: 'Applied', color: '#716D83', bg: '#EDE9FE' },
  { key: 'under_review', label: 'Under Review', color: '#8B5CF6', bg: 'rgba(139, 92, 246, 0.12)' },
  { key: 'shortlisted', label: 'Shortlisted', color: '#0891B2', bg: 'rgba(34, 211, 238, 0.14)' },
  { key: 'interview', label: 'Interview', color: '#B45309', bg: '#FEF3C7' },
  { key: 'selected', label: 'Selected', color: '#047857', bg: '#D1FAE5' },
  { key: 'rejected', label: 'Archived', color: '#BE123C', bg: 'rgba(244, 63, 94, 0.12)' },
  { key: 'withdrawn', label: 'Withdrawn', color: '#716D83', bg: 'rgba(113, 109, 131, 0.12)' },
];

export default function RecruiterDashboardPage() {
  const navigate = useNavigate();

  const [jobs, setJobs]                       = useState<Job[]>([]);
  const [applicantCounts, setApplicantCounts] = useState<Record<number, number>>({});
  const [pipelineStats, setPipelineStats]     = useState<Record<ApplicationStatus, number>>({
    applied: 0,
    under_review: 0,
    shortlisted: 0,
    interview: 0,
    selected: 0,
    rejected: 0,
    withdrawn: 0,
  });
  const [totalApplicants, setTotalApplicants] = useState<number>(0);
  const [loading, setLoading]                 = useState(true);
  const [errorMsg, setErrorMsg]               = useState('');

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

          // Fetch applicant counts for all jobs in parallel
          if (loadedJobs.length > 0) {
            try {
              const applicantResults = await Promise.allSettled(
                loadedJobs.map((j) => getJobApplicants(j.id))
              );

              if (!cancelled) {
                const countsMap: Record<number, number> = {};
                const stats: Record<ApplicationStatus, number> = {
                  applied: 0,
                  under_review: 0,
                  shortlisted: 0,
                  interview: 0,
                  selected: 0,
                  rejected: 0,
                  withdrawn: 0,
                };
                let overallTotal = 0;

                applicantResults.forEach((result, idx) => {
                  const jobId = loadedJobs[idx].id;
                  if (result.status === 'fulfilled' && result.value.success && result.value.data) {
                    const applicants: RecruiterApplicant[] = result.value.data;
                    countsMap[jobId] = applicants.length;
                    overallTotal += applicants.length;

                    applicants.forEach((app) => {
                      if (stats[app.status] !== undefined) {
                        stats[app.status]++;
                      }
                    });
                  } else {
                    countsMap[jobId] = 0;
                  }
                });

                setApplicantCounts(countsMap);
                setPipelineStats(stats);
                setTotalApplicants(overallTotal);
              }
            } catch {
              // Silently fallback if applicant queries fail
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

  const totalJobs  = jobs.length;
  const openJobs   = jobs.filter((j) => j.status === 'open').length;
  const closedJobs = jobs.filter((j) => j.status === 'closed').length;

  const recentJobs = [...jobs]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, RECENT_LIMIT);

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '5rem 1rem', gap: '1rem' }}>
        <span className="loading-spinner" aria-hidden="true" style={{ width: 28, height: 28, borderWidth: 3 }} />
        <span style={{ color: 'var(--color-text-muted)', fontSize: '0.925rem', fontWeight: 500 }}>
          Synchronizing talent acquisition data…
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
              Recruiter Operations
            </span>
            <span style={{ fontSize: '0.75rem', color: 'var(--color-text-subtle)' }}>•</span>
            <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>
              Live Talent Pipeline
            </span>
          </div>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-primary-navy)', letterSpacing: '-0.035em', fontFamily: 'var(--font-heading)' }}>
            Hiring Management &amp; Analytics
          </h1>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.95rem', marginTop: '0.25rem' }}>
            Monitor candidate pipelines, review AI ATS match scores, and coordinate hiring workflows.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            onClick={() => navigate('/recruiter/jobs/new')}
            className="btn btn-primary"
            style={{ padding: '0.65rem 1.4rem' }}
          >
            <PlusIcon width={16} height={16} />
            <span>Post New Opening</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div style={{ padding: '1rem 1.25rem', background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: 'var(--radius-md)', color: '#991B1B' }} role="alert">
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ── 4 Key KPI Metrics Cards ─────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
        {/* Total Listings */}
        <div className="career-stat-card" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '1.5rem', borderTop: '3px solid var(--color-primary-navy)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
            <span style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Total Listings
            </span>
            <div style={{ width: '38px', height: '38px', borderRadius: 'var(--radius-md)', background: 'rgba(23, 37, 84, 0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-primary-navy)' }}>
              <BriefcaseIcon width={18} height={18} />
            </div>
          </div>
          <div style={{ fontSize: '2.35rem', fontWeight: 900, color: 'var(--color-primary-navy)', lineHeight: 1, letterSpacing: '-0.035em', fontFamily: 'var(--font-heading)' }}>
            {totalJobs}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.6rem', fontSize: '0.78125rem', color: 'var(--color-text-muted)' }}>
            <span style={{ fontWeight: 600, color: 'var(--color-teal)' }}>{openJobs} live openings</span>
            <span>•</span>
            <span>{closedJobs} closed</span>
          </div>
        </div>

        {/* Live Openings */}
        <div className="career-stat-card" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '1.5rem', borderTop: '3px solid var(--color-teal)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
            <span style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Active Openings
            </span>
            <div style={{ width: '38px', height: '38px', borderRadius: 'var(--radius-md)', background: 'rgba(32, 184, 165, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-teal)' }}>
              <ClockIcon width={18} height={18} />
            </div>
          </div>
          <div style={{ fontSize: '2.35rem', fontWeight: 900, color: 'var(--color-teal)', lineHeight: 1, letterSpacing: '-0.035em', fontFamily: 'var(--font-heading)' }}>
            {openJobs}
          </div>
          <span style={{ fontSize: '0.78125rem', color: 'var(--color-text-muted)', marginTop: '0.6rem', display: 'block' }}>
            Accepting candidate submissions
          </span>
        </div>

        {/* Total Candidates Evaluated */}
        <div className="career-stat-card" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '1.5rem', borderTop: '3px solid var(--color-coral)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
            <span style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Total Applicants
            </span>
            <div style={{ width: '38px', height: '38px', borderRadius: 'var(--radius-md)', background: 'rgba(255, 112, 88, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-coral)' }}>
              <UsersIcon width={18} height={18} />
            </div>
          </div>
          <div style={{ fontSize: '2.35rem', fontWeight: 900, color: 'var(--color-coral)', lineHeight: 1, letterSpacing: '-0.035em', fontFamily: 'var(--font-heading)' }}>
            {totalApplicants}
          </div>
          <span style={{ fontSize: '0.78125rem', color: 'var(--color-text-muted)', marginTop: '0.6rem', display: 'block' }}>
            Across all active job postings
          </span>
        </div>

        {/* Selected / Offers */}
        <div className="career-stat-card" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '1.5rem', borderTop: '3px solid #10B981' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
            <span style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Offers &amp; Selected
            </span>
            <div style={{ width: '38px', height: '38px', borderRadius: 'var(--radius-md)', background: '#D1FAE5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10B981' }}>
              <AwardIcon width={18} height={18} />
            </div>
          </div>
          <div style={{ fontSize: '2.35rem', fontWeight: 900, color: '#10B981', lineHeight: 1, letterSpacing: '-0.035em', fontFamily: 'var(--font-heading)' }}>
            {pipelineStats.selected}
          </div>
          <span style={{ fontSize: '0.78125rem', color: 'var(--color-text-muted)', marginTop: '0.6rem', display: 'block' }}>
            {pipelineStats.interview} in interview stage
          </span>
        </div>
      </div>

      {/* ── Pipeline Stage Distribution Visualizer ──────────────────── */}
      <div className="career-card" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '1.75rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem' }}>
          <div>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--color-primary-navy)', margin: 0, fontFamily: 'var(--font-heading)' }}>
              Recruitment Pipeline Velocity
            </h2>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', marginTop: '0.2rem' }}>
              Real-time candidate progression through hiring stages across all company vacancies.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-muted)' }}>
              Total Evaluated:
            </span>
            <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: 'var(--color-primary-navy)', background: 'rgba(23, 37, 84, 0.08)', padding: '0.2rem 0.65rem', borderRadius: 'var(--radius-full)' }}>
              {totalApplicants} Candidates
            </span>
          </div>
        </div>

        {totalApplicants === 0 ? (
          <div style={{ background: 'var(--color-canvas)', border: '1px dashed var(--color-border)', borderRadius: 'var(--radius-md)', padding: '2rem', textAlign: 'center' }}>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem', margin: 0 }}>
              No applicants received yet. Once candidates apply to your job listings, stage metrics and distribution will populate in real time.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Multi-segment Progress Bar */}
            <div style={{ width: '100%', height: '14px', borderRadius: 'var(--radius-full)', background: 'var(--color-stone)', overflow: 'hidden', display: 'flex' }}>
              {PIPELINE_STAGES.map((stage) => {
                const count = pipelineStats[stage.key] || 0;
                const pct = totalApplicants > 0 ? (count / totalApplicants) * 100 : 0;
                if (pct <= 0) return null;

                return (
                  <div
                    key={stage.key}
                    title={`${stage.label}: ${count} (${Math.round(pct)}%)`}
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      background: stage.color,
                      transition: 'width 0.4s ease',
                    }}
                  />
                );
              })}
            </div>

            {/* Stage Legend Chips */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem' }}>
              {PIPELINE_STAGES.map((stage) => {
                const count = pipelineStats[stage.key] || 0;
                const pct = totalApplicants > 0 ? Math.round((count / totalApplicants) * 100) : 0;

                return (
                  <div
                    key={stage.key}
                    style={{
                      background: stage.bg,
                      border: `1px solid ${stage.color}25`,
                      borderRadius: 'var(--radius-md)',
                      padding: '0.65rem 0.85rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.2rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: stage.color, display: 'inline-block' }} />
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-text-main)' }}>
                        {stage.label}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginTop: '0.15rem' }}>
                      <span style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-primary-navy)' }}>
                        {count}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>
                        {pct}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ── Quick Workflows Bar ─────────────────────────────────────── */}
      <div className="career-card" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem 1.75rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-primary-navy)' }}>
            Quick Operations:
          </span>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              onClick={() => navigate('/recruiter/jobs')}
              className="btn btn-secondary btn-sm"
            >
              <BriefcaseIcon width={14} height={14} />
              <span>Manage All Listings ({totalJobs})</span>
            </button>
            <button
              onClick={() => navigate('/recruiter/company')}
              className="btn btn-secondary btn-sm"
            >
              <BuildingIcon width={14} height={14} />
              <span>Company Profile &amp; Brand</span>
            </button>
          </div>
        </div>

        <button
          onClick={() => navigate('/recruiter/jobs/new')}
          className="btn btn-primary btn-sm"
        >
          <PlusIcon width={14} height={14} />
          <span>Post New Job</span>
        </button>
      </div>

      {/* ── Recent Job Listings Section ─────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--color-midnight)', margin: 0 }}>
              Recent Job Listings
            </h2>
            <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
              Top 5 requisitions by creation date
            </span>
          </div>

          {jobs.length > 0 && (
            <button
              onClick={() => navigate('/recruiter/jobs')}
              className="btn btn-ghost btn-sm"
              style={{ fontWeight: 600 }}
            >
              <span>View All ({totalJobs})</span>
              <ArrowRightIcon width={14} height={14} />
            </button>
          )}
        </div>

        {recentJobs.length === 0 ? (
          <div className="career-card" style={{ padding: '3.5rem 2rem', textAlign: 'center', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: 'var(--radius-md)', background: 'rgba(23, 37, 84, 0.08)', color: 'var(--color-primary-navy)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
              <BriefcaseIcon width={24} height={24} />
            </div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--color-primary-navy)', marginBottom: '0.4rem', fontFamily: 'var(--font-heading)' }}>
              No Active Job Listings
            </h3>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', maxWidth: '400px', margin: '0 auto 1.5rem', lineHeight: 1.6 }}>
              Create your first job posting to begin receiving ranked applicants with AI-calculated fit scores.
            </p>
            <button onClick={() => navigate('/recruiter/jobs/new')} className="btn btn-primary btn-sm">
              <PlusIcon width={14} height={14} />
              <span>Create First Job Listing</span>
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {recentJobs.map((job) => {
              const count = applicantCounts[job.id] || 0;
              return (
                <div
                  key={job.id}
                  style={{
                    padding: '1.25rem 1.5rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1rem',
                    flexWrap: 'wrap',
                    background: 'var(--color-surface)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-lg)',
                    boxShadow: 'var(--shadow-sm)',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', minWidth: '220px' }}>
                    <div
                      style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--color-primary-navy)',
                        color: 'var(--color-warm-ivory)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 800,
                        fontSize: '1rem',
                        flexShrink: 0,
                      }}
                    >
                      {job.title.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--color-primary-navy)', margin: 0, fontFamily: 'var(--font-heading)' }}>
                        {job.title}
                      </h3>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '0.15rem' }}>
                        <span>Posted {formatDate(job.created_at)}</span>
                        <span>•</span>
                        <span>{job.location || 'Remote'}</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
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

                    <span
                      style={{
                        fontSize: '0.8125rem',
                        fontWeight: 700,
                        color: count > 0 ? 'var(--color-primary-navy)' : 'var(--color-text-muted)',
                        background: count > 0 ? 'rgba(23, 37, 84, 0.08)' : 'var(--color-canvas)',
                        padding: '0.25rem 0.65rem',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--color-border)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                      }}
                    >
                      <UsersIcon width={13} height={13} />
                      <span>{count} Applicant{count !== 1 ? 's' : ''}</span>
                    </span>

                    <button
                      onClick={() => navigate(`/recruiter/jobs/${job.id}/applicants`)}
                      className="btn btn-secondary btn-sm"
                    >
                      <span>Review Pipeline</span>
                      <ArrowRightIcon width={12} height={12} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
