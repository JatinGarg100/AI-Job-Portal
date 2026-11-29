import { useEffect, useState } from 'react';
import { getProfile, updateProfile } from '../../services/candidate.service.js';
import { formatApiError } from '../../services/api.js';
import type { CandidateProfile } from '../../types/index.js';
import {
  CheckIcon,
  AlertCircleIcon,
  ArrowRightIcon,
  MapPinIcon,
  GraduationCapIcon,
  BriefcaseIcon,
} from '../../components/icons/Icons.js';

type ProfileForm = {
  full_name: string;
  phone: string;
  location: string;
  years_of_experience: string;
  education_level: '' | 'high_school' | 'bachelors' | 'masters' | 'phd' | 'other';
};

const EMPTY_FORM: ProfileForm = {
  full_name: '',
  phone: '',
  location: '',
  years_of_experience: '',
  education_level: '',
};

function profileToForm(p: CandidateProfile): ProfileForm {
  return {
    full_name: p.full_name ?? '',
    phone: p.phone ?? '',
    location: p.location ?? '',
    years_of_experience: p.years_of_experience != null ? String(p.years_of_experience) : '',
    education_level: p.education_level ?? '',
  };
}

export default function ProfilePage() {
  const [form, setForm]             = useState<ProfileForm>(EMPTY_FORM);
  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg]     = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg('');
    getProfile()
      .then((res) => {
        if (cancelled) return;
        if (res.success && res.data) {
          setForm(profileToForm(res.data));
        } else {
          setErrorMsg(res.message ?? 'Failed to load profile.');
        }
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(formatApiError(err, 'Failed to load profile.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setSuccessMsg('');
    setErrorMsg('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg('');
    setErrorMsg('');
    try {
      const payload: Partial<Omit<CandidateProfile, 'id' | 'user_id' | 'updated_at'>> = {
        full_name: form.full_name,
        phone: form.phone || undefined,
        location: form.location || undefined,
        years_of_experience: form.years_of_experience !== '' ? parseInt(form.years_of_experience, 10) : undefined,
        education_level: form.education_level || undefined,
      };
      const res = await updateProfile(payload);
      if (res.success) {
        setSuccessMsg('Profile credentials updated successfully.');
      } else {
        setErrorMsg(res.message ?? 'Failed to save profile.');
      }
    } catch {
      setErrorMsg('Failed to save profile.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '5rem 1rem', gap: '1rem' }}>
        <span className="loading-spinner" aria-hidden="true" />
        <span style={{ color: 'var(--color-secondary-text)', fontSize: '0.9rem', fontWeight: 500 }}>
          Loading candidate credentials…
        </span>
      </div>
    );
  }

  const initialLetter = form.full_name ? form.full_name.charAt(0).toUpperCase() : 'C';
  const completeness = Math.round(([form.full_name, form.location, form.years_of_experience, form.education_level].filter(Boolean).length / 4) * 100);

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
            Candidate Profile
          </span>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-ink-navy)', letterSpacing: '-0.035em' }}>
            Professional Credentials &amp; Bio
          </h1>
          <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.925rem', marginTop: '0.25rem' }}>
            Keep your credentials and contact information current to ensure recruiters and ATS matching engines have accurate data.
          </p>
        </div>
      </div>

      {/* ── Notifications ──────────────────────────────────────────── */}
      {errorMsg && (
        <div className="auth-alert-error" role="alert">
          <AlertCircleIcon width={18} height={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div style={{ background: 'var(--color-teal-light)', border: '1px solid var(--color-teal-border)', color: 'var(--color-teal-dark)', padding: '0.85rem 1.25rem', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <CheckIcon width={18} height={18} />
          <span>{successMsg}</span>
        </div>
      )}

      {/* ── Two Column Workspace ────────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.75rem', alignItems: 'start' }}>
        {/* Left Column: Profile Card */}
        <div className="saas-card" style={{ padding: '2rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', paddingBottom: '1.5rem', borderBottom: '1px solid var(--color-soft-stone)' }}>
            <div
              style={{
                width: '76px',
                height: '76px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, var(--color-deep-navy) 0%, var(--color-coral) 100%)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.85rem',
                fontWeight: 800,
                boxShadow: '0 6px 18px rgba(23, 37, 84, 0.22)',
                marginBottom: '1rem',
              }}
            >
              {initialLetter}
            </div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-ink-navy)', margin: 0 }}>
              {form.full_name || 'Your Name'}
            </h2>
            <span style={{ fontSize: '0.85rem', color: 'var(--color-secondary-text)', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <MapPinIcon width={14} height={14} />
              <span>{form.location || 'Location not specified'}</span>
            </span>
          </div>

          <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-secondary-text)' }}>
                  Profile Completeness
                </span>
                <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: completeness === 100 ? 'var(--color-teal)' : 'var(--color-coral)' }}>
                  {completeness}%
                </span>
              </div>
              <div style={{ background: 'var(--color-soft-stone)', borderRadius: 'var(--radius-full)', height: '7px', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${completeness}%`,
                    background: completeness === 100 ? 'var(--color-teal)' : 'var(--color-coral)',
                    height: '100%',
                    borderRadius: 'var(--radius-full)',
                    transition: 'width 0.4s ease',
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', fontSize: '0.8125rem', paddingTop: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', color: 'var(--color-secondary-text)' }}>
                <BriefcaseIcon width={15} height={15} style={{ color: 'var(--color-coral)' }} />
                <span>{form.years_of_experience ? `${form.years_of_experience} years professional experience` : 'Experience not set'}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', color: 'var(--color-secondary-text)' }}>
                <GraduationCapIcon width={15} height={15} style={{ color: 'var(--color-teal)' }} />
                <span>{form.education_level ? `Education: ${form.education_level.replace('_', ' ')}` : 'Education level not set'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Edit Form */}
        <div className="saas-card" style={{ padding: '2rem 2.25rem' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-ink-navy)', marginBottom: '0.25rem' }}>
            Edit Profile Credentials
          </h2>
          <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.875rem', marginBottom: '1.75rem' }}>
            Update your candidate details below. Changes reflect across match evaluations.
          </p>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="full_name">
                Full Legal Name
              </label>
              <input
                id="full_name"
                name="full_name"
                type="text"
                className="form-input"
                placeholder="e.g. Alex Morgan"
                value={form.full_name}
                onChange={handleChange}
                required
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
              <div className="form-group">
                <label className="form-label" htmlFor="phone">
                  Phone Number
                </label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  className="form-input"
                  placeholder="+1 (555) 000-0000"
                  value={form.phone}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="location">
                  Current Location
                </label>
                <input
                  id="location"
                  name="location"
                  type="text"
                  className="form-input"
                  placeholder="e.g. San Francisco, CA"
                  value={form.location}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
              <div className="form-group">
                <label className="form-label" htmlFor="years_of_experience">
                  Years of Experience
                </label>
                <input
                  id="years_of_experience"
                  name="years_of_experience"
                  type="number"
                  min="0"
                  max="50"
                  className="form-input"
                  placeholder="e.g. 5"
                  value={form.years_of_experience}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="education_level">
                  Education Level
                </label>
                <select
                  id="education_level"
                  name="education_level"
                  className="form-select"
                  value={form.education_level}
                  onChange={handleChange}
                >
                  <option value="">Select highest education</option>
                  <option value="high_school">High School Diploma</option>
                  <option value="bachelors">Bachelor&apos;s Degree</option>
                  <option value="masters">Master&apos;s Degree</option>
                  <option value="phd">PhD / Doctorate</option>
                  <option value="other">Other Credential</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
                style={{ padding: '0.65rem 1.5rem' }}
              >
                {saving ? (
                  <span>Saving…</span>
                ) : (
                  <>
                    <span>Save Profile Changes</span>
                    <ArrowRightIcon width={14} height={14} />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
