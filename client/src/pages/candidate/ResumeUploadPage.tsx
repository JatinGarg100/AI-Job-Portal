import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { getActiveResume, uploadResume } from '../../services/resume.service.js';
import { formatApiError } from '../../services/api.js';
import type { Skill } from '../../types/index.js';
import {
  FileTextIcon,
  UploadCloudIcon,
  CheckIcon,
  AlertCircleIcon,
  SparklesIcon,
  ArrowRightIcon,
} from '../../components/icons/Icons.js';

interface ResumeInfo {
  file_name: string;
  score: number;
  detectedSkills: Skill[];
  analysisStatus?: 'pending' | 'unavailable';
}

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

function scoreColor(score: number, max: number): string {
  const pct = max > 0 ? score / max : 0;
  if (pct >= 0.75) return 'var(--color-teal)';
  if (pct >= 0.5) return 'var(--color-warning)';
  return 'var(--color-danger)';
}

export default function ResumeUploadPage() {
  const [loading, setLoading]             = useState(true);
  const [resume, setResume]               = useState<ResumeInfo | null>(null);
  const [fetchError, setFetchError]       = useState<string | null>(null);

  const [selectedFile, setSelectedFile]   = useState<File | null>(null);
  const [fileError, setFileError]         = useState<string | null>(null);
  const [uploading, setUploading]         = useState(false);
  const [uploadError, setUploadError]     = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getActiveResume()
      .then((res) => {
        if (res.success && res.data) {
          setResume({
            file_name: res.data.resume.file_name,
            score: res.data.resume.score,
            detectedSkills: res.data.detectedSkills,
          });
        }
      })
      .catch((err) => {
        setFetchError(formatApiError(err, 'Failed to load resume information.'));
      })
      .finally(() => setLoading(false));
  }, []);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setFileError(null);
    setUploadError(null);
    setUploadSuccess(false);
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.type !== 'application/pdf') {
      setFileError('Only PDF files are supported. Please select a .pdf document.');
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setFileError('File size exceeds the 5 MB limit.');
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setFileError(null);
    setUploadError(null);
    setUploadSuccess(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    if (!file) return;

    if (file.type !== 'application/pdf') {
      setFileError('Only PDF files are supported. Please select a .pdf document.');
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setFileError('File size exceeds the 5 MB limit.');
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  }

  async function handleUpload() {
    if (!selectedFile) return;
    setUploading(true);
    setUploadError(null);
    setUploadSuccess(false);

    try {
      const res = await uploadResume(selectedFile);
      if (res.success && res.data) {
        setResume({
          file_name: res.data.resume.file_name,
          score: res.data.resume.score,
          detectedSkills: res.data.detectedSkills,
          analysisStatus: res.data.analysisStatus,
        });
        setUploadSuccess(true);
        setSelectedFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
      } else {
        setUploadError(res.message ?? 'Upload failed. Please try again.');
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? 'An unexpected error occurred during upload.';
      setUploadError(msg);
    } finally {
      setUploading(false);
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '5rem 1rem', gap: '1rem' }}>
        <span className="loading-spinner" aria-hidden="true" />
        <span style={{ color: 'var(--color-secondary-text)', fontSize: '0.9rem', fontWeight: 500 }}>Loading resume data…</span>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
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
            Document Intelligence
          </span>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-ink-navy)', letterSpacing: '-0.035em' }}>
            Resume Management
          </h1>
          <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.925rem', marginTop: '0.25rem' }}>
            Upload your PDF resume to automatically calculate your ATS readiness score and extract candidate skills.
          </p>
        </div>
        {resume && (
          <Link to="/candidate/analysis" className="btn btn-teal" style={{ padding: '0.55rem 1.15rem' }}>
            <SparklesIcon width={15} height={15} />
            <span>View Full AI Diagnostics</span>
            <ArrowRightIcon width={14} height={14} />
          </Link>
        )}
      </div>

      {fetchError && (
        <div className="auth-alert-error" role="alert">
          <AlertCircleIcon width={18} height={18} />
          <span>{fetchError}</span>
        </div>
      )}

      {/* ── Active Resume Status Card ───────────────────────────────── */}
      {resume && (
        <div className="saas-card" style={{ padding: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1.25rem', marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--color-deep-navy)',
                  color: 'var(--color-coral)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  boxShadow: '0 4px 10px rgba(23, 37, 84, 0.25)',
                }}
              >
                <FileTextIcon width={24} height={24} />
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--color-secondary-text)', letterSpacing: '0.05em' }}>
                  Active Primary Resume
                </span>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-ink-navy)' }}>
                  {resume.file_name}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--color-secondary-text)', letterSpacing: '0.05em' }}>
                  ATS Score
                </span>
                <div style={{ fontSize: '1.85rem', fontWeight: 800, color: scoreColor(resume.score, 100), lineHeight: 1, marginTop: '0.15rem' }}>
                  {resume.score}<span style={{ fontSize: '1rem', fontWeight: 500, color: 'var(--color-secondary-text)' }}>/100</span>
                </div>
              </div>

              {/* Circular SVG mini gauge */}
              <div className="ats-gauge-wrapper" style={{ width: 60, height: 60 }}>
                <svg width="60" height="60" className="ats-gauge-svg">
                  <circle cx="30" cy="30" r="24" strokeWidth="5" fill="none" className="ats-gauge-bg" />
                  <circle
                    cx="30"
                    cy="30"
                    r="24"
                    strokeWidth="5"
                    fill="none"
                    className="ats-gauge-fill"
                    stroke={scoreColor(resume.score, 100)}
                    strokeDasharray={2 * Math.PI * 24}
                    strokeDashoffset={2 * Math.PI * 24 * (1 - Math.min(100, Math.max(0, resume.score)) / 100)}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="ats-gauge-text">
                  <span style={{ fontSize: '0.95rem', fontWeight: 800, color: scoreColor(resume.score, 100) }}>
                    {resume.score}%
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Score progress bar */}
          <div style={{ marginBottom: '1.5rem' }}>
            <div style={{ background: 'var(--color-soft-stone)', borderRadius: 'var(--radius-full)', height: '8px', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${resume.score}%`,
                  background: scoreColor(resume.score, 100),
                  height: '100%',
                  borderRadius: 'var(--radius-full)',
                  transition: 'width 0.6s cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              />
            </div>
          </div>

          {/* Detected Skills */}
          {resume.detectedSkills.length > 0 && (
            <div style={{ marginBottom: '1rem' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--color-secondary-text)', letterSpacing: '0.05em', marginBottom: '0.6rem' }}>
                Extracted Competencies ({resume.detectedSkills.length})
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                {resume.detectedSkills.map((s) => (
                  <span
                    key={s.id}
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      color: 'var(--color-ink-navy)',
                      background: 'var(--color-warm-ivory)',
                      border: '1px solid var(--color-soft-stone)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '0.25rem 0.65rem',
                    }}
                  >
                    {s.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {resume.analysisStatus === 'pending' && (
            <div style={{ marginTop: '1.25rem', background: 'var(--color-teal-light)', border: '1px solid var(--color-teal-border)', borderRadius: 'var(--radius-md)', padding: '0.85rem 1.15rem', display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.875rem', color: 'var(--color-teal-dark)' }}>
              <SparklesIcon width={18} height={18} />
              <span>
                AI qualitative evaluation is processing.{' '}
                <Link to="/candidate/analysis" style={{ fontWeight: 700, textDecoration: 'underline' }}>
                  Visit Resume Analysis
                </Link>{' '}
                to monitor live status.
              </span>
            </div>
          )}
          {resume.analysisStatus === 'unavailable' && (
            <div style={{ marginTop: '1.25rem', background: 'var(--color-warm-ivory)', border: '1px solid var(--color-soft-stone)', borderRadius: 'var(--radius-md)', padding: '0.85rem 1.15rem', fontSize: '0.8125rem', color: 'var(--color-secondary-text)' }}>
              AI qualitative analysis is not configured on this server.
            </div>
          )}
        </div>
      )}

      {/* ── Upload & Replace Section ────────────────────────────────── */}
      <div className="saas-card" style={{ padding: '2rem' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-ink-navy)', marginBottom: '0.35rem' }}>
          {resume ? 'Replace Resume Document' : 'Upload Primary Resume'}
        </h2>
        <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
          Uploading a new PDF immediately recalculates your ATS score and updates your detected skills.
        </p>

        {/* Hidden File Input */}
        <input
          id="resume-file"
          ref={fileInputRef}
          type="file"
          accept="application/pdf"
          onChange={handleFileChange}
          style={{ display: 'none' }}
        />

        {/* Interactive Dropzone */}
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
          }}
          aria-label="Choose PDF file"
          style={{
            marginBottom: '1.5rem',
            cursor: 'pointer',
            padding: '3rem 2rem',
            textAlign: 'center',
            border: selectedFile ? '2px solid var(--color-teal)' : '2px dashed var(--color-soft-stone)',
            background: selectedFile ? 'var(--color-teal-light)' : 'var(--color-warm-ivory)',
            borderRadius: 'var(--radius-xl)',
            transition: 'all var(--transition-fast)',
          }}
        >
          {selectedFile ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div
                style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--color-teal-light)',
                  color: 'var(--color-teal-dark)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '0.85rem',
                  border: '1px solid var(--color-teal-border)',
                }}
              >
                <CheckIcon width={26} height={26} />
              </div>
              <span style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--color-ink-navy)' }}>
                {selectedFile.name}
              </span>
              <span style={{ fontSize: '0.8125rem', color: 'var(--color-secondary-text)', marginTop: '0.35rem' }}>
                {(selectedFile.size / 1024).toFixed(0)} KB &middot; File selected &mdash; click to choose a different PDF
              </span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div
                style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(255, 112, 88, 0.12)',
                  color: 'var(--color-coral)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '0.85rem',
                  border: '1px solid var(--color-coral-border)',
                }}
              >
                <UploadCloudIcon width={26} height={26} />
              </div>
              <span style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--color-ink-navy)' }}>
                Click to browse or drop your PDF resume here
              </span>
              <span style={{ fontSize: '0.8125rem', color: 'var(--color-secondary-text)', marginTop: '0.35rem' }}>
                Standard PDF documents only &middot; Up to 5 MB
              </span>
            </div>
          )}
        </div>

        {fileError && (
          <div className="auth-alert-error" role="alert">
            <AlertCircleIcon width={18} height={18} />
            <span>{fileError}</span>
          </div>
        )}
        {uploadError && (
          <div className="auth-alert-error" role="alert">
            <AlertCircleIcon width={18} height={18} />
            <span>{uploadError}</span>
          </div>
        )}
        {uploadSuccess && (
          <div style={{ background: 'var(--color-teal-light)', border: '1px solid var(--color-teal-border)', color: 'var(--color-teal-dark)', padding: '0.85rem 1rem', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '1.25rem' }}>
            <CheckIcon width={18} height={18} />
            <span>Resume uploaded and parsed successfully!</span>
          </div>
        )}

        <button
          className="btn btn-primary"
          disabled={!selectedFile || uploading}
          onClick={handleUpload}
          style={{ width: '100%', justifyContent: 'center', padding: '0.85rem', fontSize: '0.95rem' }}
        >
          {uploading ? (
            <>
              <span className="loading-spinner" aria-hidden="true" style={{ width: 16, height: 16, borderWidth: 2 }} />
              <span>Analyzing &amp; Uploading Resume Document…</span>
            </>
          ) : (
            <>
              <span>Process and Upload Resume Document</span>
              <ArrowRightIcon width={16} height={16} />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
