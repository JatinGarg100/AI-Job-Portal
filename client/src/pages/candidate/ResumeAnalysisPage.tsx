import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getActiveResume, getAnalysis, retryAnalysis } from '../../services/resume.service.js';
import { formatApiError } from '../../services/api.js';
import type { AtsBreakdown, Skill } from '../../types/index.js';
import {
  SparklesIcon,
  CheckIcon,
  AlertCircleIcon,
  RefreshCwIcon,
  FileTextIcon,
  ArrowRightIcon,
  TrendingUpIcon,
} from '../../components/icons/Icons.js';

interface ResumeInfo {
  file_name: string;
  score: number;
  scoreBreakdown: AtsBreakdown | null;
  detectedSkills: Skill[];
}

interface AnalysisState {
  status: 'pending' | 'complete' | 'unavailable' | 'no_resume' | 'error';
  strengths?: string[];
  weaknesses?: string[];
  suggestions?: string[];
  summary?: string;
  analysed_at?: string;
}

const BREAKDOWN_LABELS: { key: keyof AtsBreakdown; label: string; max: number }[] = [
  { key: 'contactInformation',   label: 'Contact Information',      max: 10 },
  { key: 'resumeStructure',      label: 'Resume Structure',         max: 15 },
  { key: 'skillsCoverage',       label: 'Skills Coverage',          max: 15 },
  { key: 'experienceContent',    label: 'Experience & Projects',    max: 15 },
  { key: 'achievements',         label: 'Quantified Achievements',  max: 10 },
  { key: 'education',            label: 'Education Credentials',    max: 10 },
  { key: 'keywordCompatibility', label: 'Keyword Compatibility',    max: 10 },
  { key: 'readability',          label: 'Readability Signals',      max: 10 },
  { key: 'lengthBalance',        label: 'Length & Content Balance', max:  5 },
];

function scoreColor(score: number, max: number): string {
  const pct = max > 0 ? score / max : 0;
  if (pct >= 0.75) return 'var(--color-teal)';
  if (pct >= 0.5)  return '#F59E0B'; // Amber
  return 'var(--color-coral)';
}

function formatAnalysedAt(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
    + ' at '
    + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export default function ResumeAnalysisPage() {
  const [loading, setLoading]             = useState(true);
  const [fetchError, setFetchError]       = useState<string | null>(null);
  const [resume, setResume]               = useState<ResumeInfo | null>(null);
  const [analysisState, setAnalysisState] = useState<AnalysisState | null>(null);
  const [requesting, setRequesting]       = useState(false);
  const [retryError, setRetryError]       = useState<string | null>(null);
  const [retryKey, setRetryKey]           = useState(0);

  useEffect(() => {
    setLoading(true);
    setFetchError(null);
    Promise.allSettled([getActiveResume(), getAnalysis()])
      .then(([resumeResult, analysisResult]) => {
        let hasData = false;
        let errorMessage: string | null = null;

        if (resumeResult.status === 'fulfilled' && resumeResult.value.success && resumeResult.value.data) {
          setResume({
            file_name:      resumeResult.value.data.resume.file_name,
            score:          resumeResult.value.data.resume.score,
            scoreBreakdown: resumeResult.value.data.resume.scoreBreakdown ?? null,
            detectedSkills: resumeResult.value.data.detectedSkills,
          });
          hasData = true;
        } else if (resumeResult.status === 'rejected') {
          errorMessage = formatApiError(resumeResult.reason, 'Failed to load resume details.');
        }

        if (analysisResult.status === 'fulfilled' && analysisResult.value.success && analysisResult.value.data) {
          setAnalysisState(analysisResult.value.data);
          hasData = true;
        } else if (analysisResult.status === 'rejected') {
          errorMessage = formatApiError(analysisResult.reason, 'Failed to load analysis diagnostics.');
        }

        // If both rejected or no resume data could be resolved and an error occurred:
        if (!hasData && (resumeResult.status === 'rejected' || analysisResult.status === 'rejected')) {
          setFetchError(errorMessage || 'Failed to load analysis data.');
        }
      })
      .catch((err) => {
        setFetchError(formatApiError(err, 'Failed to load analysis data.'));
      })
      .finally(() => setLoading(false));
  }, [retryKey]);

  useEffect(() => {
    if (analysisState?.status !== 'pending') return;

    let attempts = 0;
    const maxAttempts = 8;
    const intervalId = setInterval(async () => {
      attempts++;
      try {
        const res = await getAnalysis();
        if (res.success && res.data && res.data.status !== 'pending') {
          setAnalysisState(res.data);
          clearInterval(intervalId);
        }
      } catch {
        // Ignore transient poll error
      }
      if (attempts >= maxAttempts) {
        clearInterval(intervalId);
      }
    }, 3000);

    return () => clearInterval(intervalId);
  }, [analysisState?.status]);

  async function handleRefresh() {
    try {
      const res = await getAnalysis();
      if (res.success && res.data) {
        setAnalysisState(res.data);
      }
    } catch {
      // leave existing state intact on network error
    }
  }

  async function handleRetry() {
    setRequesting(true);
    setRetryError(null);
    try {
      const res = await retryAnalysis();
      if (res.success && res.data) {
        const { status } = res.data;
        if (status === 'complete') {
          setAnalysisState(res.data);
          setRetryError(null);
        } else if (status === 'error') {
          setAnalysisState({ status: 'error' });
          setRetryError('AI analysis could not be completed. The AI service may be temporarily unavailable or busy. Please try again.');
        } else if (status === 'unavailable') {
          setAnalysisState({ status: 'unavailable' });
        }
      } else {
        setAnalysisState({ status: 'error' });
        setRetryError(res.message ?? 'Failed to trigger AI analysis.');
      }
    } catch (err: unknown) {
      setAnalysisState({ status: 'error' });
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? (err instanceof Error ? err.message : 'AI analysis request failed.');
      setRetryError(msg);
    } finally {
      setRequesting(false);
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '5rem 1rem', gap: '1rem' }}>
        <span className="loading-spinner" aria-hidden="true" />
        <span style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', fontWeight: 500 }}>
          Loading ATS benchmarks and AI insights…
        </span>
      </div>
    );
  }

  if (fetchError) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '800px' }}>
        <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--color-primary-navy)', fontFamily: 'var(--font-heading)' }}>
          Resume Diagnostic Analysis
        </h1>
        <div style={{ padding: '1rem 1.25rem', background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: 'var(--radius-md)', color: '#991B1B', display: 'flex', alignItems: 'center', gap: '0.75rem' }} role="alert">
          <AlertCircleIcon width={18} height={18} />
          <span>{fetchError}</span>
        </div>
        <div>
          <button className="btn btn-secondary" onClick={() => setRetryKey((k) => k + 1)}>
            <RefreshCwIcon width={14} height={14} />
            <span>Try Again</span>
          </button>
        </div>
      </div>
    );
  }

  if (!resume || analysisState?.status === 'no_resume') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '720px' }}>
        <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--color-primary-navy)', fontFamily: 'var(--font-heading)' }}>
          Resume Diagnostic Analysis
        </h1>
        <div className="career-card" style={{ padding: '3.5rem 2rem', textAlign: 'center', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: 'var(--radius-md)', background: 'rgba(23, 37, 84, 0.05)', color: 'var(--color-primary-navy)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem' }}>
            <FileTextIcon width={28} height={28} />
          </div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-ink)', marginBottom: '0.45rem', fontFamily: 'var(--font-heading)' }}>
            No Active Resume Uploaded
          </h2>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9125rem', maxWidth: '420px', margin: '0 auto 1.75rem', lineHeight: 1.6 }}>
            Upload your PDF resume to unlock automated ATS diagnostics, skill extraction, and Gemini AI feedback.
          </p>
          <Link to="/candidate/resume" className="btn btn-primary" style={{ display: 'inline-flex' }}>
            <span>Upload Your Resume</span>
            <ArrowRightIcon width={14} height={14} />
          </Link>
        </div>
      </div>
    );
  }

  const score = resume.score ?? 0;
  const scoreCat = score >= 75 ? 'Ready to Apply' : score >= 50 ? 'Moderate Optimization Needed' : 'Action Required';
  const scoreColorHex = scoreColor(score, 100);

  // SVG Gauge calculations
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - score / 100);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {/* ── Page Header ────────────────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', background: 'rgba(32, 184, 165, 0.1)', color: 'var(--color-teal)', padding: '0.2rem 0.65rem', borderRadius: 'var(--radius-full)', border: '1px solid rgba(32, 184, 165, 0.25)' }}>
              Diagnostic Report
            </span>
            <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
              Document: <strong>{resume.file_name}</strong>
            </span>
          </div>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-primary-navy)', letterSpacing: '-0.03em', fontFamily: 'var(--font-heading)' }}>
            ATS Benchmark &amp; AI Analysis
          </h1>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.95rem', marginTop: '0.25rem' }}>
            Multi-dimensional evaluation of your resume formatting, keyword density, and qualitative impact.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <Link to="/candidate/resume" className="btn btn-secondary" style={{ padding: '0.5rem 1rem' }}>
            <span>Update Document</span>
          </Link>
        </div>
      </div>

      {/* ── ATS Score Hero Card ─────────────────────────────────────── */}
      <div className="career-card" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '2rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '2.5rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '2.5rem' }}>
          {/* Circular SVG Gauge */}
          <div style={{ position: 'relative', width: '136px', height: '136px', flexShrink: 0 }}>
            <svg width="136" height="136" viewBox="0 0 136 136" style={{ transform: 'rotate(-90deg)' }}>
              <circle
                cx="68"
                cy="68"
                r={radius}
                fill="none"
                stroke="var(--color-stone)"
                strokeWidth="11"
              />
              <circle
                cx="68"
                cy="68"
                r={radius}
                fill="none"
                stroke={scoreColorHex}
                strokeWidth="11"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(0.16, 1, 0.3, 1)' }}
              />
            </svg>
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ fontSize: '2.25rem', fontWeight: 900, color: 'var(--color-primary-navy)', lineHeight: 1, letterSpacing: '-0.03em', fontFamily: 'var(--font-heading)' }}>
                {score}
              </span>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-text-muted)', marginTop: '0.2rem' }}>
                / 100
              </span>
            </div>
          </div>

          {/* Metric Details */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.5rem' }}>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  padding: '0.25rem 0.75rem',
                  borderRadius: 'var(--radius-full)',
                  background: score >= 75 ? 'rgba(32, 184, 165, 0.12)' : score >= 50 ? 'rgba(245, 158, 11, 0.12)' : 'rgba(255, 112, 88, 0.12)',
                  color: scoreColorHex,
                  border: `1px solid ${score >= 75 ? 'rgba(32, 184, 165, 0.3)' : score >= 50 ? 'rgba(245, 158, 11, 0.3)' : 'rgba(255, 112, 88, 0.3)'}`,
                }}
              >
                &bull; {scoreCat}
              </span>
            </div>
            <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--color-primary-navy)', margin: '0 0 0.45rem', letterSpacing: '-0.025em', fontFamily: 'var(--font-heading)' }}>
              Applicant Tracking System (ATS) Simulation
            </h2>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.925rem', lineHeight: 1.6, maxWidth: '640px', margin: 0 }}>
              Your resume was screened against standard corporate ATS parser benchmarks. It evaluated structural formatting, keyword density, section balance, and quantifiable impact.
            </p>
          </div>
        </div>

        {/* ── 9-Category Score Breakdown ─────────────────────────────── */}
        {resume.scoreBreakdown && (
          <div style={{ marginBottom: '2rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--color-primary-navy)', marginBottom: '1rem', fontFamily: 'var(--font-heading)' }}>
              Nine-Category Dimensional Breakdown
            </h3>
            <div style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
                <tbody>
                  {BREAKDOWN_LABELS.map(({ key, label, max }, idx) => {
                    const val = resume.scoreBreakdown![key];
                    const color = scoreColor(val, max);

                    return (
                      <tr
                        key={key}
                        style={{
                          background: idx % 2 === 0 ? '#ffffff' : 'var(--color-canvas)',
                          borderBottom: idx !== BREAKDOWN_LABELS.length - 1 ? '1px solid var(--color-border)' : 'none',
                        }}
                      >
                        <td style={{ padding: '0.85rem 1.25rem', width: '45%', color: 'var(--color-primary-navy)', fontWeight: 600 }}>
                          {label}
                        </td>
                        <td style={{ padding: '0.85rem 1.25rem', width: '43%' }}>
                          <div style={{ background: 'var(--color-stone)', borderRadius: 'var(--radius-full)', height: '8px', overflow: 'hidden' }}>
                            <div
                              style={{
                                width: `${max > 0 ? (val / max) * 100 : 0}%`,
                                background: color,
                                height: '100%',
                                borderRadius: 'var(--radius-full)',
                                transition: 'width 0.5s ease',
                              }}
                            />
                          </div>
                        </td>
                        <td style={{ padding: '0.85rem 1.25rem', width: '12%', textAlign: 'right', fontWeight: 800, color: 'var(--color-ink)' }}>
                          {val} <span style={{ color: 'var(--color-text-muted)', fontWeight: 500 }}>/ {max}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── Detected Skills Cloud ─────────────────────────────────── */}
        {resume.detectedSkills.length > 0 && (
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--color-primary-navy)', marginBottom: '0.75rem', fontFamily: 'var(--font-heading)' }}>
              Detected Skills Cloud ({resume.detectedSkills.length})
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              {resume.detectedSkills.map((s) => (
                <span
                  key={s.id}
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    color: 'var(--color-primary-navy)',
                    background: 'var(--color-canvas)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '0.3rem 0.75rem',
                  }}
                >
                  {s.name}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Qualitative Gemini AI Diagnostics Card ─────────────────── */}
      <div className="career-card" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: 'var(--radius-md)',
                background: 'linear-gradient(135deg, var(--color-primary-navy) 0%, var(--color-coral) 100%)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(255, 112, 88, 0.25)',
              }}
            >
              <SparklesIcon width={20} height={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--color-primary-navy)', margin: 0, fontFamily: 'var(--font-heading)' }}>
                Gemini Qualitative Evaluation
              </h2>
              <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
                Powered by Google Gemini AI &bull; Semantic Critique &bull; Action Verbs &bull; Structural Feedback
              </span>
            </div>
          </div>

          {analysisState?.status === 'complete' && (
            <button
              onClick={handleRetry}
              disabled={requesting}
              className="btn btn-secondary btn-sm"
            >
              <RefreshCwIcon width={14} height={14} />
              <span>{requesting ? 'Re-analyzing…' : 'Re-run AI Analysis'}</span>
            </button>
          )}
        </div>

        {/* COMPLETE STATE */}
        {analysisState?.status === 'complete' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {/* Key Strengths */}
            <div
              style={{
                background: 'rgba(32, 184, 165, 0.06)',
                border: '1px solid rgba(32, 184, 165, 0.25)',
                borderLeft: '4px solid var(--color-teal)',
                borderRadius: 'var(--radius-md)',
                padding: '1.35rem 1.5rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem', color: '#0D766E', fontWeight: 800, fontSize: '0.95rem' }}>
                <CheckIcon width={18} height={18} />
                <span>Key Candidate Strengths</span>
              </div>
              <ul style={{ margin: 0, paddingLeft: '1.25rem', color: 'var(--color-text-main)' }}>
                {(analysisState.strengths ?? []).map((s, i) => (
                  <li key={i} style={{ fontSize: '0.875rem', lineHeight: 1.6, marginBottom: '0.35rem' }}>{s}</li>
                ))}
              </ul>
            </div>

            {/* Areas for Improvement */}
            <div
              style={{
                background: 'rgba(245, 158, 11, 0.06)',
                border: '1px solid rgba(245, 158, 11, 0.25)',
                borderLeft: '4px solid #F59E0B',
                borderRadius: 'var(--radius-md)',
                padding: '1.35rem 1.5rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem', color: '#B45309', fontWeight: 800, fontSize: '0.95rem' }}>
                <AlertCircleIcon width={18} height={18} />
                <span>Areas for Improvement &amp; Potential Flags</span>
              </div>
              <ul style={{ margin: 0, paddingLeft: '1.25rem', color: 'var(--color-text-main)' }}>
                {(analysisState.weaknesses ?? []).map((w, i) => (
                  <li key={i} style={{ fontSize: '0.875rem', lineHeight: 1.6, marginBottom: '0.35rem' }}>{w}</li>
                ))}
              </ul>
            </div>

            {/* Actionable Suggestions */}
            <div
              style={{
                background: 'rgba(255, 112, 88, 0.05)',
                border: '1px solid rgba(255, 112, 88, 0.2)',
                borderLeft: '4px solid var(--color-coral)',
                borderRadius: 'var(--radius-md)',
                padding: '1.35rem 1.5rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem', color: '#C2410C', fontWeight: 800, fontSize: '0.95rem' }}>
                <SparklesIcon width={18} height={18} />
                <span>Actionable Recommendations &amp; Phrasing Enhancements</span>
              </div>
              <ul style={{ margin: 0, paddingLeft: '1.25rem', color: 'var(--color-text-main)' }}>
                {(analysisState.suggestions ?? []).map((s, i) => (
                  <li key={i} style={{ fontSize: '0.875rem', lineHeight: 1.6, marginBottom: '0.35rem' }}>{s}</li>
                ))}
              </ul>
            </div>

            {/* Executive Summary */}
            <div
              style={{
                background: 'var(--color-canvas)',
                border: '1px solid var(--color-border)',
                borderLeft: '4px solid var(--color-primary-navy)',
                borderRadius: 'var(--radius-md)',
                padding: '1.35rem 1.5rem',
              }}
            >
              <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--color-primary-navy)', marginBottom: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.45rem', fontFamily: 'var(--font-heading)' }}>
                <TrendingUpIcon width={16} height={16} style={{ color: 'var(--color-coral)' }} />
                <span>Executive Assessment Summary</span>
              </h4>
              <p style={{ fontSize: '0.875rem', lineHeight: 1.7, color: 'var(--color-text-muted)', margin: 0 }}>
                {analysisState.summary}
              </p>
            </div>

            {analysisState.analysed_at && (
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', textAlign: 'right' }}>
                Completed {formatAnalysedAt(analysisState.analysed_at)}
              </div>
            )}
          </div>
        )}

        {/* PENDING STATE */}
        {analysisState?.status === 'pending' && (
          <div style={{ background: 'var(--color-canvas)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '2.5rem 1.5rem', textAlign: 'center' }}>
            <span className="loading-spinner" aria-hidden="true" style={{ width: '32px', height: '32px', borderWidth: '3px', marginBottom: '1.25rem', display: 'inline-block' }} />
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-primary-navy)', marginBottom: '0.4rem', fontFamily: 'var(--font-heading)' }}>
              Gemini AI is analyzing your resume…
            </h3>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem', maxWidth: '500px', margin: '0 auto 1.75rem', lineHeight: 1.55 }}>
              Your ATS score and detected skills are already compiled above. Detailed qualitative strengths, weaknesses, and suggestions will appear in a few moments.
            </p>
            <div style={{ display: 'flex', gap: '0.85rem', justifyContent: 'center' }}>
              <button className="btn btn-secondary" onClick={handleRefresh}>
                <span>Check Status</span>
              </button>
              <button className="btn btn-primary" disabled={requesting} onClick={handleRetry}>
                <span>{requesting ? 'Requesting…' : 'Force Analysis Request'}</span>
              </button>
            </div>
          </div>
        )}

        {/* ERROR STATE */}
        {analysisState?.status === 'error' && (
          <div>
            <div style={{ padding: '1rem 1.25rem', background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: 'var(--radius-md)', color: '#991B1B', display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }} role="alert">
              <AlertCircleIcon width={18} height={18} />
              <span>
                {retryError ?? 'The AI analysis service encountered a temporary error. Your ATS Readiness Score and detected skills remain completely accurate and operational above.'}
              </span>
            </div>
            <button className="btn btn-primary" disabled={requesting} onClick={handleRetry}>
              {requesting ? (
                <>
                  <span className="loading-spinner" style={{ width: 14, height: 14 }} />
                  <span>Connecting to Gemini…</span>
                </>
              ) : (
                <>
                  <span>Retry AI Analysis</span>
                  <RefreshCwIcon width={14} height={14} />
                </>
              )}
            </button>
          </div>
        )}

        {/* UNAVAILABLE STATE */}
        {analysisState?.status === 'unavailable' && (
          <div style={{ background: 'var(--color-canvas)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '1.25rem' }}>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-primary-navy)', marginBottom: '0.25rem' }}>
              AI Qualitative Diagnostics Not Available
            </div>
            <p style={{ margin: 0, fontSize: '0.8125rem', color: 'var(--color-text-muted)', lineHeight: 1.5 }}>
              The Gemini API is not configured on this environment. Algorithmic ATS scoring and skill extraction above are active.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
