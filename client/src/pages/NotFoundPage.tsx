import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';
import { ArrowLeftIcon, BoltIcon } from '../components/icons/Icons.js';

export default function NotFoundPage() {
  const { isAuthenticated, user } = useAuth();
  const destination = isAuthenticated
    ? user?.role === 'recruiter'
      ? '/recruiter/dashboard'
      : '/dashboard'
    : '/';

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--color-warm-ivory, #F5F3FF)',
        padding: '2rem 1rem',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          background: 'var(--color-surface-white, #FFFFFF)',
          border: '1px solid var(--color-soft-stone, #E8E4F0)',
          borderRadius: '20px',
          padding: '3.5rem 2.5rem',
          maxWidth: '520px',
          width: '100%',
          boxShadow: '0 12px 36px rgba(23, 21, 43, 0.06)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            width: '64px',
            height: '64px',
            borderRadius: '16px',
            background: 'var(--color-deep-navy, #17152B)',
            color: 'var(--color-coral, #8B5CF6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '1.5rem',
            boxShadow: '0 8px 20px rgba(23, 21, 43, 0.25)',
          }}
        >
          <BoltIcon width={32} height={32} />
        </div>

        <span
          style={{
            fontSize: '0.8125rem',
            fontWeight: 800,
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            color: 'var(--color-coral, #8B5CF6)',
            background: 'rgba(139, 92, 246, 0.12)',
            padding: '0.25rem 0.75rem',
            borderRadius: '9999px',
            marginBottom: '0.85rem',
          }}
        >
          404 &middot; Page Not Found
        </span>

        <h1
          style={{
            fontSize: '2rem',
            fontWeight: 800,
            color: 'var(--color-ink-navy, #17152B)',
            margin: '0 0 0.75rem',
            letterSpacing: '-0.03em',
          }}
        >
          Lost in the Career Path
        </h1>

        <p
          style={{
            color: 'var(--color-secondary-text, #716D83)',
            fontSize: '0.95rem',
            lineHeight: 1.6,
            margin: '0 0 2rem',
          }}
        >
          The page or requisition link you followed does not exist, has been archived, or was moved to another location.
        </p>

        <Link
          to={destination}
          className="btn btn-primary"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.75rem 1.75rem',
            fontWeight: 700,
            fontSize: '0.925rem',
          }}
        >
          <ArrowLeftIcon width={16} height={16} />
          <span>{isAuthenticated ? 'Return to Workspace' : 'Back to Home'}</span>
        </Link>
      </div>
    </div>
  );
}
