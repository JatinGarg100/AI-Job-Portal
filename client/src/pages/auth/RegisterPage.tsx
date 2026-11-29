import { useState, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { GoogleLogin, type CredentialResponse } from '@react-oauth/google';
import { useAuth } from '../../context/AuthContext.js';
import { useTheme } from '../../context/ThemeContext.js';
import { registerUser, googleAuth } from '../../services/auth.service.js';
import {
  BoltIcon,
  AlertCircleIcon,
  EyeIcon,
  EyeOffIcon,
  ArrowRightIcon,
  UserIcon,
  BriefcaseIcon,
  GoogleIcon,
} from '../../components/icons/Icons.js';

export default function RegisterPage() {
  const { login } = useAuth();
  const { theme } = useTheme();
  const navigate = useNavigate();

  const hasGoogleClientId = Boolean((import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim());

  // ── email/password form state ────────────────────────────────────────────
  const [email, setEmail]               = useState('');
  const [password, setPassword]         = useState('');
  const [role, setRole]                 = useState<'candidate' | 'recruiter'>('candidate');
  const [showPassword, setShowPassword] = useState(false);

  // ── shared state ─────────────────────────────────────────────────────────
  const [error, setError]               = useState('');
  const [loading, setLoading]           = useState(false);

  // ── needs-role picker state ───────────────────────────────────────────────
  const [pendingCredential, setPendingCredential] = useState<string | null>(null);
  const [googleInfo, setGoogleInfo]     = useState<{ email?: string; name?: string }>({});
  const [pickedRole, setPickedRole]     = useState<'candidate' | 'recruiter'>('candidate');

  function redirectAfterLogin(userRole: string) {
    navigate(userRole === 'recruiter' ? '/recruiter/dashboard' : '/dashboard', {
      replace: true,
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await registerUser(email, password, role);
      if (res.success && res.data) {
        login(res.data.token, res.data.user);
        redirectAfterLogin(res.data.user.role);
      } else {
        setError(res.message ?? 'Registration failed');
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })
          ?.response?.data?.message ?? 'Registration failed';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSuccess(credentialResponse: CredentialResponse) {
    const credential = credentialResponse.credential;
    if (!credential) {
      setError('Google Sign-In failed: no credential returned');
      return;
    }
    setError('');
    setLoading(true);
    try {
      // Pass the currently selected role from the form as hint
      const res = await googleAuth(credential, role);
      if (res.success && res.needs_role) {
        setPendingCredential(credential);
        setGoogleInfo({ email: res.email, name: res.name });
        setPickedRole(role);
        return;
      }
      if (res.success && !res.needs_role) {
        login(res.token, res.user);
        redirectAfterLogin(res.user.role);
        return;
      }
      setError(res.message);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })
          ?.response?.data?.message ?? 'Google Sign-In failed';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleRoleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!pendingCredential) return;
    setError('');
    setLoading(true);
    try {
      const res = await googleAuth(pendingCredential, pickedRole);
      if (res.success && !res.needs_role) {
        login(res.token, res.user);
        redirectAfterLogin(res.user.role);
        return;
      }
      setError('Could not complete registration. Please try again.');
      setPendingCredential(null);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })
          ?.response?.data?.message ?? 'Google Sign-In failed';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <Link to="/" className="auth-brand">
        <span className="workspace-brand-icon">
          <BoltIcon width={18} height={18} />
        </span>
        <span>AI Job Portal</span>
      </Link>

      <div className="auth-card">
        <h1 className="auth-heading">Create your free account</h1>
        <p className="auth-subheading">
          Get started with AI resume analysis and intelligent career matching.
        </p>

        {error && (
          <div className="auth-alert-error" role="alert" style={{ marginBottom: '1.25rem' }}>
            <AlertCircleIcon width={18} height={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {pendingCredential ? (
          <form onSubmit={handleRoleSubmit}>
            <div style={{ background: 'var(--color-coral-light)', border: '1px solid var(--color-coral-border)', borderRadius: 'var(--radius-md)', padding: '0.85rem 1rem', marginBottom: '1.25rem', fontSize: '0.8125rem', color: 'var(--color-coral-dark)' }}>
              {googleInfo.name ? `Welcome, ${googleInfo.name}! ` : ''}Choose an account type to complete your Google sign-up ({googleInfo.email || 'verified'}):
            </div>

            <div className="auth-role-selector">
              <button
                type="button"
                className={`auth-role-card ${pickedRole === 'candidate' ? 'auth-role-card--active' : ''}`}
                onClick={() => setPickedRole('candidate')}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                  <UserIcon width={16} height={16} style={{ color: 'var(--color-coral)' }} />
                  <strong style={{ fontSize: '0.875rem' }}>Candidate</strong>
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                  Analyze resumes &amp; apply to jobs
                </div>
              </button>

              <button
                type="button"
                className={`auth-role-card ${pickedRole === 'recruiter' ? 'auth-role-card--active' : ''}`}
                onClick={() => setPickedRole('recruiter')}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                  <BriefcaseIcon width={16} height={16} style={{ color: 'var(--color-coral)' }} />
                  <strong style={{ fontSize: '0.875rem' }}>Recruiter</strong>
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                  Publish jobs &amp; rank candidates
                </div>
              </button>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center', padding: '0.7rem' }}
              disabled={loading}
            >
              {loading ? 'Creating account…' : 'Continue with Google'}
            </button>

            <button
              type="button"
              onClick={() => setPendingCredential(null)}
              className="btn btn-ghost"
              style={{ width: '100%', justifyContent: 'center', marginTop: '0.5rem', fontSize: '0.8125rem' }}
            >
              Cancel
            </button>
          </form>
        ) : (
          <>
            {/* ── Role Selector ────────────────────────────────────────── */}
            <div style={{ marginBottom: '1.25rem' }}>
              <label className="form-label" style={{ marginBottom: '0.45rem', display: 'block' }}>
                I want to join as a:
              </label>
              <div className="auth-role-selector">
                <button
                  type="button"
                  className={`auth-role-card ${role === 'candidate' ? 'auth-role-card--active' : ''}`}
                  onClick={() => setRole('candidate')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                    <UserIcon width={16} height={16} style={{ color: 'var(--color-coral)' }} />
                    <strong style={{ fontSize: '0.875rem' }}>Candidate</strong>
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                    Looking for job opportunities
                  </div>
                </button>

                <button
                  type="button"
                  className={`auth-role-card ${role === 'recruiter' ? 'auth-role-card--active' : ''}`}
                  onClick={() => setRole('recruiter')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                    <BriefcaseIcon width={16} height={16} style={{ color: 'var(--color-coral)' }} />
                    <strong style={{ fontSize: '0.875rem' }}>Recruiter</strong>
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                    Hiring top talent for jobs
                  </div>
                </button>
              </div>
            </div>

            {/* ── Google Sign-In ────────────────────────────────────────── */}
            <div className="auth-google-wrapper">
              {hasGoogleClientId ? (
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={() => setError('Google Sign-In was cancelled or failed')}
                  useOneTap={false}
                  shape="rectangular"
                  theme={theme === 'dark' ? 'filled_black' : 'outline'}
                  size="large"
                  width="100%"
                  text="signup_with"
                />
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setError(
                      'Google Sign-Up is not configured yet. Please configure VITE_GOOGLE_CLIENT_ID in client/.env.local.'
                    )
                  }
                  className="btn btn-outline"
                  style={{ width: '100%', justifyContent: 'center', gap: '0.625rem', padding: '0.65rem 1rem' }}
                >
                  <GoogleIcon width={18} height={18} />
                  <span>Continue with Google</span>
                </button>
              )}
            </div>

            <div className="auth-divider">or register with email</div>

            {/* ── Registration Form ──────────────────────────────────────── */}
            <form onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label className="form-label" htmlFor="email">
                  Work or personal email
                </label>
                <input
                  id="email"
                  type="email"
                  className="form-input"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="password">
                  Password
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    className="form-input"
                    placeholder="Create a secure password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                    style={{ paddingRight: '2.5rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: 'absolute',
                      right: '0.65rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--color-slate-400)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      padding: 0,
                    }}
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOffIcon width={16} height={16} /> : <EyeIcon width={16} height={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center', padding: '0.7rem', marginTop: '0.5rem' }}
                disabled={loading}
              >
                {loading ? (
                  <span>Creating account…</span>
                ) : (
                  <>
                    <span>Create Free Account</span>
                    <ArrowRightIcon width={16} height={16} />
                  </>
                )}
              </button>
            </form>
          </>
        )}

        <div className="auth-switch-text">
          Already have an account?{' '}
          <Link to="/login" style={{ fontWeight: 700, color: 'var(--color-coral)' }}>
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
