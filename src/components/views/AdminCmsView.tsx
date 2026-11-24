import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileUp,
  LogOut,
  MessageCircle,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  formatAuthErrorMessage,
  getDriveAccessToken,
  getDriveAccountEmail,
  signInWithGoogle,
  signInWithGoogleRedirect,
  signOutAdmin,
  type AuthErrorInfo,
} from '../../firebase.ts';
import {
  deleteGalleryItem,
  deleteHelpArticle,
  deletePost,
  deletePpdbRegistration,
  deleteTeacher,
  saveGalleryItem,
  saveHelpArticle,
  savePost,
  saveSiteSettings,
  saveTeacher,
  seedInitialDataToFirestore,
  slugify,
  subscribeActiveTeachers,
  subscribeAllGallery,
  subscribeAllHelp,
  subscribeAllPosts,
  subscribeAllTeachers,
  subscribePpdbRegistrations,
  updatePpdbStatus,
} from '../../services/firestoreService.ts';
import {
  subscribeAccessCodes,
  subscribeAllEvents,
  subscribeAllMediaAssets,
  subscribeAllStudentReports,
  subscribeAllSupportTickets,
  subscribeApiKeys,
  subscribeAuditLogs,
  subscribeBackupJobs,
  subscribeTenantDomains,
  subscribeUptimeChecks,
  subscribeUserRoles,
  subscribeWebhooks,
  triggerWebhookDelivery,
  writeAuditLog,
} from '../../services/ecosystemService.ts';
import { SCHOOL_ASSETS } from '../../data/seedData.ts';
import { parseWordPressBackupFile } from '../../utils/wordpressImport.ts';
import { useDemo } from '../../contexts/DemoContext.tsx';
import type {
  AcademicRepositoryItem,
  AccessCode,
  ApiKeyRecord,
  AuditLog,
  BackupJob,
  DirectoryEntry,
  FeatureFlagsConfig,
  GalleryCategory,
  GalleryItem,
  HelpArticle,
  HelpCategory,
  MediaAsset,
  OpacBook,
  ParsedWordPressItem,
  Post,
  PostFormat,
  PostType,
  PpdbRegistration,
  PpdbStatus,
  RouteView,
  SchoolEvent,
  SiteSettings,
  SiteStats,
  StudentReport,
  SupportTicket,
  Teacher,
  TenantDomainRecord,
  ThemeConfig,
  UptimeCheck,
  UserRole,
  UserRoleAssignment,
  WebhookConfig,
} from '../../types.ts';
import { RichTextEditor } from '../RichTextEditor.tsx';
import { AppearanceThemePanel } from '../admin/AppearanceThemePanel.tsx';
import { MediaCdnBackupPanel } from '../admin/MediaCdnBackupPanel.tsx';
import { DomainMultiTenantPanel } from '../admin/DomainMultiTenantPanel.tsx';
import { RolesAndUsersPanel } from '../admin/RolesAndUsersPanel.tsx';
import { ReportsEventsTicketsPanel } from '../admin/ReportsEventsTicketsPanel.tsx';
import { DeveloperOpsPanel } from '../admin/DeveloperOpsPanel.tsx';
import { UniversalLmsAdminPanel } from '../admin/UniversalLmsAdminPanel.tsx';

interface AdminCmsViewProps {
  user: User | null;
  userRole: UserRole | null;
  authReady?: boolean;
  roleResolving?: boolean;
  redirectAuthError?: AuthErrorInfo | null;
  onClearRedirectError?: () => void;
  settings: SiteSettings;
  theme: ThemeConfig;
  featureFlags: FeatureFlagsConfig;
  directoryEntries: DirectoryEntry[];
  opacBooks: OpacBook[];
  academicRepos: AcademicRepositoryItem[];
  siteStats: SiteStats;
  hasFirestoreSeed: boolean;
  onNavigate: (view: RouteView) => void;
}

type AdminTab =
  | 'posts'
  | 'universal_lms'
  | 'appearance'
  | 'media_cdn'
  | 'roles'
  | 'academic_support'
  | 'help'
  | 'ppdb'
  | 'people'
  | 'settings'
  | 'devops';

export function AdminCmsView({
  user,
  userRole,
  authReady = true,
  roleResolving = false,
  redirectAuthError = null,
  onClearRedirectError,
  settings,
  theme,
  featureFlags,
  directoryEntries,
  opacBooks,
  academicRepos,
  siteStats,
  hasFirestoreSeed,
  onNavigate,
}: AdminCmsViewProps) {
  const { t, lang, tenant } = useDemo();

  const isAdmin = userRole === 'admin';
  const isTeacherOrAdmin = userRole === 'admin' || userRole === 'teacher';
  const isCmsAuthorized =
    userRole === 'admin' || userRole === 'teacher' || userRole === 'staff';
  const cmsRole: 'admin' | 'teacher' | 'staff' =
    userRole === 'admin' || userRole === 'teacher' || userRole === 'staff'
      ? userRole
      : 'staff';

  const roleDisplayNames: Record<'admin' | 'teacher' | 'staff', string> = {
    admin: t('Admin / Pimpinan Institusi', 'Admin / Institution Director'),
    teacher: t('Pengajar / Dosen / Instruktur', 'Faculty / Instructor'),
    staff: t('Staf Administrasi & Tata Usaha', 'Registrar / Administrative Staff'),
  };

  const formatCohortLabel = (programGroup: string) => {
    if (programGroup.startsWith('Kelompok A')) {
      return lang === 'en' ? tenant.cohortALabelEn : tenant.cohortALabelId;
    }
    if (programGroup.startsWith('Kelompok B')) {
      return lang === 'en' ? tenant.cohortBLabelEn : tenant.cohortBLabelId;
    }
    return programGroup;
  };

  const formatPpdbStatus = (st: PpdbStatus) => {
    if (st === 'Menunggu Verifikasi') return t('Menunggu Verifikasi', 'Pending Review');
    if (st === 'Terverifikasi') return t('Terverifikasi', 'Verified');
    return t('Diterima', 'Accepted');
  };

  const formatHelpCat = (cat: HelpCategory) => {
    if (cat === 'Pendaftaran PPDB') return t('Pendaftaran & Admisi', 'Admissions & Intake');
    if (cat === 'Jadwal & Seragam') return t('Jadwal & Portal Siswa', 'Schedules & Portal');
    if (cat === 'Administrasi & Biaya') return t('Administrasi & Deployment', 'Admin & Deployment');
    return t('Aktivitas & Keamanan Sistem', 'Operations & Security');
  };

  const formatGalleryCat = (cat: GalleryCategory) => {
    if (cat === 'Kegiatan Belajar') return t('Kegiatan Akademik', 'Academic Studios');
    if (cat === 'Lomba & Prestasi') return t('Kompetisi & Prestasi', 'Awards & Competitions');
    if (cat === 'Pentas Seni') return t('Showcase & Proyek', 'Showcase & Projects');
    return t('Lingkungan Kampus', 'Campus Environment');
  };

  const [activeTab, setActiveTab] = useState<AdminTab>(
    isTeacherOrAdmin ? 'posts' : 'academic_support'
  );
  const [hasSelectedTab, setHasSelectedTab] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<AuthErrorInfo | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [seeding, setSeeding] = useState(false);

  // In-memory Google Drive session token
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(() =>
    getDriveAccessToken()
  );
  const [driveAccountEmail, setDriveAccountEmail] = useState<string | null>(() =>
    getDriveAccountEmail()
  );

  // Admin live data
  const [posts, setPosts] = useState<Post[]>([]);
  const [helpArticles, setHelpArticles] = useState<HelpArticle[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [ppdbList, setPpdbList] = useState<PpdbRegistration[]>([]);

  // Ecosystem live data
  const [userRoles, setUserRoles] = useState<UserRoleAssignment[]>([]);
  const [accessCodes, setAccessCodes] = useState<AccessCode[]>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);
  const [events, setEvents] = useState<SchoolEvent[]>([]);
  const [reports, setReports] = useState<StudentReport[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyRecord[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookConfig[]>([]);
  const [uptimeChecks, setUptimeChecks] = useState<UptimeCheck[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [backupJobs, setBackupJobs] = useState<BackupJob[]>([]);
  const [tenantDomains, setTenantDomains] = useState<TenantDomainRecord[]>([]);

  // Confirm delete dialog state
  const [confirmDelete, setConfirmDelete] = useState<{
    label: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Post Editor state (WYSIWYG + Show Source)
  const [editingPostId, setEditingPostId] = useState<string | undefined>(undefined);
  const [postType, setPostType] = useState<PostType>('news');
  const [postFormat, setPostFormat] = useState<PostFormat>('html');
  const [postTitle, setPostTitle] = useState('');
  const [postCategory, setPostCategory] = useState('Campus Announcements');
  const [postExcerpt, setPostExcerpt] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postCover, setPostCover] = useState<string>(SCHOOL_ASSETS.hero);
  const [postAuthor, setPostAuthor] = useState('WiyataxLMS Academic Team');
  const [postFeatured, setPostFeatured] = useState(false);
  const [postPublished, setPostPublished] = useState(true);
  const [savingPost, setSavingPost] = useState(false);

  // Help Editor state
  const [editingHelpId, setEditingHelpId] = useState<string | undefined>(undefined);
  const [helpCategory, setHelpCategory] = useState<HelpCategory>('Pendaftaran PPDB');
  const [helpQuestion, setHelpQuestion] = useState('');
  const [helpSummary, setHelpSummary] = useState('');
  const [helpAnswer, setHelpAnswer] = useState('');
  const [helpStepsText, setHelpStepsText] = useState('');
  const [helpOrder, setHelpOrder] = useState(1);
  const [helpPublished, setHelpPublished] = useState(true);

  // PPDB filter & modal
  const [ppdbFilter, setPpdbFilter] = useState<'Semua' | PpdbStatus>('Semua');
  const [selectedPpdb, setSelectedPpdb] = useState<PpdbRegistration | null>(null);
  const [ppdbNoteDraft, setPpdbNoteDraft] = useState('');

  // Teacher Editor state
  const [editingTeacherId, setEditingTeacherId] = useState<string | undefined>(undefined);
  const [teacherName, setTeacherName] = useState('');
  const [teacherRole, setTeacherRole] = useState('');
  const [teacherQual, setTeacherQual] = useState('');
  const [teacherBio, setTeacherBio] = useState('');
  const [teacherPhoto, setTeacherPhoto] = useState<string>(SCHOOL_ASSETS.crest);
  const [teacherOrder, setTeacherOrder] = useState(1);

  // Gallery Editor state
  const [editingGalId, setEditingGalId] = useState<string | undefined>(undefined);
  const [galTitle, setGalTitle] = useState('');
  const [galCaption, setGalCaption] = useState('');
  const [galCategory, setGalCategory] = useState<GalleryCategory>('Kegiatan Belajar');
  const [galImage, setGalImage] = useState<string>(SCHOOL_ASSETS.classroom);
  const [galDate, setGalDate] = useState('November 2026');

  // Settings Editor state
  const [settingsForm, setSettingsForm] = useState<SiteSettings>(settings);
  const [missionText, setMissionText] = useState(settings.mission.join('\n'));
  const [savingSettings, setSavingSettings] = useState(false);

  // WordPress Importer state
  const [wpParsed, setWpParsed] = useState<ParsedWordPressItem[]>([]);
  const [importingWp, setImportingWp] = useState(false);

  const actorEmail = (user?.email || '').trim().toLowerCase();

  useEffect(() => {
    setSettingsForm(settings);
    setMissionText(settings.mission.join('\n'));
  }, [settings]);

  // Keep activeTab synced to user's resolved role & enforce RBAC tab boundaries
  useEffect(() => {
    if (!user) {
      setHasSelectedTab(false);
      return;
    }
    if (!isCmsAuthorized) return;
    if (!hasSelectedTab) {
      setActiveTab(isTeacherOrAdmin ? 'posts' : 'academic_support');
      return;
    }
    if (
      userRole === 'staff' &&
      (activeTab === 'posts' ||
        activeTab === 'appearance' ||
        activeTab === 'roles' ||
        activeTab === 'settings' ||
        activeTab === 'devops')
    ) {
      setActiveTab('academic_support');
    } else if (
      userRole === 'teacher' &&
      (activeTab === 'appearance' ||
        activeTab === 'roles' ||
        activeTab === 'settings' ||
        activeTab === 'devops')
    ) {
      setActiveTab('posts');
    }
  }, [user, userRole, isCmsAuthorized, isTeacherOrAdmin, activeTab, hasSelectedTab]);

  useEffect(() => {
    if (!user || !isCmsAuthorized) return;

    const unsubs: Array<() => void> = [];

    // Shared Staff / Teacher / Admin streams
    unsubs.push(subscribeAllHelp(setHelpArticles, (err) => console.error(err)));
    unsubs.push(
      (isAdmin ? subscribeAllTeachers : subscribeActiveTeachers)(setTeachers, (err) =>
        console.error(err)
      )
    );
    unsubs.push(subscribeAllGallery(setGallery, (err) => console.error(err)));
    unsubs.push(subscribePpdbRegistrations(setPpdbList, (err) => console.error(err)));
    unsubs.push(subscribeAllMediaAssets(setMediaAssets, (err) => console.error(err)));
    unsubs.push(subscribeAllEvents(setEvents, (err) => console.error(err)));
    unsubs.push(subscribeAllSupportTickets(setTickets, (err) => console.error(err)));
    unsubs.push(subscribeUptimeChecks(setUptimeChecks));

    // Teacher & Admin streams
    if (isTeacherOrAdmin) {
      unsubs.push(subscribeAllPosts(setPosts, (err) => console.error(err)));
      unsubs.push(subscribeAllStudentReports(setReports, (err) => console.error(err)));
    }

    // Admin-only streams
    if (isAdmin) {
      unsubs.push(subscribeUserRoles(setUserRoles, (err) => console.error(err)));
      unsubs.push(subscribeAccessCodes(setAccessCodes, (err) => console.error(err)));
      unsubs.push(subscribeApiKeys(setApiKeys, (err) => console.error(err)));
      unsubs.push(subscribeWebhooks(setWebhooks, (err) => console.error(err)));
      unsubs.push(subscribeAuditLogs(setAuditLogs));
      unsubs.push(subscribeBackupJobs(setBackupJobs));
      unsubs.push(subscribeTenantDomains(setTenantDomains, (err) => console.error(err)));
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [user, isCmsAuthorized, isTeacherOrAdmin, isAdmin]);

  useEffect(() => {
    setDriveAccessToken(getDriveAccessToken());
    setDriveAccountEmail(getDriveAccountEmail());
  }, [user]);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 5000);
  };

  const handleLogin = async () => {
    setAuthLoading(true);
    setAuthError(null);
    onClearRedirectError?.();
    try {
      await signInWithGoogle();
    } catch (err) {
      const formatted = formatAuthErrorMessage(err);
      setAuthError(formatted);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRedirectLogin = async () => {
    setAuthLoading(true);
    setAuthError(null);
    onClearRedirectError?.();
    try {
      await signInWithGoogleRedirect();
    } catch (err) {
      const formatted = formatAuthErrorMessage(err);
      setAuthError(formatted);
      setAuthLoading(false);
    }
  };

  const handleSeedDatabase = async () => {
    setSeeding(true);
    try {
      await seedInitialDataToFirestore();
      await writeAuditLog({
        actorEmail,
        actorRole: cmsRole,
        action: 'seed_initial_data',
        targetCollection: 'site_settings',
        targetId: 'main',
        summary: 'Initialized default WiyataxLMS template records to Firestore',
      });
      showToast(
        'ok',
        t(
          'Seluruh data demo WiyataxLMS berhasil dimuat ke Firestore.',
          'Initial WiyataxLMS demo dataset seeded to Firestore.'
        )
      );
    } catch {
      showToast(
        'err',
        t('Gagal memuat data awal ke Firestore.', 'Failed to seed initial data to Firestore.')
      );
    } finally {
      setSeeding(false);
    }
  };

  const fireWebhooksForEvent = async (eventName: string, payload: Record<string, unknown>) => {
    if (!isAdmin || webhooks.length === 0) return;
    const targets = webhooks.filter((w) => w.active && w.events.includes(eventName));
    for (const wh of targets) {
      void triggerWebhookDelivery(wh, eventName, payload);
    }
  };

  // --- Post Handlers ---
  const resetPostForm = () => {
    setEditingPostId(undefined);
    setPostType('news');
    setPostFormat('html');
    setPostTitle('');
    setPostCategory('Campus Announcements');
    setPostExcerpt('');
    setPostContent('');
    setPostCover(SCHOOL_ASSETS.hero);
    setPostAuthor('WiyataxLMS Academic Team');
    setPostFeatured(false);
    setPostPublished(true);
  };

  const handleSavePost = async (e: FormEvent) => {
    e.preventDefault();
    const strippedLen = postContent.replace(/<[^>]+>/g, '').trim().length;
    if (postTitle.trim().length < 3 || postExcerpt.trim().length < 10 || strippedLen < 20) {
      showToast(
        'err',
        t(
          'Judul minimal 3 karakter, ringkasan 10 karakter, dan isi artikel minimal 20 karakter.',
          'Title must be >= 3 chars, excerpt >= 10 chars, and article body >= 20 chars.'
        )
      );
      return;
    }
    setSavingPost(true);
    try {
      const plainWords = postContent
        .replace(/<[^>]+>/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;
      const readMinutes = Math.max(1, Math.min(60, Math.ceil(plainWords / 180)));
      const savedId = await savePost({
        id: editingPostId,
        type: postType,
        format: postFormat,
        title: postTitle,
        slug: slugify(postTitle),
        category: postCategory,
        excerpt: postExcerpt,
        content: postContent,
        coverImage: postCover,
        authorName: postAuthor,
        readMinutes,
        featured: postFeatured,
        published: postPublished,
      });
      await writeAuditLog({
        actorEmail,
        actorRole: cmsRole,
        action: editingPostId ? 'update_post' : 'create_post',
        targetCollection: 'posts',
        targetId: savedId,
        summary: `${editingPostId ? 'Updated' : 'Published'} post "${postTitle}"`,
      });
      if (postPublished) {
        void fireWebhooksForEvent('post.published', {
          id: savedId,
          title: postTitle,
          type: postType,
          category: postCategory,
        });
      }
      showToast(
        'ok',
        editingPostId
          ? t('Artikel berhasil diperbarui.', 'Post updated successfully.')
          : t('Artikel baru berhasil disimpan.', 'New post published.')
      );
      resetPostForm();
    } catch {
      showToast('err', t('Gagal menyimpan artikel ke Firestore.', 'Failed to save post.'));
    } finally {
      setSavingPost(false);
    }
  };

  // --- Help Handlers ---
  const resetHelpForm = () => {
    setEditingHelpId(undefined);
    setHelpCategory('Pendaftaran PPDB');
    setHelpQuestion('');
    setHelpSummary('');
    setHelpAnswer('');
    setHelpStepsText('');
    setHelpOrder(helpArticles.length + 1);
    setHelpPublished(true);
  };

  const handleSaveHelp = async (e: FormEvent) => {
    e.preventDefault();
    if (
      helpQuestion.trim().length < 5 ||
      helpSummary.trim().length < 5 ||
      helpAnswer.trim().length < 10
    ) {
      showToast(
        'err',
        t(
          'Mohon lengkapi pertanyaan, ringkasan, dan jawaban bantuan.',
          'Please complete question, summary, and detailed answer.'
        )
      );
      return;
    }
    try {
      const id = await saveHelpArticle({
        id: editingHelpId,
        category: helpCategory,
        question: helpQuestion,
        summary: helpSummary,
        answer: helpAnswer,
        steps: helpStepsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        order: helpOrder,
        published: helpPublished,
      });
      await writeAuditLog({
        actorEmail,
        actorRole: cmsRole,
        action: editingHelpId ? 'update_help' : 'create_help',
        targetCollection: 'help_articles',
        targetId: id,
        summary: `Saved FAQ guide "${helpQuestion}"`,
      });
      showToast('ok', t('Panduan Pusat Bantuan berhasil disimpan.', 'FAQ article saved.'));
      resetHelpForm();
    } catch {
      showToast('err', t('Gagal menyimpan panduan bantuan.', 'Failed to save FAQ article.'));
    }
  };

  // --- Teacher & Gallery Handlers ---
  const handleSaveTeacher = async (e: FormEvent) => {
    e.preventDefault();
    if (teacherName.trim().length < 2 || teacherBio.trim().length < 10) {
      showToast(
        'err',
        t(
          'Mohon lengkapi nama dan bio singkat pengajar.',
          'Please fill in educator name and short biography.'
        )
      );
      return;
    }
    try {
      const id = await saveTeacher({
        id: editingTeacherId,
        name: teacherName,
        role: teacherRole || 'Instructor / Faculty',
        qualification: teacherQual || 'Academic Staff',
        bio: teacherBio,
        photoUrl: teacherPhoto,
        order: teacherOrder,
        active: true,
      });
      await writeAuditLog({
        actorEmail,
        actorRole: cmsRole,
        action: editingTeacherId ? 'update_teacher' : 'create_teacher',
        targetCollection: 'teachers',
        targetId: id,
        summary: `Saved educator profile "${teacherName}"`,
      });
      showToast('ok', t('Data pengajar berhasil disimpan.', 'Faculty profile saved.'));
      setEditingTeacherId(undefined);
      setTeacherName('');
      setTeacherRole('');
      setTeacherQual('');
      setTeacherBio('');
    } catch {
      showToast('err', t('Gagal menyimpan data pengajar.', 'Failed to save faculty profile.'));
    }
  };

  const handleSaveGallery = async (e: FormEvent) => {
    e.preventDefault();
    if (galTitle.trim().length < 3 || galCaption.trim().length < 5) {
      showToast(
        'err',
        t(
          'Mohon lengkapi judul dan keterangan foto galeri.',
          'Please fill in gallery title and caption.'
        )
      );
      return;
    }
    try {
      const id = await saveGalleryItem({
        id: editingGalId,
        title: galTitle,
        caption: galCaption,
        category: galCategory,
        imageUrl: galImage,
        eventDate: galDate,
        order: gallery.length + 1,
        published: true,
      });
      await writeAuditLog({
        actorEmail,
        actorRole: cmsRole,
        action: editingGalId ? 'update_gallery' : 'create_gallery',
        targetCollection: 'gallery',
        targetId: id,
        summary: `Saved gallery item "${galTitle}"`,
      });
      showToast('ok', t('Foto galeri berhasil disimpan.', 'Gallery photo saved.'));
      setEditingGalId(undefined);
      setGalTitle('');
      setGalCaption('');
    } catch {
      showToast('err', t('Gagal menyimpan item galeri.', 'Failed to save gallery item.'));
    }
  };

  // --- Settings & WordPress Backup Import Handlers ---
  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const missions = missionText
        .split('\n')
        .map((m) => m.trim())
        .filter(Boolean);
      await saveSiteSettings({
        ...settingsForm,
        mission: missions.length > 0 ? missions : settings.mission,
      });
      await writeAuditLog({
        actorEmail,
        actorRole: cmsRole,
        action: 'update_site_settings',
        targetCollection: 'site_settings',
        targetId: 'main',
        summary: 'Updated institution profile & operational settings',
      });
      showToast(
        'ok',
        t('Profil dan pengaturan institusi berhasil diperbarui.', 'Institution settings updated.')
      );
    } catch {
      showToast('err', t('Gagal menyimpan pengaturan institusi.', 'Failed to save settings.'));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleWpFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseWordPressBackupFile(file.name, text);
      if (parsed.length === 0) {
        showToast(
          'err',
          t(
            'Tidak ada postingan/halaman yang ditemukan dalam berkas tersebut.',
            'No posts or pages detected in the uploaded archive.'
          )
        );
      } else {
        setWpParsed(parsed);
        showToast(
          'ok',
          t(
            `Berhasil membaca ${parsed.length} item arsip WordPress untuk ditinjau.`,
            `Parsed ${parsed.length} WordPress archive items for review.`
          )
        );
      }
    } catch (err) {
      showToast(
        'err',
        err instanceof Error
          ? err.message
          : t('Gagal membaca berkas backup.', 'Failed to read backup file.')
      );
    }
  };

  const handleImportWpToFirestore = async () => {
    const selected = wpParsed.filter((p) => p.selected);
    if (selected.length === 0) {
      showToast(
        'err',
        t('Pilih minimal satu artikel arsip untuk diimpor.', 'Select at least one post to import.')
      );
      return;
    }
    setImportingWp(true);
    try {
      for (const item of selected) {
        const words = item.content.split(/\s+/).length;
        await savePost({
          type: item.type,
          format: 'text',
          title: item.title,
          slug: item.slug,
          category: item.category,
          excerpt: item.excerpt,
          content: item.content,
          coverImage: item.type === 'blog' ? SCHOOL_ASSETS.crafts : SCHOOL_ASSETS.hero,
          authorName: item.authorName,
          readMinutes: Math.max(1, Math.min(60, Math.ceil(words / 180))),
          featured: false,
          published: item.status === 'publish',
        });
      }
      await writeAuditLog({
        actorEmail,
        actorRole: cmsRole,
        action: 'import_wordpress',
        targetCollection: 'posts',
        targetId: `wp-${Date.now()}`,
        summary: `Imported ${selected.length} WordPress posts`,
      });
      showToast(
        'ok',
        t(
          `${selected.length} artikel arsip berhasil diimpor ke Berita & Blog.`,
          `${selected.length} archive articles imported to News & Blog.`
        )
      );
      setWpParsed([]);
    } catch {
      showToast(
        'err',
        t('Sebagian atau seluruh proses impor gagal.', 'Import failed partially or completely.')
      );
    } finally {
      setImportingWp(false);
    }
  };

  const visibleAuthError = authError || redirectAuthError;

  // --- Gate 0: Resolving Auth Session or RBAC Role ---
  if (!authReady || (user && roleResolving)) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 space-y-3 text-center shadow-xs">
          <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
            {t('Memverifikasi Sesi & Peran RBAC', 'Verifying Session & RBAC Role')}
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {t('Menyiapkan Panel CMS Admin...', 'Preparing Admin CMS Workspace...')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t(
              'Mohon tunggu sebentar, sistem sedang memeriksa akun Google dan hak akses institusi Anda.',
              'Please wait a moment while we verify your Google account and institutional permissions.'
            )}
          </p>
        </div>
      </div>
    );
  }

  // --- Gate 1: Not Signed In ---
  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 space-y-6 text-center shadow-xs">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
              {t('Akses Terbatas Pengelola Institusi', 'Restricted Staff & Admin Access')}
            </p>
            <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
              {t('Portal CMS Admin & Pengajar', 'WiyataxLMS Admin & Faculty CMS')}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {t(
                'Masuk menggunakan akun Google Administrator, Pengajar, atau Staf Akademik yang telah terdaftar di RBAC untuk mengelola tema white-label, rapor, galeri, admisi, dan Open API.',
                'Sign in with an authorized Google account (Admin, Faculty, or Registrar Staff) to manage white-label themes, student progress reports, admissions, media CDN, and Open API keys.'
              )}
            </p>
          </div>

          <div className="flex flex-col items-center gap-3 pt-2">
            <button
              type="button"
              disabled={authLoading}
              onClick={handleLogin}
              className="gsi-material-button inline-flex items-center justify-center gap-3 px-6 py-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-900 dark:text-white hover:border-[var(--school-primary,#4F46E5)] transition-colors shadow-xs cursor-pointer disabled:opacity-60"
            >
              <svg className="w-5 h-5" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              {authLoading ? t('Menghubungkan Google...', 'Connecting Google...') : 'Sign in with Google'}
            </button>
          </div>

          {visibleAuthError && (
            <div
              role="alert"
              className="text-left p-4 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 text-red-900 dark:text-red-200 text-xs leading-relaxed flex items-start gap-2.5"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-700 dark:text-red-400" aria-hidden="true" />
              <div className="space-y-2">
                <p className="font-semibold">
                  {t('Tidak dapat membuka login Google', 'Could not complete Google Sign-In')}
                </p>
                <p>{visibleAuthError.message}</p>
                {visibleAuthError.canOfferRedirect && (
                  <button
                    type="button"
                    onClick={handleRedirectLogin}
                    className="px-3 py-1.5 bg-red-800 text-white rounded font-semibold cursor-pointer"
                  >
                    {t('Coba Masuk via Pengalihan Halaman', 'Retry via Page Redirect')}
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            {t('Orang Tua / Wali Murid & Siswa?', 'Guardian or Student?')}{' '}
            <button
              type="button"
              onClick={() => onNavigate('portal')}
              className="font-semibold text-[var(--school-primary,#4F46E5)] dark:text-indigo-400 hover:underline cursor-pointer"
            >
              {t('Buka Portal Wali & Siswa', 'Open Student & Guardian Portal')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Gate 2: Signed In but Not Authorized CMS Staff/Teacher/Admin ---
  if (!isCmsAuthorized) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 space-y-5 text-center">
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {userRole === 'parent' || userRole === 'student'
              ? t('Akun Terdaftar di Portal Siswa & Wali', 'Account Registered in Student Portal')
              : t('Akun Belum Memiliki Izin Pengelola CMS', 'Account Not Authorized for CMS')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {userRole === 'parent' || userRole === 'student'
              ? t(
                  'Akun Anda memiliki peran Wali Murid / Siswa. Silakan menuju Portal Siswa & Wali untuk melihat rapor serta kalender.',
                  'Your account holds a Guardian / Student role. Open the Student Portal to inspect progress reports and calendars.'
                )
              : t(
                  'Akun Google ini belum terdaftar sebagai Admin, Pengajar, atau Staf di direktori RBAC institusi. Hubungi administrator untuk menambahkan peran akun Anda.',
                  'This Google account is not yet registered as an Admin, Faculty member, or Registrar Staff in the institutional RBAC directory.'
                )}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {(userRole === 'parent' || userRole === 'student') && (
              <button
                type="button"
                onClick={() => onNavigate('portal')}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg hover:opacity-95 cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                {t('Buka Portal Siswa & Wali', 'Open Student Portal')}
              </button>
            )}
            <button
              type="button"
              onClick={() => void signOutAdmin()}
              className="inline-flex items-center gap-2 px-5 py-2.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold rounded-lg hover:border-[var(--school-primary,#4F46E5)] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              {t('Keluar & Ganti Akun', 'Sign Out & Switch Account')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const filteredPpdb =
    ppdbFilter === 'Semua' ? ppdbList : ppdbList.filter((r) => r.status === ppdbFilter);

  const availableTabs: Array<{ id: AdminTab; label: string }> = [
    ...(isTeacherOrAdmin
      ? [{ id: 'posts' as AdminTab, label: `${t('Berita & Blog', 'News & Blog')} (${posts.length})` }]
      : []),
    {
      id: 'universal_lms',
      label: t('Universal LMS (On/Off, OPAC, Jurnal)', 'Universal LMS & Modules'),
    },
    ...(isAdmin ? [{ id: 'appearance' as AdminTab, label: t('Tema & Tampilan', 'Appearance & Themes') }] : []),
    { id: 'media_cdn', label: `${t('Media, CDN & Backup', 'Media, CDN & Backup')} (${mediaAssets.length})` },
    ...(isAdmin ? [{ id: 'roles' as AdminTab, label: `${t('6 Peran & Kode', 'Roles & Codes')} (${userRoles.length})` }] : []),
    {
      id: 'academic_support',
      label: isTeacherOrAdmin
        ? `${t('Rapor, Kalender & Tiket', 'Reports, Calendar & Tickets')} (${tickets.length})`
        : `${t('Kalender & Tiket', 'Calendar & Tickets')} (${tickets.length})`,
    },
    { id: 'help', label: `${t('Pusat Bantuan', 'Help Center')} (${helpArticles.length})` },
    { id: 'ppdb', label: `${t('Admisi / PPDB', 'Admissions')} (${ppdbList.length})` },
    { id: 'people', label: t('Pengajar & Galeri', 'Faculty & Gallery') },
    ...(isAdmin ? [{ id: 'settings' as AdminTab, label: t('Profil, Domain & Impor', 'Profile, Domains & Import') }] : []),
    ...(isAdmin ? [{ id: 'devops' as AdminTab, label: t('API, Uptime & Audit', 'API, Uptime & Audit') }] : []),
  ];

  const inputClass =
    'w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-[var(--school-primary,#4F46E5)]';
  const cardClass =
    'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Top Admin Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
            {roleDisplayNames[cmsRole]} · {t('Dashboard Terpadu', 'Unified Workspace')}
          </p>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white mt-1">
            CMS {settings.schoolName}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t('Masuk sebagai', 'Signed in as')} {user.displayName || actorEmail} ({actorEmail})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && !hasFirestoreSeed && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedDatabase}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[var(--school-accent,#0284C7)] text-white rounded-lg hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              {seeding
                ? t('Menginisialisasi...', 'Seeding...')
                : t('Muat Data Awal ke Firestore', 'Seed Demo Data to Firestore')}
            </button>
          )}
          <button
            type="button"
            onClick={() => void signOutAdmin()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-lg hover:border-[var(--school-primary,#4F46E5)] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t('Keluar', 'Sign Out')}
          </button>
        </div>
      </header>

      {toast && (
        <div
          role="status"
          className={`p-4 rounded-xl border text-sm flex items-center gap-2.5 ${
            toast.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast.text}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl">
        {availableTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setHasSelectedTab(true);
              setActiveTab(tab.id);
            }}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id
                ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] dark:text-indigo-300 font-semibold shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB: NEWS & BLOG (WYSIWYG + SHOW SOURCE) */}
      {activeTab === 'posts' && isTeacherOrAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form onSubmit={handleSavePost} className={`lg:col-span-7 ${cardClass} p-6 space-y-4`}>
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {editingPostId
                  ? t('Sunting Artikel (WYSIWYG)', 'Edit Article (WYSIWYG)')
                  : t('Tulis Berita / Blog Baru', 'Write News / Blog Post')}
              </h2>
              {editingPostId && (
                <button
                  type="button"
                  onClick={resetPostForm}
                  className="text-xs text-[var(--school-primary,#4F46E5)] dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  {t('Batal Edit', 'Cancel Edit')}
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Jenis Publikasi', 'Publication Type')}
                </label>
                <select
                  value={postType}
                  onChange={(e) => setPostType(e.target.value as PostType)}
                  className={inputClass}
                >
                  <option value="news">{t('Berita Institusi', 'Institutional News')}</option>
                  <option value="blog">{t('Blog & Insight', 'Blog & Insights')}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Kategori', 'Category')}
                </label>
                <input
                  type="text"
                  required
                  value={postCategory}
                  onChange={(e) => setPostCategory(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Judul Artikel', 'Article Title')}
              </label>
              <input
                type="text"
                required
                maxLength={180}
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder={t('Judul berita atau artikel...', 'Post headline...')}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Ringkasan Singkat', 'Short Excerpt')}
              </label>
              <textarea
                rows={2}
                required
                maxLength={420}
                value={postExcerpt}
                onChange={(e) => setPostExcerpt(e.target.value)}
                placeholder={t(
                  'Ringkasan pembuka artikel (minimal 10 karakter)...',
                  'Short introductory summary (min 10 chars)...'
                )}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t(
                  'Isi Artikel Lengkap (Editor WYSIWYG + Show Source HTML + Sisip Media)',
                  'Full Article Body (WYSIWYG + Show Source HTML + Media Embed)'
                )}
              </label>
              <RichTextEditor
                value={postContent}
                format={postFormat}
                onChange={(nextVal, nextFmt) => {
                  setPostContent(nextVal);
                  setPostFormat(nextFmt);
                }}
                cdnConfig={theme.cdnConfig}
                mediaAssets={mediaAssets}
                driveAccessToken={driveAccessToken}
                driveAccountEmail={driveAccountEmail}
                uploaderEmail={actorEmail}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Gambar Sampul', 'Cover Image')}
                </label>
                <select
                  value={postCover}
                  onChange={(e) => setPostCover(e.target.value)}
                  className={inputClass}
                >
                  <option value={SCHOOL_ASSETS.hero}>{t('Kampus Utama', 'Main Campus')}</option>
                  <option value={SCHOOL_ASSETS.classroom}>{t('Ruang Kelas Pintar', 'Smart Classroom')}</option>
                  <option value={SCHOOL_ASSETS.crafts}>{t('Studio Kolaboratif & STEM', 'Collaborative STEM Studio')}</option>
                  <option value={SCHOOL_ASSETS.playground}>{t('Perpustakaan Digital', 'Digital Library Commons')}</option>
                  {mediaAssets
                    .filter((m) => m.mimeType.startsWith('image/'))
                    .map((m) => (
                      <option key={m.id} value={m.cdnUrl || m.url}>
                        Upload: {m.title}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Nama Penulis', 'Author Name')}
                </label>
                <input
                  type="text"
                  required
                  value={postAuthor}
                  onChange={(e) => setPostAuthor(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="flex items-center gap-6 text-xs font-medium text-slate-700 dark:text-slate-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={postPublished}
                  onChange={(e) => setPostPublished(e.target.checked)}
                />
                {t('Terbitkan ke Publik', 'Publish Publicly')}
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={postFeatured}
                  onChange={(e) => setPostFeatured(e.target.checked)}
                />
                {t('Jadikan Sorotan Utama', 'Pin as Featured')}
              </label>
            </div>

            <button
              type="submit"
              disabled={savingPost}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg hover:opacity-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {savingPost
                ? t('Menyimpan...', 'Saving...')
                : editingPostId
                  ? t('Simpan Perubahan', 'Save Changes')
                  : t('Terbitkan Artikel', 'Publish Post')}
            </button>
          </form>

          <div className={`lg:col-span-5 ${cardClass} divide-y divide-slate-200 dark:divide-slate-800`}>
            <div className="p-5">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {t('Daftar Artikel Tersimpan', 'Saved Articles')} ({posts.length})
              </h2>
            </div>
            {posts.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                {t(
                  'Belum ada artikel di database Firestore.',
                  'No published articles stored in Firestore yet.'
                )}
              </div>
            ) : (
              posts.map((post) => (
                <div key={post.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-[var(--school-accent,#0284C7)]">
                        {post.type === 'blog' ? 'Blog' : t('Berita', 'News')}
                      </span>{' '}
                      · {post.category} · {post.published ? t('Terbit', 'Published') : t('Draf', 'Draft')}
                    </p>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {post.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                      {post.excerpt}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      aria-label={`Edit ${post.title}`}
                      onClick={() => {
                        setEditingPostId(post.id);
                        setPostType(post.type);
                        setPostFormat(post.format || 'text');
                        setPostTitle(post.title);
                        setPostCategory(post.category);
                        setPostExcerpt(post.excerpt);
                        setPostContent(post.content);
                        setPostCover(post.coverImage || SCHOOL_ASSETS.hero);
                        setPostAuthor(post.authorName);
                        setPostFeatured(post.featured);
                        setPostPublished(post.published);
                      }}
                      className="p-2 border border-slate-200 dark:border-slate-700 rounded-lg hover:border-[var(--school-primary,#4F46E5)] text-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${post.title}`}
                      onClick={() =>
                        setConfirmDelete({
                          label: `artikel "${post.title}"`,
                          onConfirm: async () => {
                            await deletePost(post.id);
                            await writeAuditLog({
                              actorEmail,
                              actorRole: cmsRole,
                              action: 'delete_post',
                              targetCollection: 'posts',
                              targetId: post.id,
                              summary: `Deleted post "${post.title}"`,
                            });
                            showToast('ok', t('Artikel telah dihapus.', 'Article deleted.'));
                          },
                        })
                      }
                      className="p-2 border border-slate-200 dark:border-slate-700 rounded-lg hover:border-red-500 text-red-600 dark:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB: UNIVERSAL LMS & FEATURE SWITCHES */}
      {activeTab === 'universal_lms' && (
        <UniversalLmsAdminPanel
          actorEmail={actorEmail}
          actorRole={cmsRole}
          featureFlags={featureFlags}
          directoryEntries={directoryEntries}
          opacBooks={opacBooks}
          academicRepos={academicRepos}
          onToast={showToast}
        />
      )}

      {/* TAB: APPEARANCE & THEME EDITOR (ADMIN ONLY) */}
      {activeTab === 'appearance' && isAdmin && (
        <AppearanceThemePanel
          theme={theme}
          actorEmail={actorEmail}
          driveAccessToken={driveAccessToken}
          driveAccountEmail={driveAccountEmail}
          onToast={showToast}
        />
      )}

      {/* TAB: MEDIA, CDN & BACKUP */}
      {activeTab === 'media_cdn' && (
        <MediaCdnBackupPanel
          actorEmail={actorEmail}
          actorRole={cmsRole}
          theme={theme}
          settings={settings}
          posts={posts}
          helpArticles={helpArticles}
          gallery={gallery}
          events={events}
          mediaAssets={mediaAssets}
          backupJobs={backupJobs}
          driveAccessToken={driveAccessToken}
          driveAccountEmail={driveAccountEmail}
          canConfigureCdn={isAdmin}
          onDriveSessionChange={(tok, email) => {
            setDriveAccessToken(tok);
            setDriveAccountEmail(email);
          }}
          onToast={showToast}
        />
      )}

      {/* TAB: 5 ROLES & ACCESS CODES (ADMIN ONLY) */}
      {activeTab === 'roles' && isAdmin && (
        <RolesAndUsersPanel
          actorEmail={actorEmail}
          userRoles={userRoles}
          accessCodes={accessCodes}
          onToast={showToast}
        />
      )}

      {/* TAB: REPORTS, CALENDAR & SUPPORT TICKETS */}
      {activeTab === 'academic_support' && (
        <ReportsEventsTicketsPanel
          userRole={cmsRole}
          actorEmail={actorEmail}
          reports={reports}
          events={events}
          tickets={tickets}
          onToast={showToast}
        />
      )}

      {/* TAB: HELP CENTER FAQ */}
      {activeTab === 'help' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form onSubmit={handleSaveHelp} className={`lg:col-span-5 ${cardClass} p-6 space-y-4`}>
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {editingHelpId
                  ? t('Sunting Panduan FAQ', 'Edit FAQ Guide')
                  : t('Tambah Panduan Baru', 'Add FAQ Guide')}
              </h2>
              {editingHelpId && (
                <button
                  type="button"
                  onClick={resetHelpForm}
                  className="text-xs text-[var(--school-primary,#4F46E5)] dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  {t('Batal', 'Cancel')}
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Topik Bantuan', 'Topic')}
                </label>
                <select
                  value={helpCategory}
                  onChange={(e) => setHelpCategory(e.target.value as HelpCategory)}
                  className={inputClass}
                >
                  <option value="Pendaftaran PPDB">{formatHelpCat('Pendaftaran PPDB')}</option>
                  <option value="Jadwal & Seragam">{formatHelpCat('Jadwal & Seragam')}</option>
                  <option value="Administrasi & Biaya">{formatHelpCat('Administrasi & Biaya')}</option>
                  <option value="Kegiatan & Keamanan Anak">{formatHelpCat('Kegiatan & Keamanan Anak')}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Urutan', 'Order')}
                </label>
                <input
                  type="number"
                  min={0}
                  value={helpOrder}
                  onChange={(e) => setHelpOrder(Number(e.target.value))}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Pertanyaan', 'Question')}
              </label>
              <input
                type="text"
                required
                value={helpQuestion}
                onChange={(e) => setHelpQuestion(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Ringkasan Singkat', 'Short Summary')}
              </label>
              <input
                type="text"
                required
                value={helpSummary}
                onChange={(e) => setHelpSummary(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Penjelasan Lengkap', 'Detailed Answer')}
              </label>
              <textarea
                rows={4}
                required
                value={helpAnswer}
                onChange={(e) => setHelpAnswer(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Daftar Langkah (1 baris = 1 langkah)', 'Action Steps (1 line = 1 step)')}
              </label>
              <textarea
                rows={4}
                value={helpStepsText}
                onChange={(e) => setHelpStepsText(e.target.value)}
                placeholder={t('Langkah 1...\nLangkah 2...', 'Step 1...\nStep 2...')}
                className={inputClass}
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={helpPublished}
                onChange={(e) => setHelpPublished(e.target.checked)}
              />
              {t('Tampilkan di Pusat Bantuan Publik', 'Show in Public Help Center')}
            </label>

            <button
              type="submit"
              className="w-full py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg hover:opacity-95 cursor-pointer"
            >
              {t('Simpan Panduan', 'Save Guide')}
            </button>
          </form>

          <div className={`lg:col-span-7 ${cardClass} divide-y divide-slate-200 dark:divide-slate-800`}>
            <div className="p-5">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {t('Daftar Panduan Pusat Bantuan', 'Help Center Articles')} ({helpArticles.length})
              </h2>
            </div>
            {helpArticles.map((art) => (
              <div key={art.id} className="p-5 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-[var(--school-accent,#0284C7)] font-medium">
                    #{art.order} · {formatHelpCat(art.category)} ·{' '}
                    {art.published ? t('Aktif', 'Published') : t('Tersembunyi', 'Hidden')}
                  </p>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {art.question}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{art.summary}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingHelpId(art.id);
                      setHelpCategory(art.category);
                      setHelpQuestion(art.question);
                      setHelpSummary(art.summary);
                      setHelpAnswer(art.answer);
                      setHelpStepsText(art.steps.join('\n'));
                      setHelpOrder(art.order);
                      setHelpPublished(art.published);
                    }}
                    className="p-2 border border-slate-200 dark:border-slate-700 rounded-lg hover:border-[var(--school-primary,#4F46E5)] text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDelete({
                        label: `panduan "${art.question}"`,
                        onConfirm: async () => {
                          await deleteHelpArticle(art.id);
                          showToast('ok', t('Panduan berhasil dihapus.', 'Guide deleted.'));
                        },
                      })
                    }
                    className="p-2 border border-slate-200 dark:border-slate-700 rounded-lg hover:border-red-500 text-red-600 dark:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: ADMISSIONS / PPDB */}
      {activeTab === 'ppdb' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {t('Data Pendaftaran Admisi / PPDB Online', 'Online Admissions Registry')}
            </h2>
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
              {(['Semua', 'Menunggu Verifikasi', 'Terverifikasi', 'Diterima'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setPpdbFilter(st)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                      ppdbFilter === st
                        ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] dark:text-indigo-300 font-semibold shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {st === 'Semua' ? t('Semua', 'All') : formatPpdbStatus(st)}
                  </button>
                )
              )}
            </div>
          </div>

          <div className={`${cardClass} overflow-x-auto`}>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3.5 px-4">{t('Kode', 'Code')}</th>
                  <th className="py-3.5 px-4">{t('Calon Peserta', 'Applicant')}</th>
                  <th className="py-3.5 px-4">{t('Jalur / Program', 'Cohort / Track')}</th>
                  <th className="py-3.5 px-4">{t('Wali & Kontak', 'Guardian & Phone')}</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">{t('Aksi', 'Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredPpdb.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      {t(
                        'Belum ada data pendaftar pada filter ini.',
                        'No admission submissions match this filter.'
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredPpdb.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold tabular-nums text-[var(--school-primary,#4F46E5)] dark:text-indigo-400">
                        {row.registrationCode}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900 dark:text-white">{row.childName}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {row.birthPlace}, {row.birthDate}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-200">
                        {formatCohortLabel(row.programGroup)}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-900 dark:text-white">{row.parentName}</p>
                        <p className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {row.phoneWhatsApp}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold text-[var(--school-accent,#0284C7)]">
                        {formatPpdbStatus(row.status)}
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPpdb(row);
                            setPpdbNoteDraft(row.notes || '');
                          }}
                          className="px-3 py-1.5 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-md cursor-pointer"
                        >
                          {t('Periksa', 'Review')}
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({
                                label: `data pendaftaran ${row.childName}`,
                                onConfirm: async () => {
                                  await deletePpdbRegistration(row.id);
                                  showToast('ok', t('Data pendaftaran dihapus.', 'Submission deleted.'));
                                },
                              })
                            }
                            className="p-1.5 border border-slate-200 dark:border-slate-700 rounded-md text-red-600 dark:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: FACULTY & GALLERY */}
      {activeTab === 'people' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          {/* Educators (Write gated to Admin per firestore.rules) */}
          <div className="space-y-4">
            {isAdmin && (
              <form onSubmit={handleSaveTeacher} className={`${cardClass} p-6 space-y-3`}>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {editingTeacherId
                    ? t('Edit Profil Pengajar', 'Edit Faculty Profile')
                    : t('Tambah Profil Pengajar / Staf', 'Add Faculty / Staff Profile')}
                </h2>
                <input
                  type="text"
                  required
                  placeholder={t('Nama Lengkap & Gelar', 'Full Name & Credentials')}
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  className={inputClass}
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder={t('Jabatan (misal: Kepala Lab STEM)', 'Title (e.g., STEM Lead)')}
                    value={teacherRole}
                    onChange={(e) => setTeacherRole(e.target.value)}
                    className={inputClass}
                  />
                  <input
                    type="text"
                    required
                    placeholder={t('Kualifikasi (misal: M.Sc. EdTech)', 'Qualification (e.g., M.Ed.)')}
                    value={teacherQual}
                    onChange={(e) => setTeacherQual(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <textarea
                  rows={2}
                  required
                  placeholder={t(
                    'Deskripsi singkat pengalaman & fokus pendampingan...',
                    'Brief bio and specialization summary...'
                  )}
                  value={teacherBio}
                  onChange={(e) => setTeacherBio(e.target.value)}
                  className={inputClass}
                />
                <div className="flex items-center justify-between gap-3">
                  <select
                    value={teacherPhoto}
                    onChange={(e) => setTeacherPhoto(e.target.value)}
                    className={`${inputClass} flex-1`}
                  >
                    <option value={SCHOOL_ASSETS.crest}>{t('Logo Institusi', 'Institution Crest')}</option>
                    <option value={SCHOOL_ASSETS.classroom}>{t('Ruang Kelas Pintar', 'Smart Classroom')}</option>
                    <option value={SCHOOL_ASSETS.crafts}>{t('Studio Kolaboratif', 'Collaborative Studio')}</option>
                  </select>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg cursor-pointer shrink-0"
                  >
                    {t('Simpan Pengajar', 'Save Faculty')}
                  </button>
                </div>
              </form>
            )}

            <div className={`${cardClass} divide-y divide-slate-200 dark:divide-slate-800`}>
              <div className="p-4 border-b border-slate-200 dark:border-slate-800">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {t('Direktori Pengajar & Staf', 'Faculty & Staff Directory')} ({teachers.length})
                </h3>
              </div>
              {teachers.map((teacher) => (
                <div key={teacher.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm text-slate-900 dark:text-white">
                      {teacher.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {teacher.role} · {teacher.qualification}
                    </p>
                  </div>
                  {isAdmin && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTeacherId(teacher.id);
                          setTeacherName(teacher.name);
                          setTeacherRole(teacher.role);
                          setTeacherQual(teacher.qualification);
                          setTeacherBio(teacher.bio);
                          setTeacherPhoto(teacher.photoUrl || SCHOOL_ASSETS.crest);
                          setTeacherOrder(teacher.order);
                        }}
                        className="p-1.5 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            label: `profil ${teacher.name}`,
                            onConfirm: async () => {
                              await deleteTeacher(teacher.id);
                              showToast('ok', t('Data pengajar dihapus.', 'Faculty profile removed.'));
                            },
                          })
                        }
                        className="p-1.5 border border-slate-200 dark:border-slate-700 rounded-md text-red-600 dark:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Gallery */}
          <div className="space-y-4">
            <form onSubmit={handleSaveGallery} className={`${cardClass} p-6 space-y-3`}>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {editingGalId
                  ? t('Edit Foto Galeri', 'Edit Gallery Photo')
                  : t('Tambah Foto Kegiatan', 'Add Campus Gallery Item')}
              </h2>
              <input
                type="text"
                required
                placeholder={t('Judul Kegiatan', 'Activity Title')}
                value={galTitle}
                onChange={(e) => setGalTitle(e.target.value)}
                className={inputClass}
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={galCategory}
                  onChange={(e) => setGalCategory(e.target.value as GalleryCategory)}
                  className={inputClass}
                >
                  <option value="Kegiatan Belajar">{formatGalleryCat('Kegiatan Belajar')}</option>
                  <option value="Lomba & Prestasi">{formatGalleryCat('Lomba & Prestasi')}</option>
                  <option value="Pentas Seni">{formatGalleryCat('Pentas Seni')}</option>
                  <option value="Lingkungan Sekolah">{formatGalleryCat('Lingkungan Sekolah')}</option>
                </select>
                <input
                  type="text"
                  required
                  placeholder={t('Bulan & Tahun (misal: Nov 2026)', 'Month & Year (e.g., Nov 2026)')}
                  value={galDate}
                  onChange={(e) => setGalDate(e.target.value)}
                  className={inputClass}
                />
              </div>
              <textarea
                rows={2}
                required
                placeholder={t('Keterangan singkat dokumentasi...', 'Short documentary caption...')}
                value={galCaption}
                onChange={(e) => setGalCaption(e.target.value)}
                className={inputClass}
              />
              <div className="flex items-center justify-between gap-3">
                <select
                  value={galImage}
                  onChange={(e) => setGalImage(e.target.value)}
                  className={`${inputClass} flex-1`}
                >
                  <option value={SCHOOL_ASSETS.hero}>{t('Kampus Utama', 'Main Campus')}</option>
                  <option value={SCHOOL_ASSETS.classroom}>{t('Ruang Kelas Pintar', 'Smart Classroom')}</option>
                  <option value={SCHOOL_ASSETS.playground}>{t('Perpustakaan Digital', 'Digital Library Commons')}</option>
                  <option value={SCHOOL_ASSETS.crafts}>{t('Studio Kolaboratif & STEM', 'Collaborative STEM Studio')}</option>
                  {mediaAssets
                    .filter((m) => m.mimeType.startsWith('image/'))
                    .map((m) => (
                      <option key={m.id} value={m.cdnUrl || m.url}>
                        Upload: {m.title}
                      </option>
                    ))}
                </select>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg cursor-pointer shrink-0"
                >
                  {t('Simpan Galeri', 'Save Photo')}
                </button>
              </div>
            </form>

            <div className={`${cardClass} divide-y divide-slate-200 dark:divide-slate-800`}>
              {gallery.map((g) => (
                <div key={g.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm text-slate-900 dark:text-white">{g.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {formatGalleryCat(g.category)} · {g.eventDate}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGalId(g.id);
                        setGalTitle(g.title);
                        setGalCaption(g.caption);
                        setGalCategory(g.category);
                        setGalImage(g.imageUrl);
                        setGalDate(g.eventDate);
                      }}
                      className="p-1.5 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          label: `foto "${g.title}"`,
                          onConfirm: async () => {
                            await deleteGalleryItem(g.id);
                            showToast('ok', t('Foto galeri dihapus.', 'Gallery photo removed.'));
                          },
                        })
                      }
                      className="p-1.5 border border-slate-200 dark:border-slate-700 rounded-md text-red-600 dark:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: INSTITUTION PROFILE, MULTI-TENANT DOMAINS & WORDPRESS BACKUP IMPORTER (ADMIN ONLY) */}
      {activeTab === 'settings' && isAdmin && (
        <div className="space-y-8">
          <DomainMultiTenantPanel
            actorEmail={actorEmail}
            tenantDomains={tenantDomains}
            onToast={showToast}
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form onSubmit={handleSaveSettings} className={`lg:col-span-7 ${cardClass} p-6 space-y-4`}>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white pb-3 border-b border-slate-200 dark:border-slate-800">
              {t('Pengaturan Profil Resmi Institusi', 'White-Label Institution Settings')}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Nama Institusi', 'Institution Name')}
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.schoolName}
                  onChange={(e) => setSettingsForm({ ...settingsForm, schoolName: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Nomor WhatsApp (628...)', 'WhatsApp Number')}
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.whatsappNumber}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, whatsappNumber: e.target.value })
                  }
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Tahun Akademik Admisi', 'Academic Year')}
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.academicYear}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, academicYear: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Jam Operasional', 'Operating Hours')}
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.operatingHours}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, operatingHours: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Email Kontak Resmi', 'Official Contact Email')}
              </label>
              <input
                type="email"
                required
                value={settingsForm.email}
                onChange={(e) => setSettingsForm({ ...settingsForm, email: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Alamat Lengkap Kampus', 'Campus Address')}
              </label>
              <input
                type="text"
                required
                value={settingsForm.address}
                onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Sambutan Pimpinan / Rektor / Kepala Sekolah', 'Director / Principal Welcome')}
              </label>
              <textarea
                rows={4}
                required
                value={settingsForm.principalWelcome}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, principalWelcome: e.target.value })
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Visi Institusi', 'Institutional Vision')}
              </label>
              <textarea
                rows={2}
                required
                value={settingsForm.vision}
                onChange={(e) => setSettingsForm({ ...settingsForm, vision: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Misi (1 baris = 1 butir)', 'Mission Statements (1 line = 1 point)')}
              </label>
              <textarea
                rows={4}
                required
                value={missionText}
                onChange={(e) => setMissionText(e.target.value)}
                className={inputClass}
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={settingsForm.ppdbOpen}
                onChange={(e) => setSettingsForm({ ...settingsForm, ppdbOpen: e.target.checked })}
              />
              {t('Buka Formulir Pendaftaran Admisi Online', 'Enable Online Admissions Intake')}
            </label>

            <div>
              <button
                type="submit"
                disabled={savingSettings}
                className="px-6 py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg hover:opacity-95 cursor-pointer"
              >
                {savingSettings
                  ? t('Menyimpan...', 'Saving...')
                  : t('Simpan Pengaturan Institusi', 'Save Institution Settings')}
              </button>
            </div>
          </form>

          {/* WordPress Backup Importer */}
          <div className={`lg:col-span-5 ${cardClass} p-6 space-y-5`}>
            <div className="space-y-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
                {t('Migrasi & Pemulihan Arsip CMS', 'Legacy Content Migration')}
              </p>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {t('Impor Backup WordPress (XML / JSON)', 'Import WordPress Archive (XML / JSON)')}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {t(
                  'Apabila Anda melakukan migrasi dari situs WordPress kampus/sekolah lama, unggah berkas ekspor ',
                  'Migrating from an existing WordPress portal? Upload your WordPress export '
                )}
                <code>.xml</code> (WXR) {t('atau', 'or')} <code>.json</code>{' '}
                {t(
                  'untuk memulihkan artikel berita dan blog ke Firestore secara langsung.',
                  'file here to preview and import articles into Firestore.'
                )}
              </p>
            </div>

            <label className="block border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 text-center bg-slate-50 dark:bg-slate-800/60 hover:border-[var(--school-primary,#4F46E5)] transition-colors cursor-pointer">
              <FileUp className="w-6 h-6 text-[var(--school-primary,#4F46E5)] dark:text-indigo-400 mx-auto mb-2" />
              <span className="text-sm font-semibold text-slate-900 dark:text-white block">
                {t(
                  'Pilih Berkas WordPress (.xml atau .json)',
                  'Choose WordPress Archive (.xml or .json)'
                )}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {t(
                  'Diproses langsung di browser sebelum disimpan ke Firestore',
                  'Parsed client-side before importing to Firestore'
                )}
              </span>
              <input
                type="file"
                accept=".xml,.json"
                onChange={handleWpFileUpload}
                className="sr-only"
              />
            </label>

            {wpParsed.length > 0 && (
              <div className="space-y-3">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  {t('Pratinjau Artikel Terdeteksi', 'Detected Posts Preview')} (
                  {wpParsed.filter((x) => x.selected).length}/{wpParsed.length}{' '}
                  {t('dipilih', 'selected')}):
                </p>
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
                  {wpParsed.map((item, idx) => (
                    <label
                      key={item.id}
                      className="p-3 flex items-start gap-2.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={(e) => {
                          const next = [...wpParsed];
                          next[idx] = { ...item, selected: e.target.checked };
                          setWpParsed(next);
                        }}
                        className="mt-0.5"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-white truncate">
                          {item.title}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          {item.type === 'blog' ? 'Blog' : t('Berita', 'News')} · {item.category} ·{' '}
                          {item.status}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={importingWp}
                  onClick={handleImportWpToFirestore}
                  className="w-full py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg hover:opacity-95 cursor-pointer"
                >
                  {importingWp
                    ? t('Mengimpor Artikel...', 'Importing Posts...')
                    : t('Impor Artikel Terpilih ke Firestore', 'Import Selected Posts to Firestore')}
                </button>
              </div>
            )}
          </div>
        </div>
        </div>
      )}

      {/* TAB: DEVELOPER OPS, PUBLIC API, WEBHOOKS, UPTIME & AUDIT LOGS (ADMIN ONLY) */}
      {activeTab === 'devops' && isAdmin && (
        <DeveloperOpsPanel
          actorEmail={actorEmail}
          siteStats={siteStats}
          apiKeys={apiKeys}
          webhooks={webhooks}
          uptimeChecks={uptimeChecks}
          auditLogs={auditLogs}
          settings={settings}
          theme={theme}
          posts={posts}
          helpArticles={helpArticles}
          events={events}
          mediaAssets={mediaAssets}
          onToast={showToast}
        />
      )}

      {/* PPDB Inspection Modal */}
      {selectedPpdb && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className={`${cardClass} max-w-lg w-full p-6 space-y-5 shadow-xl`}>
            <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <p className="font-mono text-xs text-[var(--school-primary,#4F46E5)] dark:text-indigo-400 font-semibold">
                  {selectedPpdb.registrationCode}
                </p>
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {selectedPpdb.childName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPpdb(null)}
                className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                {t('Tutup', 'Close')}
              </button>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  {t('Nama Panggilan', 'Preferred Name')}
                </dt>
                <dd className="font-medium text-slate-900 dark:text-white">
                  {selectedPpdb.nickname}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  {t('Jalur / Program', 'Cohort')}
                </dt>
                <dd className="font-medium text-slate-900 dark:text-white">
                  {formatCohortLabel(selectedPpdb.programGroup)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  {t('Tempat, Tgl Lahir', 'Birth Place & Date')}
                </dt>
                <dd className="font-medium text-slate-900 dark:text-white tabular-nums">
                  {selectedPpdb.birthPlace}, {selectedPpdb.birthDate}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  {t('Wali / Kontak', 'Guardian')}
                </dt>
                <dd className="font-medium text-slate-900 dark:text-white">
                  {selectedPpdb.parentName}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500 dark:text-slate-400">{t('Alamat', 'Address')}</dt>
                <dd className="font-medium text-slate-900 dark:text-white">
                  {selectedPpdb.address}
                </dd>
              </div>
            </dl>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Catatan Verifikasi Admin', 'Registrar Verification Notes')}
              </label>
              <textarea
                rows={2}
                value={ppdbNoteDraft}
                onChange={(e) => setPpdbNoteDraft(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              {(['Menunggu Verifikasi', 'Terverifikasi', 'Diterima'] as PpdbStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={async () => {
                    await updatePpdbStatus(selectedPpdb.id, st, ppdbNoteDraft);
                    await writeAuditLog({
                      actorEmail,
                      actorRole: cmsRole,
                      action: 'update_ppdb_status',
                      targetCollection: 'ppdb_registrations',
                      targetId: selectedPpdb.id,
                      summary: `Updated admissions status for ${selectedPpdb.childName} to ${st}`,
                    });
                    void fireWebhooksForEvent('ppdb.updated', {
                      registrationCode: selectedPpdb.registrationCode,
                      childName: selectedPpdb.childName,
                      status: st,
                    });
                    showToast(
                      'ok',
                      t(
                        `Status pendaftar diperbarui menjadi "${formatPpdbStatus(st)}".`,
                        `Applicant status updated to "${formatPpdbStatus(st)}".`
                      )
                    );
                    setSelectedPpdb(null);
                  }}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                    selectedPpdb.status === st
                      ? 'bg-[var(--school-primary,#4F46E5)] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  Set: {formatPpdbStatus(st)}
                </button>
              ))}
              <a
                href={`https://wa.me/${selectedPpdb.phoneWhatsApp.replace(/[^0-9]/g, '').replace(/^0/, '62')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[var(--school-primary,#4F46E5)] dark:text-indigo-400 hover:underline"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                {t('Hubungi WA', 'Contact WA')}
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Custom Confirmation Dialog */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className={`${cardClass} max-w-md w-full p-6 space-y-4 shadow-xl`}>
            <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {t('Konfirmasi Penghapusan', 'Confirm Deletion')}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {t(
                `Apakah Anda yakin ingin menghapus ${confirmDelete.label}? Tindakan ini tidak dapat dibatalkan.`,
                `Are you sure you want to delete ${confirmDelete.label}? This action cannot be undone.`
              )}
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg cursor-pointer"
              >
                {t('Batal', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = confirmDelete.onConfirm;
                  setConfirmDelete(null);
                  await fn();
                }}
                className="px-4 py-2 text-xs font-semibold bg-red-700 text-white rounded-lg hover:bg-red-800 cursor-pointer"
              >
                {t('Ya, Hapus Permanen', 'Delete Permanently')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
