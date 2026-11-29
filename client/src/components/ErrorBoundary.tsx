import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an unhandled rendering error:', error, errorInfo);
    this.setState({ errorInfo });
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div
          style={{
            minHeight: '60vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '3rem 1.5rem',
            textAlign: 'center',
            background: 'var(--color-warm-ivory, #F5F3FF)',
            color: 'var(--color-ink-navy, #17152B)',
          }}
        >
          <div
            style={{
              background: 'var(--color-surface-white, #FFFFFF)',
              border: '1px solid var(--color-soft-stone, #E8E4F0)',
              borderRadius: '16px',
              padding: '2.5rem',
              maxWidth: '560px',
              width: '100%',
              boxShadow: '0 10px 30px rgba(23, 21, 43, 0.06)',
            }}
          >
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: 'rgba(139, 92, 246, 0.12)',
                color: 'var(--color-coral, #8B5CF6)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1.25rem',
              }}
            >
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>

            <h2
              style={{
                fontSize: '1.5rem',
                fontWeight: 800,
                color: 'var(--color-ink-navy, #17152B)',
                margin: '0 0 0.5rem',
                letterSpacing: '-0.02em',
              }}
            >
              Something Went Wrong
            </h2>

            <p
              style={{
                fontSize: '0.925rem',
                color: 'var(--color-secondary-text, #716D83)',
                lineHeight: 1.6,
                margin: '0 0 1.75rem',
              }}
            >
              An unexpected display error occurred while rendering this view. Your session and account data remain completely safe.
            </p>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                onClick={this.handleReset}
                className="btn btn-primary"
                style={{
                  background: 'var(--color-coral, #8B5CF6)',
                  borderColor: 'var(--color-coral, #8B5CF6)',
                  color: '#FFFFFF',
                  padding: '0.6rem 1.25rem',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  borderRadius: '8px',
                  cursor: 'pointer',
                }}
              >
                Try Again
              </button>
              <a
                href="/dashboard"
                className="btn btn-secondary"
                style={{
                  background: 'var(--color-surface-white, #FFFFFF)',
                  border: '1px solid var(--color-soft-stone, #E8E4F0)',
                  color: 'var(--color-deep-navy, #17152B)',
                  padding: '0.6rem 1.25rem',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  borderRadius: '8px',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
              >
                Return to Dashboard
              </a>
            </div>

            {this.state.error && (
              <details
                style={{
                  marginTop: '1.75rem',
                  textAlign: 'left',
                  background: 'var(--color-warm-ivory, #F5F3FF)',
                  border: '1px solid var(--color-soft-stone, #E8E4F0)',
                  borderRadius: '8px',
                  padding: '0.75rem 1rem',
                  fontSize: '0.75rem',
                  color: 'var(--color-ink-navy, #17152B)',
                }}
              >
                <summary style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--color-secondary-text, #716D83)' }}>
                  Technical Diagnostic Details
                </summary>
                <pre style={{ margin: '0.5rem 0 0', overflowX: 'auto', whiteSpace: 'pre-wrap', color: 'var(--color-coral, #8B5CF6)' }}>
                  {this.state.error.toString()}
                  {this.state.errorInfo?.componentStack}
                </pre>
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
