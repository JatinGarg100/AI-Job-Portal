import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { createJob, getJobById, updateJob } from '../../services/job.service.js';
import type { JobFormData } from '../../services/job.service.js';
import {
  ArrowLeftIcon,
  CheckIcon,
  AlertCircleIcon,
  BriefcaseIcon,
  GraduationCapIcon,
  DollarSignIcon,
  MapPinIcon,
  SparklesIcon,
} from '../../components/icons/Icons.js';

type JobForm = {
  title: string;
  description: string;
  skills: string;
  location: string;
  job_type: '' | 'full-time' | 'part-time' | 'internship' | 'remote';
  salary_range: string;
  experience_required: string;
  education_required: '' | 'any' | 'high_school' | 'bachelors' | 'masters' | 'phd' | 'other';
};

const EMPTY_FORM: JobForm = {
  title: '',
  description: '',
  skills: '',
  location: '',
  job_type: '',
  salary_range: '',
  experience_required: '',
  education_required: '',
};

function skillsToInput(raw: unknown): string {
  if (!raw || !Array.isArray(raw) || raw.length === 0) return '';
  return raw
    .map((s) => (typeof s === 'string' ? s : (s as { name: string }).name))
    .join(', ');
}

function inputToSkills(input: string): string[] {
  return input
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export default function JobFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditMode = id !== undefined;

  const [form, setForm]             = useState<JobForm>(EMPTY_FORM);
  const [loadingJob, setLoadingJob] = useState(isEditMode);
  const [saving, setSaving]         = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg]     = useState('');

  useEffect(() => {
    if (!isEditMode) return;

    let cancelled = false;
    setLoadingJob(true);
    setErrorMsg('');

    getJobById(Number(id))
      .then((res) => {
        if (cancelled) return;
        if (res.success && res.data) {
          const j = res.data;
          setForm({
            title:               j.title               ?? '',
            description:         j.description         ?? '',
            skills:              skillsToInput(j.required_skills),
            location:            j.location            ?? '',
            job_type:            j.job_type            ?? '',
            salary_range:        j.salary_range        ?? '',
            experience_required: j.experience_required != null
                                   ? String(j.experience_required)
                                   : '',
            education_required:  j.education_required  ?? '',
          });
        } else {
          setErrorMsg(res.message ?? 'Failed to load job details.');
        }
      })
      .catch(() => {
        if (!cancelled) setErrorMsg('Failed to load job details.');
      })
      .finally(() => {
        if (!cancelled) setLoadingJob(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, isEditMode]);

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setSuccessMsg('');
    setErrorMsg('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!form.title.trim()) {
      setErrorMsg('Job title is required.');
      return;
    }

    setSaving(true);
    setSuccessMsg('');
    setErrorMsg('');

    const payload: JobFormData = {
      title:        form.title.trim(),
      description:  form.description  || null,
      skills:       inputToSkills(form.skills),
      location:     form.location     || null,
      job_type:     form.job_type     || undefined,
      salary_range: form.salary_range || null,
      experience_required:
        form.experience_required !== ''
          ? parseInt(form.experience_required, 10)
          : null,
      education_required: form.education_required || undefined,
    };

    try {
      if (isEditMode) {
        const res = await updateJob(Number(id), payload);
        if (res.success && res.data) {
          const j = res.data;
          setForm({
            title:               j.title               ?? '',
            description:         j.description         ?? '',
            skills:              skillsToInput(j.required_skills),
            location:            j.location            ?? '',
            job_type:            j.job_type            ?? '',
            salary_range:        j.salary_range        ?? '',
            experience_required: j.experience_required != null
                                   ? String(j.experience_required)
                                   : '',
            education_required:  j.education_required  ?? '',
          });
          setSuccessMsg('Job opening updated successfully!');
        } else {
          setErrorMsg(res.message ?? 'Failed to update job.');
        }
      } else {
        const res = await createJob(payload);
        if (res.success) {
          setSuccessMsg('Job opening created successfully!');
          navigate('/recruiter/jobs');
        } else {
          setErrorMsg(res.message ?? 'Failed to create job opening.');
        }
      }
    } catch {
      setErrorMsg(isEditMode ? 'Failed to update job.' : 'Failed to create job opening.');
    } finally {
      setSaving(false);
    }
  }

  const parsedSkills = inputToSkills(form.skills);

  if (loadingJob) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '5rem 1rem', gap: '1rem' }}>
        <span className="loading-spinner" aria-hidden="true" style={{ width: 28, height: 28, borderWidth: 3 }} />
        <span style={{ color: 'var(--color-text-muted)', fontSize: '0.925rem', fontWeight: 500 }}>
          Retrieving position specifications…
        </span>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', maxWidth: '960px', margin: '0 auto' }}>
      {/* ── Top Navigation & Page Title ─────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <button
            onClick={() => navigate('/recruiter/jobs')}
            className="btn btn-secondary btn-sm"
            style={{ marginBottom: '0.85rem' }}
          >
            <ArrowLeftIcon width={14} height={14} />
            <span>Back to Job Catalog</span>
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.35rem' }}>
            <span style={{ fontSize: '0.725rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', background: 'rgba(23, 37, 84, 0.08)', color: 'var(--color-primary-navy)', padding: '0.2rem 0.65rem', borderRadius: 'var(--radius-full)', border: '1px solid rgba(23, 37, 84, 0.15)' }}>
              {isEditMode ? 'Requisition Editor' : 'New Requisition'}
            </span>
          </div>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-primary-navy)', letterSpacing: '-0.035em', fontFamily: 'var(--font-heading)' }}>
            {isEditMode ? 'Edit Job Opening' : 'Publish New Opening'}
          </h1>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.95rem', marginTop: '0.25rem' }}>
            {isEditMode
              ? 'Update hiring requirements, compensation packages, and competencies.'
              : 'Specify vacancy details to publish to candidate job feeds and activate Gemini ATS scoring.'}
          </p>
        </div>
      </div>

      {errorMsg && (
        <div style={{ padding: '1rem 1.25rem', background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: 'var(--radius-md)', color: '#991B1B', display: 'flex', alignItems: 'center', gap: '0.75rem' }} role="alert">
          <AlertCircleIcon width={18} height={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div style={{ background: 'rgba(32, 184, 165, 0.1)', border: '1px solid rgba(32, 184, 165, 0.3)', color: 'var(--color-teal)', padding: '0.9rem 1.25rem', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <CheckIcon width={16} height={16} />
          <span>{successMsg}</span>
        </div>
      )}

      {/* ── Form Card ──────────────────────────────────────────────── */}
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
        {/* Section 1: Basic Information */}
        <div className="career-card" style={{ padding: '2rem', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)' }}>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--color-primary-navy)', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'var(--font-heading)' }}>
            <BriefcaseIcon width={18} height={18} style={{ color: 'var(--color-coral)' }} />
            <span>1. Requisition Details</span>
          </h2>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
            Core position identifiers shown on search listings and cards.
          </p>

          <div className="form-group">
            <label className="form-label" htmlFor="title">
              Job Title <span style={{ color: 'var(--color-coral)' }}>*</span>
            </label>
            <input
              id="title"
              name="title"
              type="text"
              value={form.title}
              onChange={handleChange}
              placeholder="e.g. Senior Backend Engineer (Node.js / Express)"
              className="form-input"
              style={{ background: 'var(--color-canvas)', border: '1px solid var(--color-border)' }}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="job_type">
                Employment Classification
              </label>
              <select
                id="job_type"
                name="job_type"
                value={form.job_type}
                onChange={handleChange}
                className="form-select"
                style={{ background: 'var(--color-canvas)', border: '1px solid var(--color-border)' }}
              >
                <option value="">Select employment type</option>
                <option value="full-time">Full-time</option>
                <option value="part-time">Part-time</option>
                <option value="internship">Internship</option>
                <option value="remote">Remote Only</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="location">
                Work Location / Work Authorization
              </label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)', display: 'flex', pointerEvents: 'none' }}>
                  <MapPinIcon width={15} height={15} />
                </span>
                <input
                  id="location"
                  name="location"
                  type="text"
                  value={form.location}
                  onChange={handleChange}
                  placeholder="e.g. San Francisco, CA or Remote (US)"
                  className="form-input"
                  style={{ paddingLeft: '2.4rem', background: 'var(--color-canvas)', border: '1px solid var(--color-border)' }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Compensation & Requirements */}
        <div className="career-card" style={{ padding: '2rem', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)' }}>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--color-primary-navy)', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'var(--font-heading)' }}>
            <DollarSignIcon width={18} height={18} style={{ color: 'var(--color-coral)' }} />
            <span>2. Candidate Qualifications &amp; Compensation</span>
          </h2>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
            Parameters used by ATS scoring engines and candidate search filters.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="salary_range">
                Compensation Range
              </label>
              <input
                id="salary_range"
                name="salary_range"
                type="text"
                value={form.salary_range}
                onChange={handleChange}
                placeholder="e.g. $130,000 - $160,000 USD"
                className="form-input"
                style={{ background: 'var(--color-canvas)', border: '1px solid var(--color-border)' }}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="experience_required">
                Required Experience (Years)
              </label>
              <input
                id="experience_required"
                name="experience_required"
                type="number"
                min="0"
                max="40"
                value={form.experience_required}
                onChange={handleChange}
                placeholder="e.g. 4"
                className="form-input"
                style={{ background: 'var(--color-canvas)', border: '1px solid var(--color-border)' }}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="education_required">
                Minimum Education Degree
              </label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)', display: 'flex', pointerEvents: 'none' }}>
                  <GraduationCapIcon width={15} height={15} />
                </span>
                <select
                  id="education_required"
                  name="education_required"
                  value={form.education_required}
                  onChange={handleChange}
                  className="form-select"
                  style={{ paddingLeft: '2.4rem', background: 'var(--color-canvas)', border: '1px solid var(--color-border)' }}
                >
                  <option value="">Select minimum degree</option>
                  <option value="any">Any Degree / No Barrier</option>
                  <option value="high_school">High School Diploma</option>
                  <option value="bachelors">Bachelor&apos;s Degree</option>
                  <option value="masters">Master&apos;s Degree</option>
                  <option value="phd">Doctorate (PhD)</option>
                  <option value="other">Other Credential</option>
                </select>
              </div>
            </div>
          </div>

          <div className="form-group" style={{ marginTop: '0.75rem' }}>
            <label className="form-label" htmlFor="skills">
              Required Technical Competencies (Comma-Separated)
            </label>
            <input
              id="skills"
              name="skills"
              type="text"
              value={form.skills}
              onChange={handleChange}
              placeholder="e.g. React, TypeScript, Node.js, Express, MySQL, Docker, Gemini API"
              className="form-input"
              style={{ background: 'var(--color-canvas)', border: '1px solid var(--color-border)' }}
            />
            <span className="form-hint" style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem', marginTop: '0.35rem', display: 'block' }}>
              Used directly by the AI parser to compute candidate compatibility percentages.
            </span>

            {/* Live chips preview */}
            {parsedSkills.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginTop: '0.75rem', padding: '0.85rem', background: 'var(--color-canvas)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                {parsedSkills.map((s, idx) => (
                  <span
                    key={idx}
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: 'var(--color-primary-navy)',
                      background: 'var(--color-surface)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '0.25rem 0.6rem',
                    }}
                  >
                    {s}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Section 3: Description & Responsibilities */}
        <div className="career-card" style={{ padding: '2rem', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)' }}>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--color-primary-navy)', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'var(--font-heading)' }}>
            <SparklesIcon width={18} height={18} style={{ color: 'var(--color-coral)' }} />
            <span>3. Role Description &amp; Responsibilities</span>
          </h2>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
            Detailed overview of expectations, day-to-day work, and company culture.
          </p>

          <div className="form-group">
            <textarea
              id="description"
              name="description"
              rows={8}
              value={form.description}
              onChange={handleChange}
              placeholder="Outline role responsibilities, team structure, tech stack, and benefits…"
              className="form-textarea"
              style={{ background: 'var(--color-canvas)', border: '1px solid var(--color-border)' }}
            />
          </div>
        </div>

        {/* Form Action Controls */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.85rem', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => navigate('/recruiter/jobs')}
            className="btn btn-secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={saving}
            style={{ padding: '0.65rem 1.65rem' }}
          >
            {saving ? (
              <span>Saving Requisition…</span>
            ) : (
              <>
                <span>{isEditMode ? 'Save Job Changes' : 'Publish Job Listing'}</span>
                <CheckIcon width={16} height={16} />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
