import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Analytics } from '@vercel/analytics/react';
import {
  auth,
  consumeGoogleRedirectResult,
  formatAuthErrorMessage,
  type AuthErrorInfo,
} from './firebase.ts';
import {
  DEFAULT_FEATURE_FLAGS,
  INITIAL_ACADEMIC_REPOS,
  INITIAL_CREATOR_PROFILES,
  INITIAL_DIRECTORY_ENTRIES,
  INITIAL_DOWNLOADS,
  INITIAL_EVENTS,
  INITIAL_OPAC_BOOKS,
  INITIAL_STUDENT_PUBLICATIONS,
} from './data/seedData.ts';
import {
  subscribeActiveTeachers,
  subscribePublishedGallery,
  subscribePublishedHelp,
  subscribePublishedPosts,
  subscribeSiteSettings,
} from './services/firestoreService.ts';
import {
  ensurePublicVisitorRole,
  recordSiteVisitOnce,
  resolveUserRoleByEmail,
  subscribePublicDownloads,
  subscribePublishedEvents,
  subscribeSiteStats,
  subscribeThemeConfig,
} from './services/ecosystemService.ts';
import {
  subscribeAcademicRepositories,
  subscribeApprovedStudentPublications,
  subscribeCreatorProfiles,
  subscribeDirectoryEntries,
  subscribeFeatureFlags,
  subscribeOpacBooks,
} from './services/lmsService.ts';
import { buildThemeCssVariables, DEFAULT_THEME_CONFIG } from './utils/themeEngine.ts';
import { applyPageSeo, getRoutePath, parseRouteFromLocation } from './utils/seo.ts';
import { DemoProvider, useDemo } from './contexts/DemoContext.tsx';
import type {
  AcademicRepositoryItem,
  CreatorProfile,
  DirectoryEntry,
  FeatureFlagsConfig,
  GalleryItem,
  HelpArticle,
  MediaAsset,
  OpacBook,
  Post,
  RouteView,
  SchoolEvent,
  SiteSettings,
  SiteStats,
  StudentPublication,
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
import { VirtualClassView } from './components/views/VirtualClassView.tsx';
import { ChatHubView } from './components/views/ChatHubView.tsx';
import { CreatorBlogView } from './components/views/CreatorBlogView.tsx';
import { OpenDirectoryView } from './components/views/OpenDirectoryView.tsx';
import { OpacLibraryView } from './components/views/OpacLibraryView.tsx';
import { JournalRepoView } from './components/views/JournalRepoView.tsx';

function AppShell() {
  const {
    lang,
    t,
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
  const [selectedCourseId, setSelectedCourseId] = useState<string | undefined>(
    initialRoute.courseId
  );
  const [creatorUsername, setCreatorUsername] = useState<string | undefined>(
    initialRoute.creatorUsername
  );
  const [creatorArticleSlug, setCreatorArticleSlug] = useState<string | undefined>(
    initialRoute.creatorArticleSlug
  );
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [roleResolving, setRoleResolving] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [redirectAuthError, setRedirectAuthError] = useState<AuthErrorInfo | null>(null);

  const [dbSettings, setDbSettings] = useState<SiteSettings | null>(null);
  const [dbTheme, setDbTheme] = useState<ThemeConfig | null>(null);
  const [featureFlags, setFeatureFlags] = useState<FeatureFlagsConfig>(DEFAULT_FEATURE_FLAGS);
  const [dbPosts, setDbPosts] = useState<Post[]>([]);
  const [dbHelp, setDbHelp] = useState<HelpArticle[]>([]);
  const [dbTeachers, setDbTeachers] = useState<Teacher[]>([]);
  const [dbGallery, setDbGallery] = useState<GalleryItem[]>([]);
  const [dbEvents, setDbEvents] = useState<SchoolEvent[]>([]);
  const [dbDownloads, setDbDownloads] = useState<MediaAsset[]>([]);
  const [dbCreatorProfiles, setDbCreatorProfiles] = useState<CreatorProfile[]>([]);
  const [dbStudentPubs, setDbStudentPubs] = useState<StudentPublication[]>([]);
  const [dbDirectory, setDbDirectory] = useState<DirectoryEntry[]>([]);
  const [dbOpacBooks, setDbOpacBooks] = useState<OpacBook[]>([]);
  const [dbAcademicRepos, setDbAcademicRepos] = useState<AcademicRepositoryItem[]>([]);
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
          let resolved = await resolveUserRoleByEmail(firebaseUser.email, firebaseUser.uid);
          if (!resolved.role) {
            resolved = await ensurePublicVisitorRole(firebaseUser.email, firebaseUser.displayName);
          }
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
    const unsubFlags = subscribeFeatureFlags(setFeatureFlags, () => {});
    const unsubPosts = subscribePublishedPosts(setDbPosts, (err) => console.error(err));
    const unsubHelp = subscribePublishedHelp(setDbHelp, (err) => console.error(err));
    const unsubTeachers = subscribeActiveTeachers(setDbTeachers, (err) => console.error(err));
    const unsubGallery = subscribePublishedGallery(setDbGallery, (err) => console.error(err));
    const unsubEvents = subscribePublishedEvents(setDbEvents, (err) => console.error(err));
    const unsubDownloads = subscribePublicDownloads(setDbDownloads, (err) => console.error(err));
    const unsubCreators = subscribeCreatorProfiles(setDbCreatorProfiles, () => {});
    const unsubStudentPubs = subscribeApprovedStudentPublications(setDbStudentPubs, () => {});
    const unsubOpac = subscribeOpacBooks(setDbOpacBooks, () => {});
    const unsubRepos = subscribeAcademicRepositories(setDbAcademicRepos, () => {});
    const unsubStats = subscribeSiteStats(setSiteStats);

    void recordSiteVisitOnce();

    return () => {
      unsubSettings();
      unsubTheme();
      unsubFlags();
      unsubPosts();
      unsubHelp();
      unsubTeachers();
      unsubGallery();
      unsubEvents();
      unsubDownloads();
      unsubCreators();
      unsubStudentPubs();
      unsubOpac();
      unsubRepos();
      unsubStats();
    };
  }, [authReady]);

  useEffect(() => {
    if (!authReady) return;
    return subscribeDirectoryEntries(userRole, Boolean(user), setDbDirectory, () => {});
  }, [authReady, user, userRole]);

  // Multi-tenant white-label resolution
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
  const effectiveProfiles =
    dbCreatorProfiles.length > 0 ? dbCreatorProfiles : INITIAL_CREATOR_PROFILES;
  const effectiveStudentPubs =
    dbStudentPubs.length > 0 ? dbStudentPubs : INITIAL_STUDENT_PUBLICATIONS;
  const effectiveDirectory =
    dbDirectory.length > 0 ? dbDirectory : INITIAL_DIRECTORY_ENTRIES;
  const effectiveOpacBooks = dbOpacBooks.length > 0 ? dbOpacBooks : INITIAL_OPAC_BOOKS;
  const effectiveAcademicRepos =
    dbAcademicRepos.length > 0 ? dbAcademicRepos : INITIAL_ACADEMIC_REPOS;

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
      setSelectedCourseId(parsed.courseId);
      setCreatorUsername(parsed.creatorUsername);
      setCreatorArticleSlug(parsed.creatorArticleSlug);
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
      extraPath: {
        courseId: selectedCourseId,
        creatorUsername,
        creatorArticleSlug,
      },
    });
  }, [
    currentView,
    selectedPost,
    effectiveSettings,
    effectiveHelp,
    lang,
    selectedCourseId,
    creatorUsername,
    creatorArticleSlug,
  ]);

  const handleNavigate = (
    view: RouteView,
    opts?: { courseId?: string; creatorUsername?: string; creatorArticleSlug?: string }
  ) => {
    setCurrentView(view);
    setPendingSlug(undefined);
    setSelectedPost(null);
    setSelectedCourseId(opts?.courseId);
    setCreatorUsername(opts?.creatorUsername);
    setCreatorArticleSlug(opts?.creatorArticleSlug);
    const targetPath = getRoutePath(view, null, opts);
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

  const renderModuleDisabledNotice = (moduleLabel: string) => (
    <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 space-y-3">
        <p className="text-xs uppercase tracking-widest font-semibold text-amber-600 dark:text-amber-400">
          {t('Modul Dinonaktifkan Administrator', 'Module Turned Off by Administrator')}
        </p>
        <h1 className="font-serif text-2xl font-semibold text-slate-900 dark:text-white">
          {moduleLabel}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {t(
            'Admin institusi menonaktifkan fitur ini melalui sakelar Universal LMS di panel /admin.',
            'An administrator disabled this module from the Universal LMS feature switches.'
          )}
        </p>
        <button
          type="button"
          onClick={() => handleNavigate('home')}
          className="px-4 py-2 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg cursor-pointer"
        >
          {t('Kembali ke Beranda', 'Return Home')}
        </button>
      </div>
    </div>
  );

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

      <Header
        currentView={currentView}
        settings={effectiveSettings}
        featureFlags={featureFlags}
        user={user}
        onNavigate={handleNavigate}
      />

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
            studentPublications={effectiveStudentPubs}
            selectedPost={selectedPost}
            user={user}
            userRole={userRole}
            commentsEnabled={featureFlags.publicComments}
            studentBlogEnabled={featureFlags.studentBlog}
            onSelectPost={handleSelectPost}
            onNavigate={handleNavigate}
          />
        )}

        {currentView === 'class' &&
          (featureFlags.virtualClass ? (
            <VirtualClassView
              user={user}
              userRole={userRole}
              selectedCourseId={selectedCourseId}
              settings={effectiveSettings}
              emailNotificationsEnabled={featureFlags.emailNotifications}
              emailWebhookUrl={featureFlags.emailWebhookUrl}
              emailSenderLabel={featureFlags.emailSenderLabel}
              onNavigate={handleNavigate}
            />
          ) : (
            renderModuleDisabledNotice('Virtual Class (/class)')
          ))}

        {currentView === 'chat' &&
          (featureFlags.multiRoleChat ? (
            <ChatHubView
              user={user}
              userRole={userRole}
              emailNotificationsEnabled={featureFlags.emailNotifications}
              emailWebhookUrl={featureFlags.emailWebhookUrl}
              emailSenderLabel={featureFlags.emailSenderLabel}
            />
          ) : (
            renderModuleDisabledNotice('Multi-Role Chat (/chat)')
          ))}

        {currentView === 'creator' &&
          (featureFlags.creatorPages || featureFlags.studentBlog ? (
            <CreatorBlogView
              profiles={effectiveProfiles}
              approvedPublications={effectiveStudentPubs}
              creatorUsername={creatorUsername}
              articleSlugDate={creatorArticleSlug}
              user={user}
              userRole={userRole}
              commentsEnabled={featureFlags.publicComments}
              onNavigate={handleNavigate}
            />
          ) : (
            renderModuleDisabledNotice('Student Blog & Creator Pages (/u)')
          ))}

        {currentView === 'directory' &&
          (featureFlags.openDirectory ? (
            <OpenDirectoryView
              entries={effectiveDirectory}
              globalMode={featureFlags.directoryAccessMode}
              user={user}
              userRole={userRole}
              onNavigate={handleNavigate}
            />
          ) : (
            renderModuleDisabledNotice('Open Directory (/direktori)')
          ))}

        {currentView === 'opac' &&
          (featureFlags.opacLibrary ? (
            <OpacLibraryView books={effectiveOpacBooks} user={user} userRole={userRole} />
          ) : (
            renderModuleDisabledNotice('Katalog OPAC (/opac)')
          ))}

        {currentView === 'journal' &&
          (featureFlags.journalRepo ? (
            <JournalRepoView items={effectiveAcademicRepos} />
          ) : (
            renderModuleDisabledNotice('Home Jurnal & Open Repository (/jurnal)')
          ))}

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
            featureFlags={featureFlags}
            directoryEntries={effectiveDirectory}
            opacBooks={effectiveOpacBooks}
            academicRepos={effectiveAcademicRepos}
            siteStats={siteStats}
            hasFirestoreSeed={Boolean(dbSettings)}
            onNavigate={handleNavigate}
          />
        )}
      </main>

      <Footer
        settings={effectiveSettings}
        featureFlags={featureFlags}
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
                : getRoutePath(currentView, null, {
                    courseId: selectedCourseId,
                    creatorUsername,
                    creatorArticleSlug,
                  })
            }
            path={getRoutePath(currentView, selectedPost, {
              courseId: selectedCourseId,
              creatorUsername,
              creatorArticleSlug,
            })}
            debug={false}
            beforeSend={(event) =>
              event.url.includes('/admin') ||
              event.url.includes('/wp-admin') ||
              event.url.includes('/portal') ||
              event.url.includes('/class') ||
              event.url.includes('/chat')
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
