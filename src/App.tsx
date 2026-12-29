import { ThemeProvider } from '@emotion/react';
import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';

import { MetronomeProvider, useMetronome } from '@features/Metronome/context/MetronomeProvider';
import Metronome from '@features/Metronome/Metronome';

import { AccountPanel } from './components/AccountPanel';
import { AppNav, ViewType } from './components/AppNav';
import { ResetPasswordDialog } from './components/Auth/ResetPasswordDialog';
import { CoachStage } from './components/CoachStage';
import { FeedbackPanel } from './components/FeedbackPanel';
import { GlobalPlaybackControls } from './components/GlobalPlaybackControls';
import { GuideView } from './components/GuideView';
import JournalView from './components/Journal/JournalView';
import { ReflectionPrompt } from './components/Journal/ReflectionPrompt';
import { SessionRunner } from './components/SessionRunner';
import StageView from './components/StageView';
import { UpdateBar } from './components/UpdateBar';
import { AuthProvider } from './context/AuthContext';
import { JournalProvider, useJournal } from './context/JournalContext';
import { SessionProvider, useSession } from './context/SessionContext';
import { TimerProvider } from './context/TimerContext';
import { ToastProvider } from './context/ToastContext';
import { useAppUpdate } from './hooks/useAppUpdate';
import { usePlayingAnalytics } from './hooks/usePlayingAnalytics';
import PrivacyPage from './pages/PrivacyPage';
import TermsPage from './pages/TermsPage';
import './App.css';
import { theme } from './styles/theme';
import './styles/fonts.css';
import './styles/variables.css';
import { track } from './utils/analytics';
import { initViewportHeight } from './utils/viewportHeight';

// Catalog, Sessions and Inbox are shelved (see vite.config.mts)
const PracticeLibrary = __PRACTICE_LIBRARY__
  ? lazy(() => import('./components/views/PracticeLibrary'))
  : null;

const AppInner: React.FC = () => {
  // Center stage is a swappable view region; the sidebar is persistent nav
  // (JAK-50). The metronome is one view alongside the Journal.
  const [activeView, setActiveView] = useState<ViewType>('metronome');
  const [accountOpen, setAccountOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [authView, setAuthView] = useState<'signin' | 'forgot'>('signin');
  const { sessionPhase, activeSession } = useSession();
  // A guided lesson run takes over center stage (CoachStage) regardless of
  // the selected view — the immersive case of the same swap pattern. Ordinary
  // metronome/session runs keep the RunnerBar pinned across every view.
  const isGuidedRun = Boolean(activeSession?.guided) && sessionPhase !== 'idle';
  const { pendingReflection } = useJournal();
  const { isPlaying } = useMetronome();
  const { isUpdateOffered, putAwayUpdate, applyUpdate, pullProgress } = useAppUpdate(
    isPlaying || sessionPhase !== 'idle'
  );
  const isUpdateShown = isUpdateOffered && pendingReflection === null;
  // The note after a run and the update take the run bar's place
  const isRunBarShown =
    sessionPhase === 'running' ||
    sessionPhase === 'paused' ||
    (sessionPhase === 'idle' && pendingReflection !== null) ||
    isUpdateShown;
  usePlayingAnalytics();

  useEffect(() => {
    document.body.style.overscrollBehaviorY = 'contain';
  }, []);

  // Starting any run drops you onto the metronome view as the run's backdrop
  const goMetronome = () => setActiveView('metronome');

  const renderView = () => {
    if (isGuidedRun) return <CoachStage />;
    switch (activeView) {
      case 'catalog':
      case 'sessions':
      case 'inbox':
        return PracticeLibrary ? (
          <Suspense fallback={null}>
            <PracticeLibrary view={activeView} onStartRun={goMetronome} />
          </Suspense>
        ) : null;
      case 'journal':
        return (
          <StageView title="Journal">
            <JournalView />
          </StageView>
        );
      case 'guide':
        return <GuideView />;
      case 'metronome':
      default:
        return (
          <div className={`metronome-view${isRunBarShown ? ' metronome-view--run' : ''}`}>
            <div className="metronome-slot">
              <Metronome />
            </div>
          </div>
        );
    }
  };

  return (
    <div className="app-shell">
      <GlobalPlaybackControls />
      {/* Pull-to-refresh indicator */}
      {pullProgress > 0 && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 9998,
            display: 'flex',
            justifyContent: 'center',
            // Below the iPhone's status bar
            paddingTop: 'calc(8px + env(safe-area-inset-top, 0px))',
            pointerEvents: 'none',
            opacity: pullProgress,
            transform: `translateY(${pullProgress * 8}px)`,
            transition: 'opacity 0.1s, transform 0.1s',
          }}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 22 22"
            fill="none"
            style={{
              transform: `rotate(${pullProgress * 180}deg)`,
              transition: 'transform 0.1s',
            }}
          >
            <circle cx="11" cy="11" r="9" stroke="#555" strokeWidth="2" />
            <path d="M11 6v5l3 3" stroke="#F64105" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
      )}

      <AppNav
        activeView={activeView}
        onSetView={view => {
          track('opened view', { view });
          setActiveView(view);
        }}
        onOpenAccount={() => {
          setAuthView('signin');
          setAccountOpen(true);
        }}
        onOpenFeedback={() => {
          track('opened view', { view: 'feedback' });
          setFeedbackOpen(true);
        }}
        accountActive={accountOpen}
      />
      <main className="stage">
        <div className="stage__view">{renderView()}</div>
        <SessionRunner />
      </main>

      <AccountPanel
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        initialAuthView={authView}
      />
      {feedbackOpen && <FeedbackPanel onClose={() => setFeedbackOpen(false)} />}
      <ResetPasswordDialog
        onRequestNewLink={() => {
          setAuthView('forgot');
          setAccountOpen(true);
        }}
      />
      {/* Optional post-run reflection prompt (spec #6) */}
      <ReflectionPrompt />
      {isUpdateShown && <UpdateBar onUpdate={applyUpdate} onPutAway={putAwayUpdate} />}
    </div>
  );
};

const App: React.FC = () => {
  useEffect(() => {
    initViewportHeight();
    // Spec #4 removed the practice Queue; clear its persisted remnant
    localStorage.removeItem('hitmaker_queue');
  }, []);

  return (
    <ThemeProvider theme={theme}>
      <Routes>
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route
          path="*"
          element={
            <AuthProvider>
              <ToastProvider>
                <MetronomeProvider>
                  <JournalProvider>
                    <SessionProvider>
                      <TimerProvider>
                        <AppInner />
                      </TimerProvider>
                    </SessionProvider>
                  </JournalProvider>
                </MetronomeProvider>
              </ToastProvider>
            </AuthProvider>
          }
        />
      </Routes>
    </ThemeProvider>
  );
};

export default App;
