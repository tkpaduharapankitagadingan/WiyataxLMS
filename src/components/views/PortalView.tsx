import { useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  BookOpen,
  Calendar,
  Download,
  KeyRound,
  LogOut,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  formatAuthErrorMessage,
  signInWithGoogle,
  signInWithGoogleRedirect,
  signOutAdmin,
  type AuthErrorInfo,
} from '../../firebase.ts';
import {
  subscribeReportsForParentEmail,
  subscribeReportsForStudentEmail,
  verifyPortalAccessCode,
} from '../../services/ecosystemService.ts';
import type {
  AccessCode,
  MediaAsset,
  PortalPass,
  RouteView,
  SchoolEvent,
  StudentReport,
  UserRole,
} from '../../types.ts';
import { DEMO_PORTAL_ACCESS_CODE, useDemo } from '../../contexts/DemoContext.tsx';

interface PortalViewProps {
  user: User | null;
  userRole: UserRole | null;
  authReady?: boolean;
  roleResolving?: boolean;
  redirectAuthError?: AuthErrorInfo | null;
  onClearRedirectError?: () => void;
  events: SchoolEvent[];
  downloads: MediaAsset[];
  onNavigate: (view: RouteView) => void;
}

export function PortalView({
  user,
  userRole,
  authReady = true,
  roleResolving = false,
  redirectAuthError = null,
  onClearRedirectError,
  events,
  downloads,
  onNavigate,
}: PortalViewProps) {
  const { t, tenant } = useDemo();
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<AuthErrorInfo | null>(null);

  // Google-linked reports
  const [googleReports, setGoogleReports] = useState<StudentReport[]>([]);

  // Backup Access Code login state (Classroom-style)
  const [accessCodeInput, setAccessCodeInput] = useState('');
  const [codeLoading, setCodeLoading] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [activeCodeDoc, setActiveCodeDoc] = useState<AccessCode | null>(null);
  const [activePass, setActivePass] = useState<PortalPass | null>(null);
  const [isDemoPreviewSession, setIsDemoPreviewSession] = useState(false);

  useEffect(() => {
    if (!user?.email || !user.emailVerified || !userRole || userRole === 'public') {
      setGoogleReports([]);
      return;
    }
    const email = user.email.toLowerCase();
    const unsubParent = subscribeReportsForParentEmail(
      email,
      (rows) => setGoogleReports(rows),
      () => {}
    );
    const unsubStudent = subscribeReportsForStudentEmail(
      email,
      (rows) => {
        if (rows.length > 0) {
          setGoogleReports((prev) => {
            const ids = new Set(prev.map((p) => p.id));
            return [...prev, ...rows.filter((r) => !ids.has(r.id))];
          });
        }
      },
      () => {}
    );
    return () => {
      unsubParent();
      unsubStudent();
    };
  }, [user, userRole]);

  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    setAuthError(null);
    onClearRedirectError?.();
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(formatAuthErrorMessage(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const buildDemoPassFallback = (code: string): { codeDoc: AccessCode; portalPass: PortalPass } => {
    const sampleStudent =
      tenant.id === 'university'
        ? 'Raka Pratama (NIM 202604108)'
        : tenant.id === 'preschool'
        ? 'Nadia Putri Ramadhani'
        : 'Aria Wijaya (Grade 8-A)';
    const trackDisplay = t(tenant.cohortBLabelId, tenant.cohortBLabelEn);
    const now = new Date();
    return {
      codeDoc: {
        id: code,
        code,
        role: 'student',
        studentName: sampleStudent,
        classGroup: 'Kelompok B',
        active: true,
        createdBy: 'demo@wiyataxlms.dev',
        createdAt: now,
        updatedAt: now,
      },
      portalPass: {
        accessCode: code,
        role: 'student',
        studentName: sampleStudent,
        classGroup: 'Kelompok B',
        semester: t('Semester 1 (Ganjil)', 'Fall Term · Semester 1'),
        academicYear: tenant.settings.academicYear,
        attendance: { hadir: 52, izin: 2, sakit: 1, alpha: 0 },
        assessments: {
          nilaiAgamaBudiPekerti: t(
            `Konsisten menunjukkan etika akademik, kolaborasi tim, dan tanggung jawab di jalur ${trackDisplay}.`,
            `Consistently demonstrates ethical leadership, peer collaboration, and responsibility within ${trackDisplay}.`
          ),
          jatiDiri: t(
            'Aktif memimpin diskusi kelompok, manajemen waktu belajar mandiri stabil, serta adaptif di kelas hybrid.',
            'Proactively leads cohort discussions, maintains strong independent study habits, and excels in hybrid sessions.'
          ),
          dasarLiterasiSteam: t(
            'Capai skor evaluasi 92/100 pada proyek terapan STEM, literasi digital, dan presentasi portofolio.',
            'Achieved 92/100 evaluation rubric score across applied STEM projects, analytical writing, and portfolio defense.'
          ),
        },
        teacherNotes: t(
          'Ini adalah Pratinjau Demo Interaktif WiyataxLMS (WX-DEMO-2026). Pada produksi, data rapor dibaca real-time dari koleksi Firestore portal_passes / student_reports.',
          'Interactive WiyataxLMS Demo Preview (WX-DEMO-2026). In production, report cards stream live from Firestore portal_passes / student_reports.'
        ),
        active: true,
        updatedAt: now,
      },
    };
  };

  const verifyOrPreviewCode = async (rawCode: string) => {
    const cleanCode = rawCode.trim().toUpperCase();
    if (cleanCode.length < 8) {
      setCodeError(
        t(
          `Masukkan kode akses minimal 8 karakter (contoh Demo: ${DEMO_PORTAL_ACCESS_CODE}).`,
          `Enter an access code of at least 8 characters (Demo code: ${DEMO_PORTAL_ACCESS_CODE}).`
        )
      );
      return;
    }
    setCodeLoading(true);
    setCodeError(null);
    try {
      const res = await verifyPortalAccessCode(cleanCode);
      if (res.codeDoc) {
        setActiveCodeDoc(res.codeDoc);
        setActivePass(res.portalPass);
        setIsDemoPreviewSession(false);
      } else if (cleanCode === DEMO_PORTAL_ACCESS_CODE) {
        const demo = buildDemoPassFallback(cleanCode);
        setActiveCodeDoc(demo.codeDoc);
        setActivePass(demo.portalPass);
        setIsDemoPreviewSession(true);
      } else {
        setCodeError(
          t(
            'Kode akses tidak valid atau sudah dinonaktifkan oleh pengelola.',
            'Invalid or inactive access code. Try the 1-click Demo Access Code below.'
          )
        );
      }
    } catch {
      if (cleanCode === DEMO_PORTAL_ACCESS_CODE) {
        const demo = buildDemoPassFallback(cleanCode);
        setActiveCodeDoc(demo.codeDoc);
        setActivePass(demo.portalPass);
        setIsDemoPreviewSession(true);
      } else {
        setCodeError(
          t(
            'Gagal memeriksa kode akses. Pastikan koneksi internet aktif.',
            'Failed to verify access code. Please check your connection.'
          )
        );
      }
    } finally {
      setCodeLoading(false);
    }
  };

  const handleCodeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await verifyOrPreviewCode(accessCodeInput);
  };

  const handleOneClickDemo = async () => {
    setAccessCodeInput(DEMO_PORTAL_ACCESS_CODE);
    await verifyOrPreviewCode(DEMO_PORTAL_ACCESS_CODE);
  };

  const isStaffMember = userRole === 'admin' || userRole === 'teacher' || userRole === 'staff';
  const hasPortalSession = Boolean(user || activeCodeDoc);
  const visibleAuthError = authError || redirectAuthError;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <header className="pb-6 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
            {t('Layanan Akademik Siswa & Wali', 'Student & Guardian Academic Portal')}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-slate-50">
            {t('Portal Siswa & Wali Murid', 'Student & Guardian Portal')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
            {t(
              'Pantau rapor capaian pembelajaran, rekap kehadiran, agenda kelas, serta modul unduhan dalam satu portal terpadu.',
              'Monitor formative progress reports, attendance records, upcoming academic schedules, and course downloads in one place.'
            )}
          </p>
        </div>

        {(user || activeCodeDoc) && (
          <div className="flex flex-wrap items-center gap-2">
            {user && roleResolving && (
              <span className="text-xs text-slate-500 dark:text-slate-400 px-2 py-1">
                {t('Memverifikasi peran...', 'Verifying role...')}
              </span>
            )}
            {isStaffMember && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="px-4 py-2 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                {t('Buka Panel CMS Pengelola', 'Open Admin CMS')}
              </button>
            )}
            {userRole && userRole !== 'public' && (
              <button
                type="button"
                onClick={() => onNavigate('class')}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs font-semibold rounded-lg hover:border-[var(--school-primary,#4F46E5)] cursor-pointer"
              >
                {t('Buka Virtual Class', 'Open Virtual Class')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setActiveCodeDoc(null);
                setActivePass(null);
                setIsDemoPreviewSession(false);
                if (user) void signOutAdmin();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs font-medium rounded-lg hover:border-red-600 hover:text-red-600 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t('Keluar Portal', 'Sign Out')}
            </button>
          </div>
        )}
      </header>

      {!hasPortalSession ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Option 1: Google Sign-In */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[var(--school-primary,#4F46E5)]">
                <UserCheck className="w-4 h-4" />
                {t('Opsi 1 · Akun Google Terdaftar', 'Option 1 · Linked Google Account')}
              </div>
              <h2 className="font-serif text-2xl font-semibold text-slate-900 dark:text-slate-100">
                {t('Masuk Otomatis dengan Google', 'Single Sign-On via Google')}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {t(
                  'Masuk tanpa kode akses apabila email Google Anda sudah ditautkan oleh Administrator atau Pengajar ke data siswa.',
                  'Access records seamlessly if your Google email is linked by an administrator or instructor to a learner profile.'
                )}
              </p>
              {visibleAuthError && (
                <div className="p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg text-xs text-red-900 dark:text-red-200">
                  {visibleAuthError.message}
                  {visibleAuthError.canOfferRedirect && (
                    <button
                      type="button"
                      onClick={() => void signInWithGoogleRedirect()}
                      className="block mt-2 underline font-semibold text-[var(--school-primary,#4F46E5)] cursor-pointer"
                    >
                      {t('Coba Masuk via Pengalihan Halaman', 'Try Redirect Sign-In')}
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={authLoading || !authReady}
              className="gsi-material-button inline-flex items-center justify-center gap-3 w-full px-5 py-3 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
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
              <span>{authLoading ? t('Menghubungkan...', 'Connecting...') : 'Sign in with Google'}</span>
            </button>
          </section>

          {/* Option 2: Classroom-style Unique Access Code + 1-Click Demo */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[var(--school-accent,#0284C7)]">
                <KeyRound className="w-4 h-4" />
                {t('Opsi 2 · Kode Akses Kelas & Demo', 'Option 2 · Unique Access Code')}
              </div>
              <h2 className="font-serif text-2xl font-semibold text-slate-900 dark:text-slate-100">
                {t('Masuk dengan Kode Akses Unik', 'Sign In with Access Code')}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {t(
                  'Masukkan kode akses siswa/wali yang diterbitkan sekolah, atau klik tombol Demo Instan di bawah untuk mencoba pratinjau portal.',
                  'Enter an institution-issued student/guardian access code, or use the instant Demo button below to preview a live report card.'
                )}
              </p>
            </div>

            <form onSubmit={handleCodeSubmit} className="space-y-3">
              {codeError && (
                <p className="p-2.5 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg text-xs text-red-900 dark:text-red-200">
                  {codeError}
                </p>
              )}
              <input
                type="text"
                required
                value={accessCodeInput}
                onChange={(e) => setAccessCodeInput(e.target.value.toUpperCase())}
                placeholder={`Example: ${DEMO_PORTAL_ACCESS_CODE}`}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg font-mono text-sm tracking-wider text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={codeLoading}
                className="w-full py-3 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg hover:opacity-95 cursor-pointer"
              >
                {codeLoading
                  ? t('Memeriksa Kode...', 'Verifying Code...')
                  : t('Buka Portal Siswa', 'Unlock Student Portal')}
              </button>
              <button
                type="button"
                disabled={codeLoading}
                onClick={() => void handleOneClickDemo()}
                className="w-full py-2.5 px-3 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold rounded-lg hover:border-[var(--school-primary,#4F46E5)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--school-primary,#4F46E5)]" />
                {t(
                  `1-Klik Demo Portal (${DEMO_PORTAL_ACCESS_CODE})`,
                  `1-Click Demo Access (${DEMO_PORTAL_ACCESS_CODE})`
                )}
              </button>
            </form>
          </section>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Session Identity Banner */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-6 h-6 text-[var(--school-primary,#4F46E5)]" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t('Status Sesi Portal', 'Portal Session')}
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {activeCodeDoc
                    ? `${activeCodeDoc.studentName} · ${
                        activeCodeDoc.classGroup === 'Kelompok B'
                          ? t(tenant.cohortBLabelId, tenant.cohortBLabelEn)
                          : t(tenant.cohortALabelId, tenant.cohortALabelEn)
                      } (${activeCodeDoc.code})`
                    : `${user?.displayName || t('Pengguna Terdaftar', 'Authenticated User')} · ${(
                        userRole || 'parent'
                      ).toUpperCase()}`}
                </p>
              </div>
            </div>
            <span className="font-mono text-xs text-[var(--school-primary,#4F46E5)] font-semibold">
              {isDemoPreviewSession
                ? t('MODE PRATINJAU DEMO', 'DEMO PREVIEW SESSION')
                : t('AKSES TERVERIFIKASI', 'VERIFIED ACCESS')}
            </span>
          </div>

          {/* Rapor & Absensi Cards */}
          <section className="space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[var(--school-primary,#4F46E5)]" />
              {t('Rapor Perkembangan & Rekap Kehadiran', 'Progress Report & Attendance Summary')}
            </h2>

            {user && !activeCodeDoc && !roleResolving && userRole === 'public' ? (
              <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-6 space-y-3 text-sm text-amber-950 dark:text-amber-100">
                <p className="font-semibold">
                  {t(
                    'Akun Anda saat ini berstatus Pengunjung / Pendaftar (PUBLIC).',
                    'Your Google account is currently registered with a Visitor / Applicant (PUBLIC) role.'
                  )}
                </p>
                <p className="text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                  {t(
                    'Akun PUBLIC dapat berkomentar di Berita & Karya Siswa, membuka Direktori Khusus Login, serta menjelajahi Katalog OPAC & Jurnal/Repository, namun belum terhubung ke data rapor internal siswa. Hubungi pengelola untuk menautkan peran siswa/wali, atau keluar lalu masuk menggunakan Kode Akses Siswa.',
                    'PUBLIC accounts can comment on News & Student Articles, view Logged-in Directory entries, and browse OPAC & Journals, but do not have access to private student records. Ask an administrator to assign your student/guardian role, or sign out and use a Student Access Code.'
                  )}
                </p>
              </div>
            ) : activePass ? (
              <ReportCardDisplay
                studentName={activePass.studentName}
                classGroup={
                  activePass.classGroup === 'Kelompok B'
                    ? t(tenant.cohortBLabelId, tenant.cohortBLabelEn)
                    : t(tenant.cohortALabelId, tenant.cohortALabelEn)
                }
                semester={activePass.semester}
                academicYear={activePass.academicYear}
                attendance={activePass.attendance}
                assessments={activePass.assessments}
                teacherNotes={activePass.teacherNotes}
              />
            ) : googleReports.length > 0 ? (
              <div className="space-y-6">
                {googleReports.map((rep) => (
                  <ReportCardDisplay
                    key={rep.id}
                    studentName={rep.studentName}
                    classGroup={
                      rep.classGroup === 'Kelompok B'
                        ? t(tenant.cohortBLabelId, tenant.cohortBLabelEn)
                        : t(tenant.cohortALabelId, tenant.cohortALabelEn)
                    }
                    semester={rep.semester}
                    academicYear={rep.academicYear}
                    attendance={rep.attendance}
                    assessments={rep.assessments}
                    teacherNotes={rep.teacherNotes}
                  />
                ))}
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-sm text-slate-600 dark:text-slate-300">
                {t(
                  'Belum ada catatan rapor yang ditautkan ke akun Google ini. Hubungi administrator untuk menautkan email Anda atau gunakan Kode Akses Siswa.',
                  'No progress reports are linked to this Google account yet. Contact an administrator or sign in with a unique Student Access Code.'
                )}
              </div>
            )}
          </section>

          {/* Class Events & Downloads Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <h3 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[var(--school-primary,#4F46E5)]" />
                {t('Agenda Terdekat', 'Upcoming Events')}
              </h3>
              {events.length > 0 ? (
                <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {events.slice(0, 5).map((ev) => (
                    <li key={ev.id} className="py-3">
                      <p className="font-mono text-xs text-[var(--school-accent,#0284C7)] font-semibold">
                        {ev.eventDate} · {ev.audience}
                      </p>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{ev.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{ev.location}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {t('Belum ada agenda kegiatan terjadwal.', 'No upcoming activities scheduled.')}
                </p>
              )}
            </section>

            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <h3 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Download className="w-4 h-4 text-[var(--school-primary,#4F46E5)]" />
                {t('Unduhan & Modul Belajar', 'Learning Modules & Downloads')}
              </h3>
              {downloads.length > 0 ? (
                <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {downloads.slice(0, 5).map((d) => (
                    <li key={d.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {d.title}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {d.fileName}
                        </p>
                      </div>
                      <a
                        href={d.cdnUrl || d.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-xs font-semibold text-[var(--school-primary,#4F46E5)] shrink-0 hover:bg-white dark:hover:bg-slate-700"
                      >
                        {t('Unduh', 'Download')}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {t('Belum ada modul atau dokumen belajar.', 'No downloadable modules published yet.')}
                </p>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

function ReportCardDisplay({
  studentName,
  classGroup,
  semester,
  academicYear,
  attendance,
  assessments,
  teacherNotes,
}: {
  studentName: string;
  classGroup: string;
  semester: string;
  academicYear: string;
  attendance: { hadir: number; izin: number; sakit: number; alpha: number };
  assessments: {
    nilaiAgamaBudiPekerti: string;
    jatiDiri: string;
    dasarLiterasiSteam: string;
  };
  teacherNotes: string;
}) {
  const { t } = useDemo();
  return (
    <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--school-accent,#0284C7)]">
            {classGroup} · {t('Tahun Akademik', 'Academic Year')} {academicYear}
          </p>
          <h3 className="font-serif text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {studentName}
          </h3>
        </div>
        <span className="font-mono text-xs font-semibold text-[var(--school-primary,#4F46E5)]">
          {semester}
        </span>
      </div>

      {/* Attendance Strip */}
      <div className="grid grid-cols-4 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg divide-x divide-slate-200 dark:divide-slate-700 text-center">
        {[
          { label: t('Hadir', 'Present'), val: attendance.hadir },
          { label: t('Izin', 'Excused'), val: attendance.izin },
          { label: t('Sakit', 'Medical'), val: attendance.sakit },
          { label: t('Alpha', 'Absent'), val: attendance.alpha },
        ].map((item) => (
          <div key={item.label} className="py-3 px-2">
            <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {item.label}
            </p>
            <p className="font-mono text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {item.val}
            </p>
          </div>
        ))}
      </div>

      {/* 3 Competency Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
        <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg space-y-1">
          <p className="text-xs font-semibold text-[var(--school-primary,#4F46E5)]">
            {t('Etika, Sikap & Karakter', 'Ethics, Conduct & Character')}
          </p>
          <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
            {assessments.nilaiAgamaBudiPekerti || t('Berkembang Sesuai Harapan', 'Meets Expectations')}
          </p>
        </div>
        <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg space-y-1">
          <p className="text-xs font-semibold text-[var(--school-primary,#4F46E5)]">
            {t('Kemandirian & Kepemimpinan', 'Autonomy & Collaboration')}
          </p>
          <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
            {assessments.jatiDiri || t('Berkembang Sesuai Harapan', 'Meets Expectations')}
          </p>
        </div>
        <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg space-y-1">
          <p className="text-xs font-semibold text-[var(--school-primary,#4F46E5)]">
            {t('Kompetensi Inti, Literasi & STEM', 'Core Mastery, Literacy & STEM')}
          </p>
          <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
            {assessments.dasarLiterasiSteam || t('Berkembang Sesuai Harapan', 'Meets Expectations')}
          </p>
        </div>
      </div>

      <div className="p-4 bg-slate-100/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-lg text-sm">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-1">
          {t('Catatan Pembimbing / Wali Kelas', 'Advisor / Instructor Notes')}
        </p>
        <p className="text-slate-800 dark:text-slate-200 leading-relaxed">{teacherNotes}</p>
      </div>
    </article>
  );
}
