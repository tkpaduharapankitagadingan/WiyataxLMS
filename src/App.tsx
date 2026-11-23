import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Analytics } from '@vercel/analytics/react';
import {
  auth,
  consumeGoogleRedirectResult,
  formatAuthErrorMessage,
  type AuthErrorInfo,
} from './firebase.ts';
import { INITIAL_DOWNLOADS, INITIAL_EVENTS } from './data/seedData.ts';
import {
  subscribeActiveTeachers,
  subscribePublishedGallery,
  subscribePublishedHelp,
  subscribePublishedPosts,
  subscribeSiteSettings,
} from './services/firestoreService.ts';
import {
  recordSiteVisitOnce,
  resolveUserRoleByEmail,
  subscribePublicDownloads,
  subscribePublishedEvents,
  subscribeSiteStats,
  subscribeThemeConfig,
} from './services/ecosystemService.ts';
import { buildThemeCssVariables, DEFAULT_THEME_CONFIG } from './utils/themeEngine.ts';
import { applyPageSeo, getRoutePath, parseRouteFromLocation } from './utils/seo.ts';
import { DemoProvider, useDemo } from './contexts/DemoContext.tsx';
import type {
  GalleryItem,
  HelpArticle,
  MediaAsset,
  Post,
  RouteView,
  SchoolEvent,
  SiteSettings,
  SiteStats,
  Teacher,
  ThemeConfig,
  UserRole,
} from './types.ts';
import { DemoCommandBar } from './components/DemoCommandBar.tsx';
import { Header } from './components/Header.tsx';
import { Footer } from './components/Footer.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { LiveFaqWidget } from './components/LiveFaqWidget.tsx';
import { HomeView } from './components/views/HomeView.tsx';
import { ProfileView } from './components/views/ProfileView.tsx';
import { NewsBlogView } from './components/views/NewsBlogView.tsx';
import { HelpCenterView } from './components/views/HelpCenterView.tsx';
import { PpdbView } from './components/views/PpdbView.tsx';
import { CalendarDownloadsView } from './components/views/CalendarDownloadsView.tsx';
import { PortalView } from './components/views/PortalView.tsx';
import { ApiDocsView } from './components/views/ApiDocsView.tsx';
import { AdminCmsView } from './components/views/AdminCmsView.tsx';

function AppShell() {
  const {
    lang,
    tenantId,
    tenant,
    activePreset,
    hasCustomPresetOverride,
    resolvedTenantDomain,
    isDemoHost,
  } = useDemo();

  const [initialRoute] = useState(() => parseRouteFromLocation(window.location.pathname));
  const [currentView, setCurrentView] = useState<RouteView>(initialRoute.view);
  const [pendingSlug, setPendingSlug] = useState<string | undefined>(initialRoute.postSlug);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [roleResolving, setRoleResolving] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [redirectAuthError, setRedirectAuthError] = useState<AuthErrorInfo | null>(null);

  const [dbSettings, setDbSettings] = useState<SiteSettings | null>(null);
  const [dbTheme, setDbTheme] = useState<ThemeConfig | null>(null);
  const [dbPosts, setDbPosts] = useState<Post[]>([]);
  const [dbHelp, setDbHelp] = useState<HelpArticle[]>([]);
  const [dbTeachers, setDbTeachers] = useState<Teacher[]>([]);
  const [dbGallery, setDbGallery] = useState<GalleryItem[]>([]);
  const [dbEvents, setDbEvents] = useState<SchoolEvent[]>([]);
  const [dbDownloads, setDbDownloads] = useState<MediaAsset[]>([]);
  const [siteStats, setSiteStats] = useState<SiteStats>({
    totalVisits: 1,
    todayVisits: 1,
    lastDate: new Date().toISOString().slice(0, 10),
    updatedAt: new Date(),
  });

  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    let active = true;
    consumeGoogleRedirectResult()
      .then((redirectUser) => {
        if (!active) return;
        if (redirectUser) {
          setRedirectAuthError(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        setRedirectAuthError(formatAuthErrorMessage(err));
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let authSeq = 0;
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      const seq = ++authSeq;
      setRoleResolving(true);
      setUser(firebaseUser);
      if (firebaseUser) {
        setRedirectAuthError(null);
      }
      try {
        if (firebaseUser && firebaseUser.emailVerified) {
          const resolved = await resolveUserRoleByEmail(firebaseUser.email, firebaseUser.uid);
          if (!cancelled && seq === authSeq) {
            setUserRole(resolved.role);
          }
        } else if (!cancelled && seq === authSeq) {
          setUserRole(null);
        }
      } catch (err) {
        console.error('Failed to resolve user role:', err);
        if (!cancelled && seq === authSeq) {
          setUserRole(null);
        }
      } finally {
        if (!cancelled && seq === authSeq) {
          setRoleResolving(false);
          setAuthReady(true);
        }
      }
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!authReady) return;
    const unsubSettings = subscribeSiteSettings(setDbSettings, (err) => console.error(err));
    const unsubTheme = subscribeThemeConfig(setDbTheme, (err) => console.error(err));
    const unsubPosts = subscribePublishedPosts(setDbPosts, (err) => console.error(err));
    const unsubHelp = subscribePublishedHelp(setDbHelp, (err) => console.error(err));
    const unsubTeachers = subscribeActiveTeachers(setDbTeachers, (err) => console.error(err));
    const unsubGallery = subscribePublishedGallery(setDbGallery, (err) => console.error(err));
    const unsubEvents = subscribePublishedEvents(setDbEvents, (err) => console.error(err));
    const unsubDownloads = subscribePublicDownloads(setDbDownloads, (err) => console.error(err));
    const unsubStats = subscribeSiteStats(setSiteStats);

    void recordSiteVisitOnce();

    return () => {
      unsubSettings();
      unsubTheme();
      unsubPosts();
      unsubHelp();
      unsubTeachers();
      unsubGallery();
      unsubEvents();
      unsubDownloads();
      unsubStats();
    };
  }, [authReady]);

  // Multi-tenant white-label resolution: live Firestore on primary/bound host if present, otherwise active tenant blueprint
  const baseTenantSettings =
    tenantId === 'k12' && dbSettings ? dbSettings : tenant.settings;
  const effectiveSettings =
    resolvedTenantDomain && !isDemoHost && !dbSettings
      ? { ...baseTenantSettings, schoolName: resolvedTenantDomain.institutionName }
      : baseTenantSettings;
  const baseTheme = dbTheme || DEFAULT_THEME_CONFIG;
  const effectiveTheme: ThemeConfig = {
    ...baseTheme,
    heroBadge:
      tenantId === 'k12' && dbTheme?.heroBadge
        ? dbTheme.heroBadge
        : lang === 'en'
          ? tenant.heroBadgeEn
          : tenant.heroBadgeId,
    heroHeadline:
      tenantId === 'k12' && dbTheme?.heroHeadline
        ? dbTheme.heroHeadline
        : lang === 'en'
          ? tenant.heroHeadlineEn
          : tenant.heroHeadlineId,
    heroSubtitle:
      tenantId === 'k12' && dbTheme?.heroSubtitle
        ? dbTheme.heroSubtitle
        : lang === 'en'
          ? tenant.heroSubtitleEn
          : tenant.heroSubtitleId,
    heroCtaLabel:
      tenantId === 'k12' && dbTheme?.heroCtaLabel
        ? dbTheme.heroCtaLabel
        : lang === 'en'
          ? tenant.heroCtaEn
          : tenant.heroCtaId,
    primaryColor: hasCustomPresetOverride ? activePreset.primaryColor : baseTheme.primaryColor,
    accentColor: hasCustomPresetOverride ? activePreset.accentColor : baseTheme.accentColor,
    bgColor: hasCustomPresetOverride ? activePreset.bgColor : baseTheme.bgColor,
    surfaceColor: hasCustomPresetOverride ? activePreset.surfaceColor : baseTheme.surfaceColor,
    fontDisplay: hasCustomPresetOverride ? activePreset.fontDisplay : baseTheme.fontDisplay,
    fontBody: hasCustomPresetOverride ? activePreset.fontBody : baseTheme.fontBody,
  };

  const effectivePosts = tenantId === 'k12' && dbPosts.length > 0 ? dbPosts : tenant.posts;
  const effectiveHelp = tenantId === 'k12' && dbHelp.length > 0 ? dbHelp : tenant.helpArticles;
  const effectiveTeachers =
    tenantId === 'k12' && dbTeachers.length > 0 ? dbTeachers : tenant.teachers;
  const effectiveGallery =
    tenantId === 'k12' && dbGallery.length > 0 ? dbGallery : tenant.gallery;
  const effectiveEvents = dbEvents.length > 0 ? dbEvents : INITIAL_EVENTS;
  const effectiveDownloads = dbDownloads.length > 0 ? dbDownloads : INITIAL_DOWNLOADS;

  useEffect(() => {
    const cleanPath = window.location.pathname.replace(/\/+$/, '');
    if (cleanPath === '/wp-admin') {
      window.history.replaceState(null, '', '/admin');
    } else if (cleanPath === '/dev') {
      window.history.replaceState(null, '', '/docs');
    }
  }, []);

  useEffect(() => {
    if (currentView === 'news' && pendingSlug) {
      const matched = effectivePosts.find((p) => p.slug === pendingSlug);
      if (matched) {
        setSelectedPost(matched);
      }
    }
  }, [currentView, pendingSlug, effectivePosts]);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRouteFromLocation(window.location.pathname);
      setCurrentView(parsed.view);
      setPendingSlug(parsed.postSlug);
      if (parsed.view !== 'news' || !parsed.postSlug) {
        setSelectedPost(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    applyPageSeo({
      view: currentView,
      selectedPost,
      settings: effectiveSettings,
      helpArticles: effectiveHelp,
      lang,
    });
  }, [currentView, selectedPost, effectiveSettings, effectiveHelp, lang]);

  const handleNavigate = (view: RouteView) => {
    setCurrentView(view);
    setPendingSlug(undefined);
    setSelectedPost(null);
    const targetPath = getRoutePath(view, null);
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectPost = (post: Post | null) => {
    setSelectedPost(post);
    setPendingSlug(post?.slug);
    setCurrentView('news');
    const targetPath = getRoutePath('news', post);
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--school-bg,#F8FAFC)] text-[var(--school-text,#0F172A)] transition-colors">
      <style id="custom-school-theme">
        {buildThemeCssVariables(
          effectiveTheme,
          hasCustomPresetOverride || !dbTheme ? activePreset : null
        )}
      </style>

      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <DemoCommandBar currentView={currentView} onNavigate={handleNavigate} />

      <Header currentView={currentView} settings={effectiveSettings} onNavigate={handleNavigate} />

      <main className="flex-1">
        {currentView === 'home' && (
          <HomeView
            settings={effectiveSettings}
            theme={effectiveTheme}
            posts={effectivePosts}
            teachers={effectiveTeachers}
            gallery={effectiveGallery}
            events={effectiveEvents}
            downloads={effectiveDownloads}
            onNavigate={handleNavigate}
            onSelectPost={handleSelectPost}
          />
        )}

        {currentView === 'profile' && (
          <ProfileView
            settings={effectiveSettings}
            teachers={effectiveTeachers}
            gallery={effectiveGallery}
            onNavigate={handleNavigate}
          />
        )}

        {currentView === 'news' && (
          <NewsBlogView
            posts={effectivePosts}
            selectedPost={selectedPost}
            onSelectPost={handleSelectPost}
          />
        )}

        {currentView === 'calendar' && (
          <CalendarDownloadsView events={effectiveEvents} downloads={effectiveDownloads} />
        )}

        {currentView === 'help' && (
          <HelpCenterView
            articles={effectiveHelp}
            settings={effectiveSettings}
            onNavigate={handleNavigate}
          />
        )}

        {currentView === 'ppdb' && <PpdbView settings={effectiveSettings} />}

        {currentView === 'portal' && (
          <PortalView
            user={user}
            userRole={userRole}
            authReady={authReady}
            roleResolving={roleResolving}
            redirectAuthError={redirectAuthError}
            onClearRedirectError={() => setRedirectAuthError(null)}
            events={effectiveEvents}
            downloads={effectiveDownloads}
            onNavigate={handleNavigate}
          />
        )}

        {currentView === 'docs' && (
          <ApiDocsView settings={effectiveSettings} onNavigate={handleNavigate} />
        )}

        {currentView === 'admin' && (
          <AdminCmsView
            user={user}
            userRole={userRole}
            authReady={authReady}
            roleResolving={roleResolving}
            redirectAuthError={redirectAuthError}
            onClearRedirectError={() => setRedirectAuthError(null)}
            settings={effectiveSettings}
            theme={effectiveTheme}
            siteStats={siteStats}
            hasFirestoreSeed={Boolean(dbSettings)}
            onNavigate={handleNavigate}
          />
        )}
      </main>

      <Footer
        settings={effectiveSettings}
        isAdminLoggedIn={Boolean(user)}
        userRole={userRole}
        siteStats={siteStats}
        onNavigate={handleNavigate}
      />
      <LiveFaqWidget
        articles={effectiveHelp}
        settings={effectiveSettings}
        onNavigateDocs={() => handleNavigate('docs')}
      />
      <OfflineIndicator />
      {typeof window !== 'undefined' &&
        (window.location.hostname.endsWith('.vercel.app') ||
          import.meta.env.VITE_ENABLE_VERCEL_ANALYTICS === 'true') && (
          <Analytics
            route={
              currentView === 'news' && selectedPost
                ? '/berita/[slug]'
                : getRoutePath(currentView, null)
            }
            path={getRoutePath(currentView, selectedPost)}
            debug={false}
            beforeSend={(event) =>
              event.url.includes('/admin') ||
              event.url.includes('/wp-admin') ||
              event.url.includes('/portal')
                ? null
                : event
            }
          />
        )}
    </div>
  );
}

export default function App() {
  return (
    <DemoProvider>
      <AppShell />
    </DemoProvider>
  );
}
