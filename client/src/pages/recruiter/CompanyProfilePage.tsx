import { useEffect, useState } from 'react';
import { getCompanyProfile, updateCompanyProfile } from '../../services/company.service.js';
import { formatApiError } from '../../services/api.js';
import type { CompanyProfile } from '../../types/index.js';
import {
  BuildingIcon,
  MapPinIcon,
  CheckIcon,
  ExternalLinkIcon,
  CheckCircleIcon,
  ShieldCheckIcon,
} from '../../components/icons/Icons.js';

type CompanyForm = {
  company_name: string;
  description: string;
  website: string;
  location: string;
};

const EMPTY_FORM: CompanyForm = {
  company_name: '',
  description: '',
  website: '',
  location: '',
};

function profileToForm(p: CompanyProfile): CompanyForm {
  return {
    company_name: p.company_name ?? '',
    description:  p.description  ?? '',
    website:      p.website      ?? '',
    location:     p.location     ?? '',
  };
}

export default function CompanyProfilePage() {
  const [form, setForm]             = useState<CompanyForm>(EMPTY_FORM);
  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg]     = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg('');

    getCompanyProfile()
      .then((res) => {
        if (cancelled) return;
        if (res.success && res.data) {
          setForm(profileToForm(res.data));
        }
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(formatApiError(err, 'Failed to load company profile.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setSuccessMsg('');
    setErrorMsg('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!form.company_name.trim()) {
      setErrorMsg('Company legal name is required.');
      return;
    }

    setSaving(true);
    setSuccessMsg('');
    setErrorMsg('');

    try {
      const res = await updateCompanyProfile({
        company_name: form.company_name.trim(),
        description:  form.description  || null,
        website:      form.website      || null,
        location:     form.location     || null,
      });

      if (res.success && res.data) {
        setForm(profileToForm(res.data));
        setSuccessMsg('Company brand profile updated successfully!');
      } else {
        setErrorMsg(res.message ?? 'Failed to save company profile.');
      }
    } catch {
      setErrorMsg('Failed to save company profile.');
    } finally {
      setSaving(false);
    }
  }

  // Calculate real-time profile completeness
  const completenessItems = [
    { label: 'Company Legal Name', filled: Boolean(form.company_name.trim()) },
    { label: 'Headquarters Location', filled: Boolean(form.location.trim()) },
    { label: 'Verified Website Link', filled: Boolean(form.website.trim()) },
    { label: 'Company Overview & Mission', filled: Boolean(form.description.trim()) },
  ];
  const filledCount = completenessItems.filter((i) => i.filled).length;
  const completenessPercent = Math.round((filledCount / completenessItems.length) * 100);

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '5rem 1rem', gap: '1rem' }}>
        <span className="loading-spinner" aria-hidden="true" style={{ width: 28, height: 28, borderWidth: 3 }} />
        <span style={{ color: 'var(--color-text-muted)', fontSize: '0.925rem', fontWeight: 500 }}>
          Retrieving organization brand configuration…
        </span>
      </div>
    );
  }

  const initial = form.company_name ? form.company_name.charAt(0).toUpperCase() : 'C';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {/* ── Page Header ────────────────────────────────────────────── */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
          <span style={{ fontSize: '0.725rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', background: 'rgba(23, 37, 84, 0.08)', color: 'var(--color-primary-navy)', padding: '0.2rem 0.65rem', borderRadius: 'var(--radius-full)', border: '1px solid rgba(23, 37, 84, 0.15)' }}>
            Organization Branding
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--color-text-subtle)' }}>•</span>
          <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>
            Public Presence
          </span>
        </div>
        <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-primary-navy)', letterSpacing: '-0.035em', fontFamily: 'var(--font-heading)' }}>
          Company Profile &amp; Brand Identity
        </h1>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.95rem', marginTop: '0.25rem' }}>
          This information represents your organization across public job board listings, candidate application portals, and ATS notifications.
        </p>
      </div>

      {errorMsg && (
        <div style={{ background: '#FEF2F2', border: '1px solid #FCA5A5', color: '#991B1B', padding: '0.9rem 1.25rem', borderRadius: 'var(--radius-md)', fontSize: '0.875rem' }}>
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div style={{ background: 'rgba(32, 184, 165, 0.1)', border: '1px solid rgba(32, 184, 165, 0.3)', color: 'var(--color-teal)', padding: '0.9rem 1.25rem', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <CheckIcon width={16} height={16} />
          <span>{successMsg}</span>
        </div>
      )}

      {/* ── 2-Column Responsive Workspace Grid ──────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 340px) 1fr', gap: '2rem', alignItems: 'start' }}>
        {/* Left Column: Brand Preview & Profile Completeness Card */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Card 1: Live Public Brand Preview */}
          <div className="career-card" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '1.85rem', boxShadow: 'var(--shadow-sm)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', paddingBottom: '1.5rem', borderBottom: '1px solid var(--color-border)' }}>
              <div
                style={{
                  width: '76px',
                  height: '76px',
                  borderRadius: 'var(--radius-lg)',
                  background: 'var(--color-primary-navy)',
                  color: 'var(--color-warm-ivory)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.85rem',
                  fontWeight: 900,
                  boxShadow: '0 4px 14px rgba(23, 37, 84, 0.25)',
                  marginBottom: '1rem',
                }}
              >
                {initial}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', justifyContent: 'center' }}>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-primary-navy)', margin: 0, letterSpacing: '-0.02em', fontFamily: 'var(--font-heading)' }}>
                  {form.company_name || 'Organization Name'}
                </h2>
                <ShieldCheckIcon width={16} height={16} style={{ color: 'var(--color-teal)', flexShrink: 0 }} />
              </div>

              <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', marginTop: '0.3rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <MapPinIcon width={13} height={13} />
                {form.location || 'Headquarters location not specified'}
              </span>
            </div>

            <div style={{ marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <span style={{ fontSize: '0.725rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-primary-navy)', display: 'block', marginBottom: '0.4rem' }}>
                  Official Website
                </span>
                {form.website ? (
                  <a
                    href={form.website.startsWith('http') ? form.website : `https://${form.website}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ fontSize: '0.875rem', display: 'inline-flex', alignItems: 'center', gap: '0.45rem', color: 'var(--color-coral)', fontWeight: 700, wordBreak: 'break-all' }}
                  >
                    <span>{form.website.replace(/^https?:\/\//, '')}</span>
                    <ExternalLinkIcon width={12} height={12} />
                  </a>
                ) : (
                  <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
                    No public URL linked
                  </span>
                )}
              </div>

              {form.description && (
                <div>
                  <span style={{ fontSize: '0.725rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-primary-navy)', display: 'block', marginBottom: '0.4rem' }}>
                    Company Bio Preview
                  </span>
                  <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', lineHeight: 1.55 }}>
                    {form.description.length > 150
                      ? `${form.description.slice(0, 150)}…`
                      : form.description}
                  </p>
                </div>
              )}

              <div style={{ background: 'var(--color-canvas)', padding: '0.65rem 0.85rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--color-teal)', display: 'inline-block' }} />
                <span>Live on public job catalog</span>
              </div>
            </div>
          </div>

          {/* Card 2: Brand Profile Completeness Progress */}
          <div className="career-card" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '1.5rem', boxShadow: 'var(--shadow-sm)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--color-primary-navy)' }}>
                Profile Completeness
              </span>
              <span style={{ fontSize: '0.85rem', fontWeight: 800, color: completenessPercent === 100 ? 'var(--color-teal)' : 'var(--color-coral)' }}>
                {completenessPercent}%
              </span>
            </div>

            {/* Progress bar */}
            <div style={{ width: '100%', height: '8px', background: 'var(--color-stone)', borderRadius: 'var(--radius-full)', overflow: 'hidden', marginBottom: '1rem' }}>
              <div
                style={{
                  width: `${completenessPercent}%`,
                  height: '100%',
                  background: completenessPercent === 100
                    ? 'var(--color-teal)'
                    : 'linear-gradient(90deg, var(--color-primary-navy) 0%, var(--color-coral) 100%)',
                  transition: 'width 0.4s ease',
                }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {completenessItems.map((item, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8125rem' }}>
                  {item.filled ? (
                    <CheckCircleIcon width={15} height={15} style={{ color: 'var(--color-teal)' }} />
                  ) : (
                    <div style={{ width: 14, height: 14, borderRadius: '50%', border: '2px solid var(--color-stone)', flexShrink: 0 }} />
                  )}
                  <span style={{ color: item.filled ? 'var(--color-primary-navy)' : 'var(--color-text-muted)', fontWeight: item.filled ? 600 : 400 }}>
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Edit Brand Form Card */}
        <div className="career-card" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '2.25rem', boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ marginBottom: '1.75rem' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-primary-navy)', margin: 0, letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'var(--font-heading)' }}>
              <BuildingIcon width={20} height={20} style={{ color: 'var(--color-coral)' }} />
              Organization Credentials
            </h2>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', marginTop: '0.25rem' }}>
              Configure your employer profile details visible to prospective candidates.
            </p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <span className="form-label" style={{ fontWeight: 700, color: 'var(--color-primary-navy)' }}>
                Company Legal Name <span style={{ color: 'var(--color-coral)' }}>*</span>
              </span>
              <input
                type="text"
                name="company_name"
                value={form.company_name}
                onChange={handleChange}
                required
                placeholder="e.g. Stripe Technologies, Inc."
                className="form-input"
                style={{ fontSize: '0.95rem', background: 'var(--color-canvas)', border: '1px solid var(--color-border)' }}
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                Displayed prominently as the hiring employer on all role listings.
              </span>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <span className="form-label" style={{ fontWeight: 700, color: 'var(--color-primary-navy)' }}>
                Headquarters / Operating Location
              </span>
              <input
                type="text"
                name="location"
                value={form.location}
                onChange={handleChange}
                placeholder="e.g. San Francisco, CA or London, UK"
                className="form-input"
                style={{ background: 'var(--color-canvas)', border: '1px solid var(--color-border)' }}
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                Primary office headquarters or distributed hiring hub.
              </span>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <span className="form-label" style={{ fontWeight: 700, color: 'var(--color-primary-navy)' }}>
                Official Corporate Website URL
              </span>
              <input
                type="text"
                name="website"
                value={form.website}
                onChange={handleChange}
                placeholder="https://example.com"
                className="form-input"
                style={{ background: 'var(--color-canvas)', border: '1px solid var(--color-border)' }}
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                Candidates can click through to learn about your products, culture, and team.
              </span>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <span className="form-label" style={{ fontWeight: 700, color: 'var(--color-primary-navy)' }}>
                Company Overview &amp; Engineering Culture
              </span>
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                rows={6}
                placeholder="Introduce your organization's mission, engineering challenges, tech stack, and workplace benefits…"
                className="form-textarea"
                style={{ fontSize: '0.9rem', lineHeight: 1.6, background: 'var(--color-canvas)', border: '1px solid var(--color-border)' }}
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                Recommended 2-4 paragraphs outlining values, funding stage, and impact.
              </span>
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '1.25rem', borderTop: '1px solid var(--color-border)' }}>
              <button
                type="submit"
                disabled={saving}
                className="btn btn-primary"
                style={{ minWidth: '180px', padding: '0.65rem 1.45rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
              >
                {saving ? (
                  <>
                    <span className="loading-spinner" style={{ width: 14, height: 14 }} />
                    <span>Saving Profile…</span>
                  </>
                ) : (
                  <>
                    <CheckIcon width={15} height={15} />
                    <span>Save Brand Profile</span>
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
