import { type ReactNode, useState } from 'react';
import { NavLink, useNavigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';
import {
  BoltIcon,
  BriefcaseIcon,
  FileTextIcon,
  SparklesIcon,
  UserIcon,
  BookmarkIcon,
  BuildingIcon,
  LayersIcon,
  LogoutIcon,
  MenuIcon,
  BellIcon,
} from './icons/Icons.js';
import NotificationDropdown from './NotificationDropdown.js';
import ThemeToggle from './ThemeToggle.js';

interface Props {
  children?: ReactNode;
}

interface NavItem {
  to: string;
  label: string;
  icon: 'dashboard' | 'jobs' | 'applications' | 'saved' | 'profile' | 'resume' | 'analysis' | 'company' | 'notifications';
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const CANDIDATE_SECTIONS: NavSection[] = [
  {
    title: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
      { to: '/jobs', label: 'Job Board', icon: 'jobs' },
      { to: '/applications', label: 'My Applications', icon: 'applications' },
      { to: '/saved-jobs', label: 'Saved Jobs', icon: 'saved' },
      { to: '/notifications', label: 'Notifications', icon: 'notifications' },
    ],
  },
  {
    title: 'AI & Profile',
    items: [
      { to: '/candidate/profile', label: 'My Profile', icon: 'profile' },
      { to: '/candidate/resume', label: 'Upload Resume', icon: 'resume' },
      { to: '/candidate/analysis', label: 'AI Resume Analysis', icon: 'analysis' },
    ],
  },
];

const RECRUITER_SECTIONS: NavSection[] = [
  {
    title: 'Recruiter Suite',
    items: [
      { to: '/recruiter/dashboard', label: 'Dashboard', icon: 'dashboard' },
      { to: '/recruiter/jobs', label: 'Job Management', icon: 'jobs' },
      { to: '/recruiter/company', label: 'Company Profile', icon: 'company' },
      { to: '/notifications', label: 'Notifications', icon: 'notifications' },
    ],
  },
];

function RenderNavIcon({ name }: { name: NavItem['icon'] }) {
  switch (name) {
    case 'dashboard':
      return <LayersIcon width={17} height={17} />;
    case 'jobs':
      return <BriefcaseIcon width={17} height={17} />;
    case 'applications':
      return <FileTextIcon width={17} height={17} />;
    case 'saved':
      return <BookmarkIcon width={17} height={17} />;
    case 'profile':
      return <UserIcon width={17} height={17} />;
    case 'resume':
      return <FileTextIcon width={17} height={17} />;
    case 'analysis':
      return <SparklesIcon width={17} height={17} />;
    case 'company':
      return <BuildingIcon width={17} height={17} />;
    case 'notifications':
      return <BellIcon width={17} height={17} />;
    default:
      return <LayersIcon width={17} height={17} />;
  }
}

export default function AppLayout({ children }: Props) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isRecruiter = user?.role === 'recruiter';
  const sections = isRecruiter ? RECRUITER_SECTIONS : CANDIDATE_SECTIONS;

  // Active page title calculation for breadcrumb with sub-route support
  let activePageName = 'Overview';
  if (location.pathname.startsWith('/jobs/')) {
    activePageName = 'Job Requisition Details';
  } else if (location.pathname.includes('/applicants')) {
    activePageName = 'Candidate Applicants';
  } else if (location.pathname.endsWith('/edit')) {
    activePageName = 'Edit Job Requisition';
  } else if (location.pathname.endsWith('/new')) {
    activePageName = 'Create Job Listing';
  } else {
    for (const sec of sections) {
      const match = sec.items.find((item) => item.to === location.pathname);
      if (match) {
        activePageName = match.label;
        break;
      }
    }
  }

  function handleLogout() {
    logout();
    navigate('/', { replace: true });
  }

  return (
    <div className="workspace-shell">
      {/* Mobile Backdrop */}
      <div
        className={`workspace-backdrop ${mobileOpen ? 'workspace-backdrop--open' : ''}`}
        onClick={() => setMobileOpen(false)}
        aria-hidden="true"
      />

      {/* ── Fixed Left Sidebar: Deep Navy Identity ───────────────────── */}
      <aside className={`workspace-sidebar ${mobileOpen ? 'workspace-sidebar--open' : ''}`}>
        {/* Brand Header */}
        <div className="workspace-sidebar-header">
          <NavLink
            to={isRecruiter ? '/recruiter/dashboard' : '/dashboard'}
            className="workspace-brand"
            onClick={() => setMobileOpen(false)}
          >
            <span className="workspace-brand-icon">
              <BoltIcon width={18} height={18} />
            </span>
            <span>AI Job Portal</span>
          </NavLink>
          <span className="workspace-role-pill">
            {isRecruiter ? 'Recruiter' : 'Candidate'}
          </span>
        </div>

        {/* Sidebar Nav Items */}
        <div className="workspace-sidebar-body">
          {sections.map((section) => (
            <div key={section.title}>
              <div className="workspace-nav-section-title">{section.title}</div>
              <div className="workspace-nav-group">
                {section.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `workspace-nav-item ${isActive ? 'workspace-nav-item--active' : ''}`
                    }
                  >
                    <span className="workspace-nav-icon">
                      <RenderNavIcon name={item.icon} />
                    </span>
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Sidebar User Profile Footer */}
        <div className="workspace-sidebar-footer">
          <div className="workspace-user-profile">
            <span className="workspace-user-avatar" title={user?.email ?? ''}>
              {user?.email?.charAt(0).toUpperCase() || 'U'}
            </span>
            <div className="workspace-user-details">
              <div className="workspace-user-email" title={user?.email ?? ''}>
                {user?.email ?? 'User'}
              </div>
              <div className="workspace-user-sub">{user?.role || 'Member'}</div>
            </div>
          </div>
          <button
            className="workspace-logout-btn"
            onClick={handleLogout}
            title="Sign out of portal"
            aria-label="Sign out"
          >
            <LogoutIcon width={16} height={16} />
          </button>
        </div>
      </aside>

      {/* ── Content Frame: Warm Ivory Canvas ─────────────────────────── */}
      <div className="workspace-content">
        {/* Topbar */}
        <header className="workspace-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <button
              className="workspace-mobile-toggle"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle navigation menu"
            >
              <MenuIcon width={18} height={18} />
            </button>

            <nav className="workspace-breadcrumb" aria-label="Breadcrumb">
              <span>{isRecruiter ? 'Recruiter Suite' : 'Candidate Workspace'}</span>
              <span style={{ color: 'var(--color-stone-muted)' }}>/</span>
              <span className="workspace-breadcrumb-current">{activePageName}</span>
            </nav>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <NotificationDropdown />
            <ThemeToggle />

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                fontSize: '0.75rem',
                fontWeight: 700,
                color: 'var(--color-teal-dark)',
                background: 'var(--color-teal-light)',
                border: '1px solid var(--color-teal-border)',
                padding: '0.22rem 0.75rem',
                borderRadius: 'var(--radius-full)',
              }}
            >
              <span
                style={{
                  display: 'inline-block',
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  background: 'var(--color-teal)',
                }}
              />
              <span>Gemini AI Connected</span>
            </div>
          </div>
        </header>

        {/* Main Canvas */}
        <main className="workspace-main">
          {children ?? <Outlet />}
        </main>

        {/* Workspace Footer */}
        <footer className="workspace-footer">
          <span>AI Job Portal &copy; {new Date().getFullYear()} &middot; AI Recruitment &amp; ATS Platform</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: 'var(--color-teal-dark)', fontWeight: 600 }}>
            <SparklesIcon width={14} height={14} />
            <span>Powered by Google Gemini</span>
          </span>
        </footer>
      </div>
    </div>
  );
}
