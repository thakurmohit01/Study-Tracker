import {
  Bell,
  BellRing,
  BookOpenCheck,
  GraduationCap,
  LayoutDashboard,
  MessageSquare,
  Moon,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { AuthLayout } from './components/auth/AuthLayout.jsx';
import { ForgotPassword } from './components/auth/ForgotPassword.jsx';
import { LoginForm } from './components/auth/LoginForm.jsx';
import { SignUpForm } from './components/auth/SignUpForm.jsx';
import { SidebarUserCard } from './components/SidebarUserCard.jsx';
import { VoiceCallOverlay } from './components/chat/VoiceCallOverlay.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ChatProvider, useChat } from './context/ChatContext.jsx';
import { StudyProvider, useStudy } from './context/StudyContext.jsx';
import { ChatPage } from './pages/ChatPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { JournalPage } from './pages/JournalPage.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';
import { RemindersPage } from './pages/RemindersPage.jsx';
import { TimerPage } from './pages/TimerPage.jsx';

function AuthScreen() {
  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'forgot'

  if (mode === 'forgot') {
    return (
      <AuthLayout
        title="Reset password"
        subtitle="Enter your account email and we will send reset instructions.">
        <ForgotPassword onBack={() => setMode('login')} />
      </AuthLayout>
    );
  }

  if (mode === 'signup') {
    return (
      <AuthLayout
        title="Create your account"
        subtitle="Track study sessions, reminders, and daily goals."
        footer={
          <span>
            Already have an account?{' '}
            <button type="button" className="link-btn" onClick={() => setMode('login')}>
              Log in
            </button>
          </span>
        }>
        <SignUpForm onSwitchToLogin={() => setMode('login')} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to continue your study streak."
      footer={
        <span>
          New here?{' '}
          <button type="button" className="link-btn" onClick={() => setMode('signup')}>
            Create account
          </button>
        </span>
      }>
      <LoginForm onForgotPassword={() => setMode('forgot')} />
    </AuthLayout>
  );
}

function AuthenticatedAppContent() {
  const [tab, setTab] = useState('dashboard');
  const { user } = useAuth();
  const { totalUnread, totalInvitesCount } = useChat();
  const { toast, dismissToast, resolvedMode, toggleMode, setDailyTargetMinutes } = useStudy();

  useEffect(() => {
    setTab('dashboard');
    if (user?.dailyTargetHours) {
      setDailyTargetMinutes(Math.round(Number(user.dailyTargetHours) * 60));
    }
    // Reset to dashboard when active user changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const tabTitleMap = {
    dashboard: 'Dashboard',
    timer: 'Timer',
    reminders: 'Reminders',
    journal: 'Journal & Plan',
    chat: 'Chat',
    profile: 'Profile',
  };

  return (
    <div className="app-shell">
      {toast && (
        <div className="toast-banner">
          <Bell size={18} color="var(--accent)" />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>{toast.title}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{toast.body}</div>
          </div>
          <button
            onClick={dismissToast}
            aria-label="Dismiss notification"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
            <X size={16} />
          </button>
        </div>
      )}

      {/* Mobile-only top header matching mobile app */}
      <header className="mobile-top-header">
        <div className="mobile-top-left">
          <GraduationCap size={21} color="var(--accent)" aria-hidden="true" />
          <span className="mobile-top-title">{tabTitleMap[tab] || 'StudyFlow'}</span>
        </div>

        <div className="mobile-top-right">
          <button
            type="button"
            className="mobile-theme-circle"
            onClick={toggleMode}
            aria-label={resolvedMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
            {resolvedMode === 'dark' ? <Sun size={16} color="var(--warning)" /> : <Moon size={16} />}
          </button>

          <SidebarUserCard
            isActive={tab === 'profile'}
            onOpenProfile={() => setTab('profile')}
          />
        </div>
      </header>

      <aside className="sidebar">
        <div className="brand">
          <GraduationCap size={24} color="var(--accent)" />
          <span>StudyFlow</span>
        </div>

        <button
          className={`nav-btn ${tab === 'dashboard' ? 'active' : ''}`}
          onClick={() => setTab('dashboard')}>
          <LayoutDashboard size={18} /> Dashboard
        </button>
        <button
          className={`nav-btn ${tab === 'timer' ? 'active' : ''}`}
          onClick={() => setTab('timer')}>
          <Timer size={18} /> Timer
        </button>
        <button
          className={`nav-btn ${tab === 'reminders' ? 'active' : ''}`}
          onClick={() => setTab('reminders')}>
          <BellRing size={18} /> Reminders
        </button>
        <button
          className={`nav-btn ${tab === 'journal' ? 'active' : ''}`}
          onClick={() => setTab('journal')}>
          <BookOpenCheck size={18} /> Journal & Plan
        </button>
        <button
          className={`nav-btn ${tab === 'chat' ? 'active' : ''}`}
          onClick={() => setTab('chat')}>
          <MessageSquare size={18} />
          <span>Chat</span>
          {totalUnread > 0 ? (
            <span className="nav-badge" aria-label={`${totalUnread} unread messages`}>
              {totalUnread > 99 ? '99+' : totalUnread}
            </span>
          ) : totalInvitesCount > 0 ? (
            <span className="nav-invite-dot" aria-label={`${totalInvitesCount} pending invites`} />
          ) : null}
        </button>

        <div className="sidebar-bottom">
          <button className="nav-btn" style={{ width: '100%' }} onClick={toggleMode}>
            {resolvedMode === 'dark' ? <Sun size={18} color="var(--warning)" /> : <Moon size={18} />}
            <span>{resolvedMode === 'dark' ? 'Light' : 'Dark'}</span>
          </button>

          <SidebarUserCard
            isActive={tab === 'profile'}
            onOpenProfile={() => setTab('profile')}
          />
        </div>
      </aside>

      <main className={`main-area ${tab === 'chat' ? 'main-area-chat' : ''}`.trim()}>
        {tab === 'dashboard' && <DashboardPage onNavigate={setTab} />}
        {tab === 'timer' && <TimerPage />}
        {tab === 'reminders' && <RemindersPage />}
        {tab === 'journal' && <JournalPage onOpenTimer={() => setTab('timer')} />}
        {tab === 'chat' && <ChatPage />}
        {tab === 'profile' && <ProfilePage />}
      </main>

      {/* Mobile-only bottom tab bar matching mobile app */}
      <nav className="mobile-bottom-tabs" aria-label="Primary navigation">
        <button
          type="button"
          className={`mobile-tab-btn ${tab === 'dashboard' ? 'active' : ''}`}
          onClick={() => setTab('dashboard')}>
          <LayoutDashboard size={20} aria-hidden="true" />
          <span>Dashboard</span>
        </button>
        <button
          type="button"
          className={`mobile-tab-btn ${tab === 'timer' ? 'active' : ''}`}
          onClick={() => setTab('timer')}>
          <Timer size={20} aria-hidden="true" />
          <span>Timer</span>
        </button>
        <button
          type="button"
          className={`mobile-tab-btn ${tab === 'reminders' ? 'active' : ''}`}
          onClick={() => setTab('reminders')}>
          <BellRing size={20} aria-hidden="true" />
          <span>Reminders</span>
        </button>
        <button
          type="button"
          className={`mobile-tab-btn ${tab === 'journal' ? 'active' : ''}`}
          onClick={() => setTab('journal')}>
          <BookOpenCheck size={20} aria-hidden="true" />
          <span>Journal</span>
        </button>
        <button
          type="button"
          className={`mobile-tab-btn ${tab === 'chat' ? 'active' : ''}`}
          onClick={() => setTab('chat')}>
          <span className="mobile-tab-icon-wrap">
            <MessageSquare size={20} aria-hidden="true" />
            {totalUnread > 0 ? (
              <span className="mobile-tab-badge" aria-label={`${totalUnread} unread messages`}>
                {totalUnread > 99 ? '99+' : totalUnread}
              </span>
            ) : totalInvitesCount > 0 ? (
              <span className="mobile-tab-badge" aria-label={`${totalInvitesCount} pending invites`}>
                !
              </span>
            ) : null}
          </span>
          <span>Chat</span>
        </button>
      </nav>

      <VoiceCallOverlay />
    </div>
  );
}

function AuthenticatedApp() {
  return (
    <ChatProvider>
      <AuthenticatedAppContent />
    </ChatProvider>
  );
}

function AppGate() {
  const { user, isCheckingSession } = useAuth();

  if (isCheckingSession) {
    return (
      <div className="auth-page" role="status" aria-live="polite">
        <div className="auth-loading-card card">
          <GraduationCap size={28} color="var(--accent)" aria-hidden="true" />
          <div style={{ fontWeight: 700, fontSize: 16 }}>StudyFlow</div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Loading your session…</div>
        </div>
      </div>
    );
  }

  return user ? <AuthenticatedApp /> : <AuthScreen />;
}

export default function App() {
  return (
    <AuthProvider>
      <StudyProvider>
        <AppGate />
      </StudyProvider>
    </AuthProvider>
  );
}
