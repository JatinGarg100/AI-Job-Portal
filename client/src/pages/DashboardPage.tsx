import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';
import { getActiveResume } from '../services/resume.service.js';
import { getMyApplications, getSavedJobs, type SavedJob } from '../services/application.service.js';
import { searchJobs } from '../services/job.service.js';
import type { Application, Job, Skill, AtsBreakdown } from '../types/index.js';
import {
  SparklesIcon,
  SearchIcon,
  FileTextIcon,
  BookmarkIcon,
  UserIcon,
  CheckIcon,
  ArrowRightIcon,
  TargetIcon,
} from '../components/icons/Icons.js';

interface ActiveResumeData {
  file_name: string;
  score: number;
  scoreBreakdown?: AtsBreakdown | null;
  detectedSkills: Skill[];
  uploaded_at: string;
}

const CANDIDATE_ACTIONS = [
  {
    to: '/jobs',
    label: 'Browse Job Board',
    actionText: 'Search Roles',
    icon: <SearchIcon width={20} height={20} />,
    description: 'Explore verified vacancies with personalized match percentages.',
    badge: 'Live Listings',
    primary: true,
  },
  {
    to: '/candidate/analysis',
    label: 'AI Resume Diagnostics',
    actionText: 'View Analysis',
    icon: <SparklesIcon width={20} height={20} />,
    description: 'Benchmark your resume against enterprise ATS algorithms.',
    badge: 'Gemini AI',
    primary: false,
  },
  {
    to: '/applications',
    label: 'My Applications',
    actionText: 'View Pipeline',
    icon: <FileTextIcon width={20} height={20} />,
    description: 'Track stage transitions from applied to reviewed and interviewed.',
    badge: 'Pipeline',
    primary: false,
  },
  {
    to: '/saved-jobs',
    label: 'Saved Bookmarks',
    actionText: 'Open Saved',
    icon: <BookmarkIcon width={20} height={20} />,
    description: 'Review shortlisted positions bookmarked for future application.',
    badge: 'Shortlist',
    primary: false,
  },
  {
    to: '/candidate/resume',
    label: 'Resume Document',
    actionText: 'Manage Resume',
    icon: <FileTextIcon width={20} height={20} />,
    description: 'Upload or replace your active PDF resume document for ATS parsing.',
    badge: 'PDF Document',
    primary: false,
  },
  {
    to: '/candidate/profile',
    label: 'Candidate Profile',
    actionText: 'Edit Profile',
    icon: <UserIcon width={20} height={20} />,
    description: 'Maintain your contact details, education, and years of experience.',
    badge: 'Profile Info',
    primary: false,
  },
];

const STATUS_LABEL: Record<string, string> = {
  applied: 'Applied',
  under_review: 'Under Review',
  shortlisted: 'Shortlisted',
  interview: 'Interview Stage',
  selected: 'Selected / Offer',
  rejected: 'Not Selected',
  withdrawn: 'Withdrawn',
};

function scoreColor(score: number): string {
  if (score >= 75) return 'var(--color-teal)';
  if (score >= 50) return 'var(--color-warning)';
  return 'var(--color-danger)';
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [activeResume, setActiveResume]       = useState<ActiveResumeData | null>(null);
  const [applications, setApplications]       = useState<Application[]>([]);
  const [savedJobs, setSavedJobs]             = useState<SavedJob[]>([]);
  const [recommendedJobs, setRecommendedJobs] = useState<Job[]>([]);
  const [loading, setLoading]                 = useState(true);

  useEffect(() => {
    if (user?.role === 'recruiter') {
      navigate('/recruiter/dashboard', { replace: true });
      return;
    }

    let isMounted = true;
    setLoading(true);

    Promise.all([
      getActiveResume().catch(() => ({ success: false, data: null })),
      getMyApplications().catch(() => ({ success: false, data: [] })),
      getSavedJobs().catch(() => ({ success: false, data: [] })),
      searchJobs({ limit: 3 }).catch(() => ({ success: false, data: { jobs: [] } })),
    ])
      .then(([resumeRes, appRes, savedRes, jobRes]) => {
        if (!isMounted) return;

        if (resumeRes.success && resumeRes.data) {
          setActiveResume({
            file_name: resumeRes.data.resume.file_name,
            score: resumeRes.data.resume.score,
            scoreBreakdown: resumeRes.data.resume.scoreBreakdown,
            detectedSkills: resumeRes.data.detectedSkills || [],
            uploaded_at: resumeRes.data.resume.uploaded_at,
          });
        }

        if (appRes.success && appRes.data) {
          setApplications(appRes.data);
        }

        if (savedRes.success && savedRes.data) {
          setSavedJobs(savedRes.data);
        }

        if (jobRes.success && jobRes.data?.jobs) {
          setRecommendedJobs(jobRes.data.jobs);
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [user, navigate]);

  if (user?.role === 'recruiter') {
    return null;
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '5rem 1rem', gap: '1rem' }}>
        <span className="loading-spinner" aria-hidden="true" />
        <span style={{ color: 'var(--color-secondary-text)', fontSize: '0.9rem', fontWeight: 500 }}>
          Loading candidate workspace…
        </span>
      </div>
    );
  }

  const displayName = user?.email ? user.email.split('@')[0] : 'Candidate';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {/* ── Welcome Header Card ─────────────────────────────────────── */}
      <div
        style={{
          background: 'var(--color-surface-white)',
          border: '1px solid var(--color-soft-stone)',
          borderRadius: 'var(--radius-xl)',
          padding: '2.25rem 2.5rem',
          boxShadow: 'var(--shadow-card)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1.5rem',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.45rem' }}>
            <span
              style={{
                fontSize: '0.75rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                background: 'var(--color-coral-light)',
                color: 'var(--color-coral-dark)',
                padding: '0.22rem 0.65rem',
                borderRadius: 'var(--radius-full)',
                border: '1px solid var(--color-coral-border)',
              }}
            >
              Candidate Command Center
            </span>
            <span style={{ fontSize: '0.8125rem', color: 'var(--color-secondary-text)' }}>
              &bull; Account: {user?.email}
            </span>
          </div>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-ink-navy)', letterSpacing: '-0.035em' }}>
            Welcome back, {displayName}
          </h1>
          <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.95rem', marginTop: '0.35rem', maxWidth: '640px' }}>
            Track your job applications, monitor ATS readiness with Google Gemini diagnostics, and apply to matched engineering roles.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            onClick={() => navigate('/jobs')}
            className="btn btn-primary btn-lg"
          >
            <span>Explore Jobs</span>
            <ArrowRightIcon width={16} height={16} />
          </button>
        </div>
      </div>

      {/* ── Real KPI Statistics Cards ───────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
        {/* ATS Score KPI */}
        <div className="stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--color-secondary-text)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              ATS Readiness
            </span>
            <div style={{ width: '32px', height: '32px', borderRadius: 'var(--radius-sm)', background: 'var(--color-teal-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-teal)' }}>
              <FileTextIcon width={16} height={16} />
            </div>
          </div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, color: activeResume ? scoreColor(activeResume.score) : 'var(--color-text-subtle)', lineHeight: 1, letterSpacing: '-0.03em' }}>
            {activeResume ? activeResume.score : '—'}
            {activeResume && <span style={{ fontSize: '1rem', fontWeight: 500, color: 'var(--color-secondary-text)' }}>/100</span>}
          </div>
          <span style={{ fontSize: '0.78125rem', color: 'var(--color-secondary-text)', marginTop: '0.45rem', display: 'block' }}>
            {activeResume ? 'Calculated ATS Benchmark' : 'No resume uploaded yet'}
          </span>
        </div>

        {/* Active Applications KPI */}
        <div className="stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--color-secondary-text)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Applications
            </span>
            <div style={{ width: '32px', height: '32px', borderRadius: 'var(--radius-sm)', background: 'var(--color-coral-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-coral)' }}>
              <CheckIcon width={16} height={16} />
            </div>
          </div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, color: 'var(--color-ink-navy)', lineHeight: 1, letterSpacing: '-0.03em' }}>
            {applications.length}
          </div>
          <span style={{ fontSize: '0.78125rem', color: 'var(--color-secondary-text)', marginTop: '0.45rem', display: 'block' }}>
            {applications.length === 1 ? '1 active pipeline' : `${applications.length} active pipelines`}
          </span>
        </div>

        {/* Saved Bookmarks KPI */}
        <div className="stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--color-secondary-text)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Saved Bookmarks
            </span>
            <div style={{ width: '32px', height: '32px', borderRadius: 'var(--radius-sm)', background: 'var(--color-surface-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-ink-navy)' }}>
              <BookmarkIcon width={16} height={16} />
            </div>
          </div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, color: 'var(--color-ink-navy)', lineHeight: 1, letterSpacing: '-0.03em' }}>
            {savedJobs.length}
          </div>
          <span style={{ fontSize: '0.78125rem', color: 'var(--color-secondary-text)', marginTop: '0.45rem', display: 'block' }}>
            Saved for review
          </span>
        </div>

        {/* Skills Detected KPI */}
        <div className="stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--color-secondary-text)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Extracted Skills
            </span>
            <div style={{ width: '32px', height: '32px', borderRadius: 'var(--radius-sm)', background: 'var(--color-teal-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-teal)' }}>
              <TargetIcon width={16} height={16} />
            </div>
          </div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, color: 'var(--color-teal)', lineHeight: 1, letterSpacing: '-0.03em' }}>
            {activeResume?.detectedSkills?.length || 0}
          </div>
          <span style={{ fontSize: '0.78125rem', color: 'var(--color-secondary-text)', marginTop: '0.45rem', display: 'block' }}>
            Technical competencies detected
          </span>
        </div>
      </div>

      {/* ── Two-Column Operational Canvas ───────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: '1.75rem', alignItems: 'start' }}>
        {/* Left Column: Resume Health & ATS Diagnostic Card */}
        <div
          style={{
            background: 'var(--color-surface-white)',
            border: '1px solid var(--color-soft-stone)',
            borderRadius: 'var(--radius-xl)',
            padding: '2rem',
            boxShadow: 'var(--shadow-card)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.5rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-ink-navy)', margin: 0 }}>
                Active Resume Health
              </h2>
              <span style={{ fontSize: '0.8125rem', color: 'var(--color-secondary-text)' }}>
                {activeResume ? activeResume.file_name : 'No active resume on file'}
              </span>
            </div>
            {activeResume && (
              <span
                style={{
                  fontSize: '0.725rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  background: activeResume.score >= 70 ? 'var(--color-teal-light)' : 'var(--color-warning-bg)',
                  color: activeResume.score >= 70 ? 'var(--color-teal-dark)' : 'var(--color-warning-text)',
                  border: `1px solid ${activeResume.score >= 70 ? 'var(--color-teal-border)' : 'var(--color-warning-border)'}`,
                  padding: '0.2rem 0.65rem',
                  borderRadius: 'var(--radius-full)',
                }}
              >
                {activeResume.score >= 70 ? 'ATS Optimized' : 'Needs Optimization'}
              </span>
            )}
          </div>

          {activeResume ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '2rem', flexWrap: 'wrap' }}>
              {/* Circular SVG Gauge */}
              <div className="ats-gauge-wrapper" style={{ width: 100, height: 100 }}>
                <svg width="100" height="100" className="ats-gauge-svg">
                  <circle cx="50" cy="50" r="40" strokeWidth="8" fill="none" className="ats-gauge-bg" />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    strokeWidth="8"
                    fill="none"
                    className="ats-gauge-fill"
                    stroke={scoreColor(activeResume.score)}
                    strokeDasharray={2 * Math.PI * 40}
                    strokeDashoffset={2 * Math.PI * 40 * (1 - Math.min(100, Math.max(0, activeResume.score)) / 100)}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="ats-gauge-text">
                  <span style={{ fontSize: '1.45rem', fontWeight: 800, color: scoreColor(activeResume.score) }}>
                    {activeResume.score}
                  </span>
                  <span style={{ fontSize: '0.65rem', color: 'var(--color-secondary-text)', fontWeight: 600 }}>/ 100</span>
                </div>
              </div>

              {/* Quick details */}
              <div style={{ flex: 1, minWidth: '180px', display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.85rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--color-soft-stone)', paddingBottom: '0.35rem' }}>
                  <span style={{ color: 'var(--color-secondary-text)' }}>Uploaded:</span>
                  <span style={{ fontWeight: 600, color: 'var(--color-ink-navy)' }}>{formatDate(activeResume.uploaded_at)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--color-soft-stone)', paddingBottom: '0.35rem' }}>
                  <span style={{ color: 'var(--color-secondary-text)' }}>Skills detected:</span>
                  <span style={{ fontWeight: 600, color: 'var(--color-teal)' }}>{activeResume.detectedSkills.length} competencies</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--color-secondary-text)' }}>Diagnostics:</span>
                  <span style={{ fontWeight: 600, color: 'var(--color-teal)' }}>Gemini AI Available</span>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '1.75rem', background: 'var(--color-warm-ivory)', borderRadius: 'var(--radius-lg)', border: '1px dashed var(--color-soft-stone)' }}>
              <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.875rem', marginBottom: '1rem' }}>
                Upload your PDF resume to calculate your baseline ATS score and unlock semantic analysis.
              </p>
              <button onClick={() => navigate('/candidate/resume')} className="btn btn-primary btn-sm">
                <span>Upload Resume Now</span>
                <ArrowRightIcon width={14} height={14} />
              </button>
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.75rem', marginTop: 'auto', paddingTop: '0.75rem', borderTop: '1px solid var(--color-soft-stone)' }}>
            <button
              onClick={() => navigate('/candidate/analysis')}
              className="btn btn-teal"
              style={{ flex: 1, justifyContent: 'center' }}
            >
              <SparklesIcon width={15} height={15} />
              <span>Full AI Diagnostics</span>
            </button>
            <button
              onClick={() => navigate('/candidate/resume')}
              className="btn btn-secondary"
              style={{ padding: '0.5rem 0.95rem' }}
            >
              Update PDF
            </button>
          </div>
        </div>

        {/* Right Column: Recent Applications Pipeline */}
        <div
          style={{
            background: 'var(--color-surface-white)',
            border: '1px solid var(--color-soft-stone)',
            borderRadius: 'var(--radius-xl)',
            padding: '2rem',
            boxShadow: 'var(--shadow-card)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.25rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-ink-navy)', margin: 0 }}>
              Recent Applications
            </h2>
            <Link to="/applications" className="btn btn-ghost btn-sm" style={{ fontWeight: 600 }}>
              <span>View All ({applications.length})</span>
              <ArrowRightIcon width={14} height={14} />
            </Link>
          </div>

          {applications.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2.5rem 1rem', background: 'var(--color-warm-ivory)', borderRadius: 'var(--radius-lg)', border: '1px dashed var(--color-soft-stone)' }}>
              <div style={{ width: '42px', height: '42px', borderRadius: '50%', background: '#FFFFFF', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-coral)', marginBottom: '0.75rem', border: '1px solid var(--color-soft-stone)' }}>
                <FileTextIcon width={20} height={20} />
              </div>
              <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.875rem', margin: '0 0 1rem' }}>
                You haven&apos;t submitted any job applications yet.
              </p>
              <button onClick={() => navigate('/jobs')} className="btn btn-primary btn-sm">
                <span>Explore Open Jobs</span>
                <ArrowRightIcon width={14} height={14} />
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {applications.slice(0, 3).map((app) => (
                <div
                  key={app.id}
                  className="saas-interactive-card"
                  style={{
                    padding: '1rem 1.25rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.75rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--color-ink-navy)' }}>
                      {app.job_title ?? 'Open Position'}
                    </div>
                    <div style={{ fontSize: '0.8125rem', color: 'var(--color-secondary-text)', marginTop: '0.15rem' }}>
                      {app.company_name} &middot; Applied {formatDate(app.applied_at)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <span className={`status-pill status-pill--${app.status}`}>
                      &bull; {STATUS_LABEL[app.status] ?? app.status}
                    </span>
                    <button
                      onClick={() => navigate(`/jobs/${app.job_id}`)}
                      className="btn btn-secondary btn-sm"
                    >
                      Details
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Recommended Open Opportunities ─────────────────────────── */}
      {recommendedJobs.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-ink-navy)', margin: 0 }}>
                Live Opportunities Matching Your Profile
              </h2>
              <span style={{ fontSize: '0.8125rem', color: 'var(--color-secondary-text)' }}>
                Open engineering and technology roles available now
              </span>
            </div>
            <Link to="/jobs" className="btn btn-ghost btn-sm" style={{ fontWeight: 600 }}>
              <span>Browse All Jobs</span>
              <ArrowRightIcon width={14} height={14} />
            </Link>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
            {recommendedJobs.map((job) => {
              const initial = job.company_name ? job.company_name.charAt(0).toUpperCase() : 'C';
              return (
                <div
                  key={job.id}
                  className="saas-interactive-card"
                  style={{
                    padding: '1.5rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem' }}>
                    <div
                      style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--color-deep-navy)',
                        color: 'var(--color-coral)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 800,
                        fontSize: '1.1rem',
                        flexShrink: 0,
                      }}
                    >
                      {initial}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-ink-navy)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {job.title}
                      </h3>
                      <div style={{ fontSize: '0.8125rem', color: 'var(--color-secondary-text)', fontWeight: 600, marginTop: '0.15rem' }}>
                        {job.company_name}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.78125rem', color: 'var(--color-secondary-text)' }}>
                    {job.location && <span>{job.location}</span>}
                    {job.job_type && (
                      <span className={`job-type-badge job-type-badge--${job.job_type}`}>
                        {job.job_type}
                      </span>
                    )}
                    {job.salary_range && (
                      <span style={{ fontWeight: 600, color: 'var(--color-coral-dark)' }}>
                        {job.salary_range}
                      </span>
                    )}
                  </div>

                  <div style={{ marginTop: 'auto', paddingTop: '0.75rem', borderTop: '1px solid var(--color-soft-stone)', display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      onClick={() => navigate(`/jobs/${job.id}`)}
                      className="btn btn-primary btn-sm"
                    >
                      <span>View Role</span>
                      <ArrowRightIcon width={14} height={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Quick Operations Grid ─────────────────────────────────────── */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-ink-navy)' }}>
            Candidate Workflows
          </h2>
          <span style={{ fontSize: '0.8125rem', color: 'var(--color-secondary-text)' }}>
            Direct Shortcuts
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
            gap: '1.25rem',
          }}
        >
          {CANDIDATE_ACTIONS.map(({ to, label, actionText, icon, description, badge, primary }) => (
            <div
              key={to}
              className="saas-interactive-card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem',
                padding: '1.75rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div
                  style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: 'var(--radius-md)',
                    background: primary ? 'var(--color-coral-light)' : 'var(--color-warm-ivory)',
                    color: primary ? 'var(--color-coral)' : 'var(--color-deep-navy)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '1px solid var(--color-soft-stone)',
                  }}
                >
                  {icon}
                </div>
                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: 'var(--color-secondary-text)',
                    background: 'var(--color-warm-ivory)',
                    padding: '0.18rem 0.55rem',
                    borderRadius: 'var(--radius-xs)',
                    border: '1px solid var(--color-soft-stone)',
                  }}
                >
                  {badge}
                </span>
              </div>

              <div>
                <h3 style={{ fontSize: '1.08rem', fontWeight: 700, color: 'var(--color-ink-navy)', marginBottom: '0.35rem' }}>
                  {label}
                </h3>
                <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.875rem', lineHeight: 1.55, margin: 0, minHeight: '42px' }}>
                  {description}
                </p>
              </div>

              <button
                onClick={() => navigate(to)}
                className={primary ? 'btn btn-primary' : 'btn btn-secondary'}
                style={{ width: '100%', justifyContent: 'center', marginTop: 'auto' }}
              >
                <span>{actionText}</span>
                <ArrowRightIcon width={14} height={14} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
