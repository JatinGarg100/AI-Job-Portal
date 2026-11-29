import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';
import {
  BoltIcon,
  SparklesIcon,
  CheckIcon,
  ArrowRightIcon,
  FileTextIcon,
  TargetIcon,
  UsersIcon,
  BriefcaseIcon,
  SearchIcon,
  ShieldCheckIcon,
  TrendingUpIcon,
  LayersIcon,
  MenuIcon,
  XIcon,
} from '../components/icons/Icons.js';
import ThemeToggle from '../components/ThemeToggle.js';

export default function LandingPage() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const dashboardPath = user?.role === 'recruiter' ? '/recruiter/dashboard' : '/dashboard';

  function handleLogout() {
    logout();
    navigate('/', { replace: true });
  }

  return (
    <div style={{ background: 'var(--color-warm-ivory)', minHeight: '100vh', color: 'var(--color-ink-navy)' }} id="top">
      {/* ══════════════════════════════════════════════════════════════════
          SECTION 1: EDITORIAL NAVIGATION BAR
          ══════════════════════════════════════════════════════════════════ */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 100,
          background: 'var(--color-header-bg)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid var(--color-soft-stone)',
          padding: '0.85rem 1.5rem',
        }}
      >
        <div style={{ maxWidth: '1280px', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1.5rem' }}>
          {/* Brand Logo */}
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', textDecoration: 'none' }}>
            <span
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                background: 'var(--color-deep-navy)',
                color: 'var(--color-coral)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(23, 37, 84, 0.25)',
              }}
            >
              <BoltIcon width={18} height={18} />
            </span>
            <span style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-ink-navy)', letterSpacing: '-0.03em' }}>
              AI Job Portal
            </span>
            <span
              style={{
                fontSize: '0.6875rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                background: 'var(--color-coral-subtle)',
                color: 'var(--color-coral-dark)',
                padding: '0.15rem 0.5rem',
                borderRadius: 'var(--radius-full)',
                border: '1px solid var(--color-coral-border)',
              }}
            >
              AI Career-Tech
            </span>
          </Link>

          {/* Nav Links (Desktop) */}
          <nav style={{ display: 'flex', alignItems: 'center', gap: '1.75rem' }} className="lp-desktop-nav">
            <a href="#top" style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-ink-navy)', textDecoration: 'none' }}>Home</a>
            <a href="#features" style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-secondary-text)', textDecoration: 'none' }}>Features</a>
            <a href="#how-it-works" style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-secondary-text)', textDecoration: 'none' }}>How It Works</a>
            <a href="#candidates" style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-secondary-text)', textDecoration: 'none' }}>For Candidates</a>
            <a href="#recruiters" style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-secondary-text)', textDecoration: 'none' }}>For Recruiters</a>
            <a href="#about" style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-secondary-text)', textDecoration: 'none' }}>About</a>
          </nav>

          {/* Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }} className="lp-desktop-nav">
            <ThemeToggle />
            {isAuthenticated ? (
              <>
                <Link to={dashboardPath} className="btn btn-primary" style={{ padding: '0.5rem 1.25rem' }}>
                  <span>Enter Workspace</span>
                  <ArrowRightIcon width={14} height={14} />
                </Link>
                <button onClick={handleLogout} className="btn btn-secondary" style={{ padding: '0.5rem 0.95rem' }}>
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-secondary" style={{ padding: '0.5rem 1.15rem' }}>
                  Sign In
                </Link>
                <Link to="/register" className="btn btn-primary" style={{ padding: '0.5rem 1.35rem' }}>
                  <span>Get Started</span>
                  <ArrowRightIcon width={14} height={14} />
                </Link>
              </>
            )}
          </div>

          {/* Mobile hamburger */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="btn btn-secondary lp-mobile-btn"
            style={{ padding: '0.4rem 0.6rem' }}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <XIcon width={20} height={20} /> : <MenuIcon width={20} height={20} />}
          </button>
        </div>

        {/* Mobile menu dropdown */}
        {mobileMenuOpen && (
          <div
            style={{
              padding: '1.25rem 0',
              borderTop: '1px solid var(--color-soft-stone)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
              maxWidth: '1280px',
              margin: '0 auto',
            }}
          >
            <a href="#top" onClick={() => setMobileMenuOpen(false)} style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-ink-navy)', textDecoration: 'none' }}>Home</a>
            <a href="#features" onClick={() => setMobileMenuOpen(false)} style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-secondary-text)', textDecoration: 'none' }}>Features</a>
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-secondary-text)', textDecoration: 'none' }}>How It Works</a>
            <a href="#candidates" onClick={() => setMobileMenuOpen(false)} style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-secondary-text)', textDecoration: 'none' }}>For Candidates</a>
            <a href="#recruiters" onClick={() => setMobileMenuOpen(false)} style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-secondary-text)', textDecoration: 'none' }}>For Recruiters</a>
            <a href="#about" onClick={() => setMobileMenuOpen(false)} style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-secondary-text)', textDecoration: 'none' }}>About</a>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', paddingTop: '0.5rem', borderTop: '1px solid var(--color-soft-stone)' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-secondary-text)' }}>Interface Theme</span>
              <ThemeToggle />
            </div>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              {isAuthenticated ? (
                <>
                  <Link to={dashboardPath} className="btn btn-primary" style={{ flex: 1 }}>
                    Enter Workspace
                  </Link>
                  <button onClick={handleLogout} className="btn btn-secondary">
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" className="btn btn-secondary" style={{ flex: 1 }}>
                    Sign In
                  </Link>
                  <Link to="/register" className="btn btn-primary" style={{ flex: 1 }}>
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* ══════════════════════════════════════════════════════════════════
          SECTION 2: EDITORIAL HERO & LIVE PRODUCT PREVIEW
          ══════════════════════════════════════════════════════════════════ */}
      <section style={{ padding: '4.5rem 1.5rem 3.5rem', maxWidth: '1280px', margin: '0 auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '3.5rem', alignItems: 'center' }}>
          {/* Left: Headline & Copy */}
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                background: 'var(--color-teal-light)',
                border: '1px solid var(--color-teal-border)',
                color: 'var(--color-teal-dark)',
                padding: '0.3rem 0.85rem',
                borderRadius: 'var(--radius-full)',
                fontSize: '0.8125rem',
                fontWeight: 700,
                marginBottom: '1.5rem',
              }}
            >
              <SparklesIcon width={15} height={15} />
              <span>Google Gemini 1.5 Pro ATS Intelligence</span>
            </div>

            <h1
              style={{
                fontSize: 'clamp(2.4rem, 5vw, 3.75rem)',
                fontWeight: 800,
                lineHeight: 1.08,
                letterSpacing: '-0.04em',
                color: 'var(--color-ink-navy)',
                margin: '0 0 1.25rem',
              }}
            >
              Find Your Perfect Career Match with{' '}
              <span
                style={{
                  background: 'linear-gradient(135deg, #8B5CF6 0%, #22D3EE 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                AI Intelligence.
              </span>
            </h1>

            <p
              style={{
                fontSize: '1.125rem',
                lineHeight: 1.65,
                color: 'var(--color-secondary-text)',
                margin: '0 0 2rem',
                maxWidth: '540px',
              }}
            >
              Analyze your resume, benchmark against enterprise ATS algorithms, and discover high-impact career opportunities precision-matched to your technical profile.
            </p>

            {/* CTAs */}
            <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap', alignItems: 'center', marginBottom: '2.5rem' }}>
              <Link to="/register" className="btn btn-primary btn-lg">
                <span>Get Started Free</span>
                <ArrowRightIcon width={16} height={16} />
              </Link>
              <Link to="/jobs" className="btn btn-secondary btn-lg">
                <SearchIcon width={16} height={16} />
                <span>Explore Open Roles</span>
              </Link>
            </div>

            {/* Trust Indicators */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '1rem',
                paddingTop: '1.75rem',
                borderTop: '1px solid var(--color-soft-stone)',
              }}
            >
              <div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--color-ink-navy)' }}>94%</div>
                <div style={{ fontSize: '0.78125rem', color: 'var(--color-secondary-text)' }}>ATS Precision Fit</div>
              </div>
              <div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--color-teal)' }}>100%</div>
                <div style={{ fontSize: '0.78125rem', color: 'var(--color-secondary-text)' }}>Real-Time Parsing</div>
              </div>
              <div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--color-coral)' }}>6 Stages</div>
                <div style={{ fontSize: '0.78125rem', color: 'var(--color-secondary-text)' }}>Recruitment Funnel</div>
              </div>
            </div>
          </div>

          {/* Right: Realistic Commercial SaaS Product Preview */}
          <div
            style={{
              background: 'var(--color-surface-white)',
              border: '1px solid var(--color-soft-stone)',
              borderRadius: '20px',
              boxShadow: '0 20px 45px rgba(17, 24, 39, 0.08), 0 1px 3px rgba(17, 24, 39, 0.04)',
              overflow: 'hidden',
            }}
          >
            {/* Window title bar */}
            <div
              style={{
                background: 'var(--color-deep-navy)',
                padding: '0.85rem 1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                color: '#FFFFFF',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#EF4444' }} />
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#F59E0B' }} />
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10B981' }} />
                <span style={{ marginLeft: '0.65rem', fontSize: '0.75rem', fontWeight: 600, color: '#94A3B8' }}>
                  candidate-diagnostics.ai-portal.app
                </span>
              </div>
              <div
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  color: 'var(--color-teal)',
                  background: 'rgba(32, 184, 165, 0.15)',
                  padding: '0.15rem 0.55rem',
                  borderRadius: 'var(--radius-full)',
                }}
              >
                Gemini 1.5 Live
              </div>
            </div>

            {/* Preview Body */}
            <div style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1.25rem', background: '#FFFFFF' }}>
              {/* ATS Score Header */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '1.25rem',
                  background: 'var(--color-warm-ivory)',
                  borderRadius: '14px',
                  border: '1px solid var(--color-soft-stone)',
                }}
              >
                <div>
                  <span style={{ fontSize: '0.725rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-secondary-text)' }}>
                    ATS Readiness Benchmark
                  </span>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-ink-navy)', marginTop: '0.2rem' }}>
                    Senior Full-Stack Engineer
                  </div>
                  <span style={{ fontSize: '0.78125rem', color: 'var(--color-teal)', fontWeight: 600 }}>
                    &bull; Enterprise Ready &middot; High Recruiter Visibility
                  </span>
                </div>

                <div
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    background: 'var(--color-teal-light)',
                    border: '2px solid var(--color-teal)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--color-teal-dark)',
                    lineHeight: 1,
                  }}
                >
                  <span style={{ fontSize: '1.35rem', fontWeight: 800 }}>92</span>
                  <span style={{ fontSize: '0.6rem', fontWeight: 600 }}>/100</span>
                </div>
              </div>

              {/* Detected Skills Chips */}
              <div>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-secondary-text)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Extracted Core Skills
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.45rem' }}>
                  {['React 19', 'TypeScript', 'Node.js', 'FastAPI', 'PostgreSQL', 'Docker', 'Gemini AI', 'GraphQL'].map((skill) => (
                    <span
                      key={skill}
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        color: 'var(--color-ink-navy)',
                        background: 'var(--color-warm-ivory)',
                        border: '1px solid var(--color-soft-stone)',
                        borderRadius: '6px',
                        padding: '0.2rem 0.55rem',
                      }}
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              {/* Matched Job Card Simulation */}
              <div
                style={{
                  padding: '1.15rem',
                  border: '1px solid var(--color-soft-stone)',
                  borderRadius: '12px',
                  background: 'var(--color-surface-white)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  boxShadow: 'var(--shadow-xs)',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--color-ink-navy)' }}>
                      Staff AI Systems Architect
                    </span>
                    <span
                      style={{
                        background: 'var(--color-coral-light)',
                        color: 'var(--color-coral-dark)',
                        fontSize: '0.7rem',
                        fontWeight: 800,
                        padding: '0.15rem 0.5rem',
                        borderRadius: 'var(--radius-full)',
                      }}
                    >
                      94% Match
                    </span>
                  </div>
                  <span style={{ fontSize: '0.8rem', color: 'var(--color-secondary-text)' }}>
                    Stripe Technologies &middot; Remote &middot; $180k–$220k
                  </span>
                </div>

                <span
                  style={{
                    background: 'var(--color-coral)',
                    color: '#FFFFFF',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    padding: '0.35rem 0.75rem',
                    borderRadius: '6px',
                  }}
                >
                  Direct Match
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          SECTION 3: THREE VALUE PROPOSITIONS
          ══════════════════════════════════════════════════════════════════ */}
      <section style={{ padding: '4rem 1.5rem', maxWidth: '1280px', margin: '0 auto' }}>
        <div style={{ textAlign: 'center', maxWidth: '640px', margin: '0 auto 3rem' }}>
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              color: 'var(--color-coral)',
              marginBottom: '0.5rem',
              display: 'block',
            }}
          >
            Core Architecture
          </span>
          <h2 style={{ fontSize: '2.25rem', fontWeight: 800, color: 'var(--color-ink-navy)', letterSpacing: '-0.03em' }}>
            Built for Modern Recruitment Intelligence
          </h2>
          <p style={{ color: 'var(--color-secondary-text)', fontSize: '1rem', marginTop: '0.5rem' }}>
            A unified full-stack ecosystem bridging candidate talent with high-growth engineering teams.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.75rem' }}>
          <div
            style={{
              background: 'var(--color-surface-white)',
              border: '1px solid var(--color-soft-stone)',
              borderRadius: '16px',
              padding: '2rem',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '10px',
                background: 'var(--color-teal-light)',
                color: 'var(--color-teal-dark)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1.25rem',
              }}
            >
              <SparklesIcon width={24} height={24} />
            </div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-ink-navy)', marginBottom: '0.5rem' }}>
              1. AI Resume Diagnostics
            </h3>
            <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.925rem', lineHeight: 1.6 }}>
              Deep multi-factor semantic resume evaluation powered by Google Gemini, generating ATS readiness scores, detected skill trees, and prioritized resume improvement actions.
            </p>
          </div>

          <div
            style={{
              background: 'var(--color-surface-white)',
              border: '1px solid var(--color-soft-stone)',
              borderRadius: '16px',
              padding: '2rem',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '10px',
                background: 'var(--color-coral-light)',
                color: 'var(--color-coral-dark)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1.25rem',
              }}
            >
              <TargetIcon width={24} height={24} />
            </div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-ink-navy)', marginBottom: '0.5rem' }}>
              2. Intelligent Job Discovery
            </h3>
            <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.925rem', lineHeight: 1.6 }}>
              Dynamic vacancy exploration with automated skill-compatibility percentages, custom cover note integration, and structured bookmark workflows.
            </p>
          </div>

          <div
            style={{
              background: 'var(--color-surface-white)',
              border: '1px solid var(--color-soft-stone)',
              borderRadius: '16px',
              padding: '2rem',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '10px',
                background: 'rgba(23, 37, 84, 0.08)',
                color: 'var(--color-deep-navy)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1.25rem',
              }}
            >
              <UsersIcon width={24} height={24} />
            </div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-ink-navy)', marginBottom: '0.5rem' }}>
              3. Recruiter Pipeline Suite
            </h3>
            <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.925rem', lineHeight: 1.6 }}>
              End-to-end applicant tracking, automated candidate ranking by AI compatibility score, and multi-stage status management from Applied to Offer.
            </p>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          SECTION 4: HOW IT WORKS (3 SEQUENTIAL STEPS)
          ══════════════════════════════════════════════════════════════════ */}
      <section id="how-it-works" style={{ padding: '4rem 1.5rem', background: '#FFFFFF', borderTop: '1px solid var(--color-soft-stone)', borderBottom: '1px solid var(--color-soft-stone)' }}>
        <div style={{ maxWidth: '1280px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', maxWidth: '640px', margin: '0 auto 3.5rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--color-coral)' }}>
              Seamless Experience
            </span>
            <h2 style={{ fontSize: '2.25rem', fontWeight: 800, color: 'var(--color-ink-navy)', letterSpacing: '-0.03em', marginTop: '0.35rem' }}>
              How It Works in 3 Clear Steps
            </h2>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '2.5rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--color-deep-navy)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.1rem' }}>
                1
              </div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--color-ink-navy)' }}>
                Upload Your Resume
              </h3>
              <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.925rem', lineHeight: 1.6 }}>
                Submit your active PDF resume document. Our parser immediately reads experience, credentials, and projects into structured metadata.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--color-coral)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.1rem' }}>
                2
              </div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--color-ink-navy)' }}>
                Get AI-Powered Diagnostics
              </h3>
              <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.925rem', lineHeight: 1.6 }}>
                Google Gemini evaluates your ATS readiness across nine core criteria, detecting technical skills, key strengths, and missing keywords.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--color-teal)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.1rem' }}>
                3
              </div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--color-ink-navy)' }}>
                Apply &amp; Track in Real-Time
              </h3>
              <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.925rem', lineHeight: 1.6 }}>
                Discover verified positions with live match percentages, apply directly with custom cover statements, and monitor your hiring pipeline.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          SECTION 5: FEATURES BENTO GRID
          ══════════════════════════════════════════════════════════════════ */}
      <section id="features" style={{ padding: '5rem 1.5rem', maxWidth: '1280px', margin: '0 auto' }}>
        <div style={{ textAlign: 'center', maxWidth: '640px', margin: '0 auto 3rem' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--color-coral)' }}>
            Comprehensive Capabilities
          </span>
          <h2 style={{ fontSize: '2.25rem', fontWeight: 800, color: 'var(--color-ink-navy)', letterSpacing: '-0.03em', marginTop: '0.35rem' }}>
            Enterprise ATS &amp; Talent Platform
          </h2>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
          <div style={{ background: '#FFFFFF', border: '1px solid var(--color-soft-stone)', borderRadius: '16px', padding: '2rem', boxShadow: 'var(--shadow-card)' }}>
            <FileTextIcon width={24} height={24} style={{ color: 'var(--color-coral)', marginBottom: '0.75rem' }} />
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-ink-navy)', marginBottom: '0.35rem' }}>Nine-Category ATS Scoring</h3>
            <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.875rem', lineHeight: 1.6 }}>
              In-depth breakdown across contact info, structure, keywords, experience, and achievements.
            </p>
          </div>

          <div style={{ background: '#FFFFFF', border: '1px solid var(--color-soft-stone)', borderRadius: '16px', padding: '2rem', boxShadow: 'var(--shadow-card)' }}>
            <TargetIcon width={24} height={24} style={{ color: 'var(--color-teal)', marginBottom: '0.75rem' }} />
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-ink-navy)', marginBottom: '0.35rem' }}>Automatic Skill Extraction</h3>
            <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.875rem', lineHeight: 1.6 }}>
              Detects programming languages, frameworks, cloud platforms, and architecture patterns from raw PDFs.
            </p>
          </div>

          <div style={{ background: '#FFFFFF', border: '1px solid var(--color-soft-stone)', borderRadius: '16px', padding: '2rem', boxShadow: 'var(--shadow-card)' }}>
            <TrendingUpIcon width={24} height={24} style={{ color: 'var(--color-deep-navy)', marginBottom: '0.75rem' }} />
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-ink-navy)', marginBottom: '0.35rem' }}>Automated Match Percentages</h3>
            <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.875rem', lineHeight: 1.6 }}>
              Computes real-time cosine fit between candidate resumes and specific role requirements.
            </p>
          </div>

          <div style={{ background: '#FFFFFF', border: '1px solid var(--color-soft-stone)', borderRadius: '16px', padding: '2rem', boxShadow: 'var(--shadow-card)' }}>
            <LayersIcon width={24} height={24} style={{ color: 'var(--color-coral)', marginBottom: '0.75rem' }} />
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-ink-navy)', marginBottom: '0.35rem' }}>Recruiter Stage Controller</h3>
            <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.875rem', lineHeight: 1.6 }}>
              Move applicants through Applied, Under Review, Shortlisted, Interview, and Offer stages.
            </p>
          </div>

          <div style={{ background: '#FFFFFF', border: '1px solid var(--color-soft-stone)', borderRadius: '16px', padding: '2rem', boxShadow: 'var(--shadow-card)' }}>
            <ShieldCheckIcon width={24} height={24} style={{ color: 'var(--color-teal)', marginBottom: '0.75rem' }} />
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-ink-navy)', marginBottom: '0.35rem' }}>Role-Based Isolation</h3>
            <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.875rem', lineHeight: 1.6 }}>
              Secure JWT authentication with dedicated workspaces for Job Seekers and Hiring Managers.
            </p>
          </div>

          <div style={{ background: '#FFFFFF', border: '1px solid var(--color-soft-stone)', borderRadius: '16px', padding: '2rem', boxShadow: 'var(--shadow-card)' }}>
            <BriefcaseIcon width={24} height={24} style={{ color: 'var(--color-deep-navy)', marginBottom: '0.75rem' }} />
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-ink-navy)', marginBottom: '0.35rem' }}>Employer Brand Portal</h3>
            <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.875rem', lineHeight: 1.6 }}>
              Public company profiles showcasing mission, verified headquarters, and live openings.
            </p>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          SECTION 6 & 7: CANDIDATE & RECRUITER EXPERIENCES
          ══════════════════════════════════════════════════════════════════ */}
      <section id="candidates" style={{ padding: '4rem 1.5rem', background: '#FFFFFF', borderTop: '1px solid var(--color-soft-stone)' }}>
        <div style={{ maxWidth: '1280px', margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '3rem', alignItems: 'center' }}>
          <div>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--color-coral)' }}>
              Candidate Experience
            </span>
            <h2 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-ink-navy)', letterSpacing: '-0.03em', margin: '0.35rem 0 1rem' }}>
              Your Complete AI Career Toolkit
            </h2>
            <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.95rem', lineHeight: 1.65, marginBottom: '1.5rem' }}>
              Stop submitting resumes into black holes. Receive actionable diagnostics, benchmark your ATS score, and apply to roles where you stand out.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginBottom: '1.75rem' }}>
              {['Instant ATS score and readiness evaluation', 'Interactive skill gap insights', 'Personalized job recommendations', 'Real-time application pipeline tracking'].map((item) => (
                <div key={item} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', color: 'var(--color-ink-navy)', fontWeight: 600 }}>
                  <CheckIcon width={16} height={16} style={{ color: 'var(--color-teal)' }} />
                  <span>{item}</span>
                </div>
              ))}
            </div>
            <Link to="/register" className="btn btn-primary">
              <span>Create Candidate Account</span>
              <ArrowRightIcon width={14} height={14} />
            </Link>
          </div>

          <div id="recruiters" style={{ background: 'var(--color-warm-ivory)', border: '1px solid var(--color-soft-stone)', borderRadius: '18px', padding: '2.25rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--color-teal)' }}>
              Recruiter Experience
            </span>
            <h2 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-ink-navy)', letterSpacing: '-0.03em', margin: '0.35rem 0 1rem' }}>
              Hire Top Talent Faster
            </h2>
            <p style={{ color: 'var(--color-secondary-text)', fontSize: '0.95rem', lineHeight: 1.65, marginBottom: '1.5rem' }}>
              Post openings, manage candidate submissions, and review automated AI match scores to identify the most qualified engineers in seconds.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginBottom: '1.75rem' }}>
              {['Smart job creation with live skill tagging', 'Automated candidate ranking by Gemini ATS score', 'One-click pipeline stage updates', 'Verified organization branding'].map((item) => (
                <div key={item} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', color: 'var(--color-ink-navy)', fontWeight: 600 }}>
                  <CheckIcon width={16} height={16} style={{ color: 'var(--color-coral)' }} />
                  <span>{item}</span>
                </div>
              ))}
            </div>
            <Link to="/register" className="btn btn-navy">
              <span>Create Recruiter Account</span>
              <ArrowRightIcon width={14} height={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          SECTION 8: FINAL FULL-WIDTH CTA BANNER
          ══════════════════════════════════════════════════════════════════ */}
      <section style={{ padding: '5rem 1.5rem', background: 'var(--color-deep-navy)', color: '#FFFFFF', textAlign: 'center' }}>
        <div style={{ maxWidth: '720px', margin: '0 auto' }}>
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              background: 'rgba(255, 112, 88, 0.2)',
              color: 'var(--color-coral)',
              padding: '0.25rem 0.85rem',
              borderRadius: 'var(--radius-full)',
              display: 'inline-block',
              marginBottom: '1rem',
            }}
          >
            Launch Your Career Tech Journey
          </span>
          <h2 style={{ fontSize: '2.5rem', fontWeight: 800, color: '#FFFFFF', letterSpacing: '-0.03em', margin: '0 0 1rem' }}>
            Ready to Optimize Your Resume &amp; Discover Matched Roles?
          </h2>
          <p style={{ color: '#CBD5E1', fontSize: '1.05rem', lineHeight: 1.6, margin: '0 0 2rem' }}>
            Join thousands of software engineers and recruiting leaders leveraging AI recruitment intelligence today.
          </p>
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/register" className="btn btn-primary btn-lg">
              <span>Get Started Free</span>
              <ArrowRightIcon width={16} height={16} />
            </Link>
            <Link to="/login" className="btn btn-secondary btn-lg" style={{ background: 'transparent', color: '#FFFFFF', borderColor: 'rgba(255, 255, 255, 0.25)' }}>
              Sign In to Portal
            </Link>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          SECTION 9: COMMERCIAL FOOTER
          ══════════════════════════════════════════════════════════════════ */}
      <footer id="about" style={{ padding: '4rem 1.5rem 2rem', background: 'var(--color-ink-navy)', color: '#94A3B8', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
        <div style={{ maxWidth: '1280px', margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '3rem', marginBottom: '3rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', color: '#FFFFFF', fontWeight: 800, fontSize: '1.1rem', marginBottom: '0.85rem' }}>
              <span style={{ width: '28px', height: '28px', borderRadius: '6px', background: 'var(--color-coral)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <BoltIcon width={16} height={16} />
              </span>
              <span>AI Job Portal</span>
            </div>
            <p style={{ fontSize: '0.875rem', lineHeight: 1.6, color: '#94A3B8' }}>
              Next-generation career platform and ATS candidate intelligence powered by Google Gemini 1.5 Pro.
            </p>
          </div>

          <div>
            <div style={{ color: '#FFFFFF', fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.85rem' }}>Platform</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.85rem' }}>
              <a href="#features" style={{ color: '#94A3B8', textDecoration: 'none' }}>Features</a>
              <a href="#how-it-works" style={{ color: '#94A3B8', textDecoration: 'none' }}>How It Works</a>
              <Link to="/jobs" style={{ color: '#94A3B8', textDecoration: 'none' }}>Job Board</Link>
            </div>
          </div>

          <div>
            <div style={{ color: '#FFFFFF', fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.85rem' }}>Solutions</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.85rem' }}>
              <Link to="/register" style={{ color: '#94A3B8', textDecoration: 'none' }}>For Candidates</Link>
              <Link to="/register" style={{ color: '#94A3B8', textDecoration: 'none' }}>For Recruiters</Link>
              <Link to="/candidate/analysis" style={{ color: '#94A3B8', textDecoration: 'none' }}>ATS Analysis</Link>
            </div>
          </div>

          <div>
            <div style={{ color: '#FFFFFF', fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.85rem' }}>Security &amp; Status</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: 'var(--color-teal)' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--color-teal)' }} />
                <span>All Systems Operational</span>
              </div>
              <span style={{ color: '#64748B' }}>OAuth 2.0 &amp; JWT Protected</span>
            </div>
          </div>
        </div>

        <div style={{ maxWidth: '1280px', margin: '0 auto', paddingTop: '1.5rem', borderTop: '1px solid rgba(255, 255, 255, 0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', fontSize: '0.8125rem' }}>
          <span>&copy; {new Date().getFullYear()} AI Job Portal &middot; Designed for High-Impact Software Engineering Careers.</span>
          <span style={{ color: 'var(--color-coral)' }}>Powered by Google Gemini 1.5 Pro</span>
        </div>
      </footer>
    </div>
  );
}
