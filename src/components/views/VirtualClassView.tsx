import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileUp,
  HelpCircle,
  Lock,
  LogIn,
  MessageSquare,
  Pin,
  Plus,
  Send,
  UserCheck,
} from 'lucide-react';
import type {
  AttendanceMark,
  LmsAssignment,
  LmsAttendanceSession,
  LmsCourse,
  LmsDiscussionThread,
  LmsEnrollment,
  LmsQuiz,
  LmsQuizAttempt,
  LmsSubmission,
  RouteView,
  SiteSettings,
  UserRole,
} from '../../types.ts';
import { auth, formatAuthErrorMessage, signInWithGoogle } from '../../firebase.ts';
import {
  addDiscussionReply,
  buildGradebookCsv,
  createDiscussionThread,
  dispatchNotificationAndEmail,
  gradeAssignmentSubmission,
  joinCourseByCode,
  saveAttendanceSession,
  saveCourseAssignment,
  saveCourseQuiz,
  saveLmsCourse,
  submitAssignmentWork,
  submitQuizAttempt,
  subscribeCourseAssignments,
  subscribeCourseAttendance,
  subscribeCourseDiscussions,
  subscribeCourseQuizAttempts,
  subscribeCourseQuizzes,
  subscribeCourseSubmissions,
  subscribeLmsCourses,
  subscribeUserEnrollments,
  togglePinDiscussion,
} from '../../services/lmsService.ts';
import { useDemo } from '../../contexts/DemoContext.tsx';

interface VirtualClassViewProps {
  user: User | null;
  userRole: UserRole | null;
  selectedCourseId?: string;
  settings: SiteSettings;
  emailNotificationsEnabled: boolean;
  emailWebhookUrl?: string;
  emailSenderLabel?: string;
  onNavigate: (view: RouteView, opts?: { courseId?: string }) => void;
}

type ClassTab = 'materi' | 'tugas' | 'kuis' | 'presensi' | 'forum' | 'nilai';

export function VirtualClassView({
  user,
  userRole,
  selectedCourseId,
  settings,
  emailNotificationsEnabled,
  emailWebhookUrl,
  emailSenderLabel,
  onNavigate,
}: VirtualClassViewProps) {
  const { t, lang } = useDemo();
  const [courses, setCourses] = useState<LmsCourse[]>([]);
  const [enrollments, setEnrollments] = useState<LmsEnrollment[]>([]);
  const [activeCourseId, setActiveCourseId] = useState<string>(selectedCourseId || '');
  const [activeTab, setActiveTab] = useState<ClassTab>('materi');

  const [assignments, setAssignments] = useState<LmsAssignment[]>([]);
  const [submissions, setSubmissions] = useState<LmsSubmission[]>([]);
  const [quizzes, setQuizzes] = useState<LmsQuiz[]>([]);
  const [attempts, setAttempts] = useState<LmsQuizAttempt[]>([]);
  const [attendance, setAttendance] = useState<LmsAttendanceSession[]>([]);
  const [discussions, setDiscussions] = useState<LmsDiscussionThread[]>([]);

  // Forms & interactive state
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joining, setJoining] = useState(false);
  const [showNewCourse, setShowNewCourse] = useState(false);
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseCohort, setNewCourseCohort] = useState('');
  const [newCourseTitle, setNewCourseTitle] = useState('');
  const [newCourseSubject, setNewCourseSubject] = useState('');
  const [newCourseDesc, setNewCourseDesc] = useState('');

  // Assignment create + submit + grading
  const [newAsgTitle, setNewAsgTitle] = useState('');
  const [newAsgInstructions, setNewAsgInstructions] = useState('');
  const [newAsgDue, setNewAsgDue] = useState('2026-12-15');
  const [submittingAsgId, setSubmittingAsgId] = useState<string | null>(null);
  const [answerDraft, setAnswerDraft] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [gradingSubId, setGradingSubId] = useState<string | null>(null);
  const [gradeScore, setGradeScore] = useState(90);
  const [gradeFeedback, setGradeFeedback] = useState('');

  // CBT Quiz state
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [newQuizTitle, setNewQuizTitle] = useState('');
  const [newQPrompt, setNewQPrompt] = useState('');
  const [newQOpt0, setNewQOpt0] = useState('');
  const [newQOpt1, setNewQOpt1] = useState('');
  const [newQOpt2, setNewQOpt2] = useState('');
  const [newQCorrect, setNewQCorrect] = useState(0);

  // Attendance state
  const [newAttTitle, setNewAttTitle] = useState('');
  const [newAttDate, setNewAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attStudentEmail, setAttStudentEmail] = useState<Record<string, string>>({});
  const [attStudentName, setAttStudentName] = useState<Record<string, string>>({});
  const [attMarkChoice, setAttMarkChoice] = useState<Record<string, AttendanceMark>>({});

  // Discussion Forum state
  const [newThreadTitle, setNewThreadTitle] = useState('');
  const [newThreadBody, setNewThreadBody] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const isTeacherOrAdmin = userRole === 'admin' || userRole === 'teacher' || userRole === 'staff';
  const isInternal = isTeacherOrAdmin || userRole === 'student' || userRole === 'parent';

  useEffect(() => {
    if (!user || !isInternal) return;
    const unsubCourses = subscribeLmsCourses(
      (rows) => {
        setCourses(rows);
        if (!activeCourseId && rows.length > 0) {
          setActiveCourseId(selectedCourseId || rows[0].id);
        }
      },
      () => {},
      isTeacherOrAdmin
    );
    const unsubEnroll = subscribeUserEnrollments(user.email || '', setEnrollments, () => {});
    return () => {
      unsubCourses();
      unsubEnroll();
    };
  }, [user, isInternal, isTeacherOrAdmin, selectedCourseId, activeCourseId]);

  useEffect(() => {
    if (selectedCourseId) setActiveCourseId(selectedCourseId);
  }, [selectedCourseId]);

  const activeCourse = useMemo(
    () => courses.find((c) => c.id === activeCourseId) || null,
    [courses, activeCourseId]
  );

  const isEnrolledInActive = useMemo(() => {
    if (isTeacherOrAdmin) return true;
    return enrollments.some((e) => e.courseId === activeCourseId);
  }, [isTeacherOrAdmin, enrollments, activeCourseId]);

  useEffect(() => {
    if (!activeCourseId || !user || !isEnrolledInActive) {
      setAssignments([]);
      setSubmissions([]);
      setQuizzes([]);
      setAttempts([]);
      setAttendance([]);
      setDiscussions([]);
      return;
    }
    const u1 = subscribeCourseAssignments(activeCourseId, setAssignments, () => {}, isTeacherOrAdmin);
    const u2 = subscribeCourseSubmissions(activeCourseId, isTeacherOrAdmin, user.email || '', setSubmissions, () => {});
    const u3 = subscribeCourseQuizzes(activeCourseId, setQuizzes, () => {}, isTeacherOrAdmin);
    const u4 = subscribeCourseQuizAttempts(activeCourseId, isTeacherOrAdmin, user.email || '', setAttempts, () => {});
    const u5 = subscribeCourseAttendance(activeCourseId, setAttendance, () => {});
    const u6 = subscribeCourseDiscussions(activeCourseId, setDiscussions, () => {});
    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
    };
  }, [activeCourseId, user, isEnrolledInActive, isTeacherOrAdmin]);

  const notifyOk = (text: string) => setToast({ type: 'ok', text });
  const notifyErr = (text: string) => setToast({ type: 'err', text });

  const handleLogin = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      notifyErr(formatAuthErrorMessage(err).message);
    }
  };

  const handleJoinByCode = async (e: FormEvent) => {
    e.preventDefault();
    if (!user?.email || !joinCodeInput.trim()) return;
    setJoining(true);
    try {
      const joined = await joinCourseByCode({
        joinCode: joinCodeInput,
        uid: user.uid,
        email: user.email,
        displayName: user.displayName || user.email.split('@')[0],
        role: isTeacherOrAdmin ? 'instructor' : 'student',
      });
      setJoinCodeInput('');
      setActiveCourseId(joined.id);
      onNavigate('class', { courseId: joined.id });
      notifyOk(t(`Berhasil bergabung ke kelas ${joined.title}!`, `Enrolled in ${joined.title}!`));
    } catch (err) {
      notifyErr(err instanceof Error ? err.message : t('Kode kelas tidak valid.', 'Invalid class code.'));
    } finally {
      setJoining(false);
    }
  };

  const handleCreateCourse = async (e: FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    try {
      const id = await saveLmsCourse({
        code: newCourseCode,
        title: newCourseTitle,
        subject: newCourseSubject,
        description: newCourseDesc,
        instructorName: user.displayName || user.email.split('@')[0],
        instructorEmail: user.email,
        cohortLabel: newCourseCohort || 'Kelas Hibrida',
        published: true,
        allowSelfEnroll: true,
        certificateEnabled: true,
        modules: [
          {
            id: `mod-${Date.now()}`,
            title: 'Modul 1 · Silabus & Pengantar Materi',
            summary: newCourseDesc.slice(0, 140),
            weekLabel: 'Pekan 1',
          },
        ],
      });
      setShowNewCourse(false);
      setNewCourseCode('');
      setNewCourseCohort('');
      setNewCourseTitle('');
      setNewCourseSubject('');
      setNewCourseDesc('');
      setActiveCourseId(id);
      notifyOk(t('Kelas virtual baru berhasil dibuat.', 'Virtual class created.'));
    } catch (err) {
      notifyErr(err instanceof Error ? err.message : t('Gagal membuat kelas.', 'Failed to create course.'));
    }
  };

  const handleFileUploadR2 = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !auth.currentUser) return;
    setUploadingFile(true);
    try {
      const token = await auth.currentUser.getIdToken();
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'media');
      const res = await fetch('/api/r2-storage', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = (await res.json()) as { ok?: boolean; url?: string; key?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Upload ke R2 tidak tersedia di mode ini; tempel URL Drive/Cloud.');
      }
      setAttachmentUrl(data.url);
      setAttachmentName(file.name);
      notifyOk(t(`Berkas "${file.name}" diunggah.`, `Uploaded "${file.name}".`));
    } catch (err) {
      notifyErr(err instanceof Error ? err.message : t('Unggah berkas gagal; gunakan URL lampiran.', 'Upload failed; paste an attachment URL instead.'));
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSubmitWork = async (asg: LmsAssignment) => {
    if (!user?.email || !activeCourse) return;
    if (!answerDraft.trim() && !attachmentUrl.trim()) {
      notifyErr(t('Isi jawaban teks atau lampirkan berkas/tautan tugas.', 'Provide answer text or attach a file/URL.'));
      return;
    }
    try {
      await submitAssignmentWork({
        courseId: activeCourse.id,
        assignmentId: asg.id,
        assignmentTitle: asg.title,
        studentUid: user.uid,
        studentEmail: user.email,
        studentName: user.displayName || user.email.split('@')[0],
        textAnswer: answerDraft || `Lampiran berkas: ${attachmentName || attachmentUrl}`,
        submissionUrl: attachmentUrl,
        fileName: attachmentName,
      });
      setSubmittingAsgId(null);
      setAnswerDraft('');
      setAttachmentUrl('');
      setAttachmentName('');

      if (activeCourse.instructorEmail) {
        void dispatchNotificationAndEmail({
          recipientEmail: activeCourse.instructorEmail,
          type: 'assignment_new',
          title: `Pengumpulan Tugas Baru · ${activeCourse.code}`,
          body: `${user.displayName || user.email} mengumpulkan "${asg.title}".`,
          targetRoute: `/class/${activeCourse.id}`,
          sendEmail: emailNotificationsEnabled,
          webhookUrl: emailWebhookUrl,
          senderLabel: emailSenderLabel,
        });
      }
      notifyOk(t('Tugas berhasil dikumpulkan & notifikasi dikirim ke pengajar!', 'Assignment submitted!'));
    } catch (err) {
      notifyErr(err instanceof Error ? err.message : t('Gagal mengumpulkan tugas.', 'Submission failed.'));
    }
  };

  const handleSaveGrade = async (sub: LmsSubmission) => {
    if (!user?.email || !activeCourse) return;
    try {
      await gradeAssignmentSubmission({
        courseId: activeCourse.id,
        submissionId: sub.id,
        score: gradeScore,
        feedback: gradeFeedback,
        gradedBy: user.email,
      });
      setGradingSubId(null);
      void dispatchNotificationAndEmail({
        recipientEmail: sub.studentEmail,
        type: 'assignment_graded',
        title: `Nilai Tugas Diterbitkan (${gradeScore}/100) · ${activeCourse.code}`,
        body: `Pengajar menilai tugas Anda dengan skor ${gradeScore}. Catatan: ${gradeFeedback || '-'}`,
        targetRoute: `/class/${activeCourse.id}`,
        sendEmail: emailNotificationsEnabled,
        webhookUrl: emailWebhookUrl,
        senderLabel: emailSenderLabel,
      });
      notifyOk(t('Nilai tersimpan & siswa dinotifikasi (Web + Email).', 'Grade saved and student notified.'));
    } catch (err) {
      notifyErr(err instanceof Error ? err.message : t('Gagal menyimpan nilai.', 'Grading failed.'));
    }
  };

  const handleSubmitQuiz = async (quiz: LmsQuiz) => {
    if (!user?.email || !activeCourse) return;
    const answers = quiz.questions.map((_, idx) =>
      typeof quizAnswers[idx] === 'number' ? quizAnswers[idx] : -1
    );
    const res = await submitQuizAttempt({
      courseId: activeCourse.id,
      quiz,
      studentUid: user.uid,
      studentEmail: user.email,
      studentName: user.displayName || user.email.split('@')[0],
      answers,
    });
    setActiveQuizId(null);
    notifyOk(
      t(
        `Kuis dinilai otomatis: Skor ${res.scorePercent}% (${res.passed ? 'LULUS' : 'PERLU REMEDI'})`,
        `Auto-graded: ${res.scorePercent}% (${res.passed ? 'PASSED' : 'NEEDS REVIEW'})`
      )
    );
  };

  const handleExportCsv = () => {
    if (!activeCourse) return;
    const csv = buildGradebookCsv({
      course: activeCourse,
      assignments,
      submissions,
      quizzes,
      attempts,
      attendance,
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-nilai-${activeCourse.code.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Compute student's personal completion metrics for E-Certificate
  const myMetrics = useMemo(() => {
    if (!user) return { assignAvg: 0, quizAvg: 0, hadirCount: 0, finalScore: 0, eligible: false };
    const mySubs = submissions.filter((s) => s.studentUid === user.uid && typeof s.score === 'number');
    const assignAvg = mySubs.length
      ? Math.round(mySubs.reduce((a, b) => a + (b.score || 0), 0) / mySubs.length)
      : 0;
    const myAtts = attempts.filter((a) => a.studentUid === user.uid);
    const quizAvg = myAtts.length
      ? Math.round(myAtts.reduce((a, b) => a + b.scorePercent, 0) / myAtts.length)
      : 0;
    const hadirCount = attendance.reduce(
      (acc, sess) =>
        acc +
        (sess.records.some(
          (e) => e.studentEmail.toLowerCase() === user.email?.toLowerCase() && e.mark === 'hadir'
        )
          ? 1
          : 0),
      0
    );
    const finalScore =
      mySubs.length && myAtts.length
        ? Math.round(assignAvg * 0.55 + quizAvg * 0.45)
        : mySubs.length
          ? assignAvg
          : quizAvg;
    return { assignAvg, quizAvg, hadirCount, finalScore, eligible: finalScore >= 70 };
  }, [user, submissions, attempts, attendance]);

  if (!user || !isInternal) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-4">
          <Lock className="w-10 h-10 mx-auto text-[var(--school-primary,#4F46E5)]" />
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-100">
            {t('Virtual Class (/class) · Moodle × Classroom', 'Virtual Class (/class)')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xl mx-auto">
            {!user
              ? t(
                  'Masuk dengan akun Google terdaftar untuk mengakses kelas virtual, unggah tugas, kuis CBT otomatis, presensi, forum Q&A, dan E-Sertifikat.',
                  'Sign in with a verified school account to access virtual classes, assignments, CBT quizzes, attendance, and E-Certificates.'
                )
              : t(
                  'Akun Anda berstatus Public Visitor. Hubungi Admin sekolah untuk mengaktifkan peran Siswa, Guru, Staf, atau Wali agar dapat bergabung di Virtual Class.',
                  'Your account currently holds a Public role. Ask an administrator to assign Student, Guardian, or Faculty access to enter /class.'
                )}
          </p>
          {!user && (
            <button
              type="button"
              onClick={() => void handleLogin()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {t('Login Google Sekarang', 'Sign In with Google')}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <header className="pb-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
            {t('Ruang Pembelajaran Hibrida · /class', 'Hybrid Virtual Classroom · /class')}
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-50">
            {t('Virtual Class Terpadu', 'Integrated Virtual Classrooms')}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form onSubmit={handleJoinByCode} className="flex items-center gap-2">
            <input
              type="text"
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value)}
              placeholder={t('Kode Kelas (mis: STEM2026)', 'Join Code (e.g. STEM2026)')}
              className="px-3 py-2 text-xs font-mono uppercase bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 w-44"
            />
            <button
              type="submit"
              disabled={joining}
              className="px-3.5 py-2 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              {joining ? '...' : t('Gabung Kelas', 'Join')}
            </button>
          </form>
          {isTeacherOrAdmin && (
            <button
              type="button"
              onClick={() => setShowNewCourse((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {t('Buat Kelas', 'New Class')}
            </button>
          )}
        </div>
      </header>

      {toast && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium ${
            toast.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          {toast.text}
        </div>
      )}

      {showNewCourse && isTeacherOrAdmin && (
        <form
          onSubmit={handleCreateCourse}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          <input
            type="text"
            required
            placeholder="Kode Kelas / Gabung (mis: BIO2026)"
            value={newCourseCode}
            onChange={(e) => setNewCourseCode(e.target.value)}
            className="px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
          />
          <input
            type="text"
            placeholder="Angkatan / Rombel (mis: XII IPA)"
            value={newCourseCohort}
            onChange={(e) => setNewCourseCohort(e.target.value)}
            className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
          />
          <input
            type="text"
            required
            placeholder={t('Judul Kelas Virtual', 'Course Title')}
            value={newCourseTitle}
            onChange={(e) => setNewCourseTitle(e.target.value)}
            className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
          />
          <input
            type="text"
            required
            placeholder={t('Mata Pelajaran / Program Studi', 'Subject / Department')}
            value={newCourseSubject}
            onChange={(e) => setNewCourseSubject(e.target.value)}
            className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
          />
          <textarea
            rows={2}
            required
            placeholder={t('Deskripsi singkat & capaian pembelajaran...', 'Course syllabus summary...')}
            value={newCourseDesc}
            onChange={(e) => setNewCourseDesc(e.target.value)}
            className="sm:col-span-2 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
          />
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewCourse(false)}
              className="px-4 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
            >
              {t('Batal', 'Cancel')}
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg cursor-pointer"
            >
              {t('Simpan Kelas', 'Create Course')}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Course Switcher Sidebar */}
        <aside className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
          <div className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            {t('Daftar Kelas', 'Courses')} ({courses.length})
          </div>
          {courses.map((c) => {
            const enrolled = isTeacherOrAdmin || enrollments.some((e) => e.courseId === c.id);
            const active = c.id === activeCourseId;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setActiveCourseId(c.id);
                  onNavigate('class', { courseId: c.id });
                }}
                className={`w-full text-left p-4 transition-colors cursor-pointer ${
                  active ? 'bg-indigo-50/80 dark:bg-indigo-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                  <span className="font-semibold text-[var(--school-accent,#0284C7)]">{c.code}</span>
                  <span>{enrolled ? t('Aktif', 'Joined') : t('Terkunci', 'Join Code')}</span>
                </div>
                <p className="font-semibold text-sm text-slate-900 dark:text-slate-100 mt-1">
                  {c.title}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">{c.instructorName}</p>
              </button>
            );
          })}
        </aside>

        {/* Main Classroom Workspace */}
        <section className="lg:col-span-9 space-y-6">
          {activeCourse ? (
            !isEnrolledInActive ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-4">
                <Lock className="w-8 h-8 mx-auto text-[var(--school-primary,#4F46E5)]" />
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {activeCourse.code} · {activeCourse.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
                  {t(
                    `Anda belum terdaftar di kelas ini. Masukkan kode gabung kelas (${activeCourse.code}) pada kolom Gabung Kelas di kanan atas.`,
                    `You are not enrolled yet. Enter class code (${activeCourse.code}) in the top bar.`
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => setJoinCodeInput(activeCourse.code)}
                  className="px-4 py-2 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg cursor-pointer"
                >
                  {t(`Isi Kode ${activeCourse.code}`, `Prefill ${activeCourse.code}`)}
                </button>
              </div>
            ) : (
              <>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-mono text-[var(--school-accent,#0284C7)]">
                        {activeCourse.code} · {activeCourse.subject} · {activeCourse.cohortLabel}
                      </p>
                      <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
                        {activeCourse.title}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {t('Pengajar', 'Instructor')}: {activeCourse.instructorName}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {activeCourse.description}
                  </p>

                  {/* 6 Tabs */}
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    {(
                      [
                        { id: 'materi', label: t('Materi & Modul', 'Modules'), icon: BookOpen },
                        { id: 'tugas', label: t('Tugas & Upload', 'Assignments'), icon: FileUp },
                        { id: 'kuis', label: t('Kuis CBT', 'Auto Quiz'), icon: HelpCircle },
                        { id: 'presensi', label: t('Presensi Sesi', 'Attendance'), icon: UserCheck },
                        { id: 'forum', label: t('Forum Q&A', 'Q&A Forum'), icon: MessageSquare },
                        { id: 'nilai', label: t('Nilai, CSV & E-Sertifikat', 'Grades & E-Cert'), icon: Award },
                      ] as const
                    ).map((tb) => {
                      const Icon = tb.icon;
                      return (
                        <button
                          key={tb.id}
                          type="button"
                          onClick={() => setActiveTab(tb.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                            activeTab === tb.id
                              ? 'bg-[var(--school-primary,#4F46E5)] text-white font-semibold'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {tb.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* TAB 1: MATERI */}
                {activeTab === 'materi' && (
                  <div className="space-y-3">
                    {activeCourse.modules.map((mod, i) => (
                      <div
                        key={mod.id || i}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1.5"
                      >
                        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                          {mod.title}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300">{mod.summary}</p>
                        {mod.resourceUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              if (mod.resourceUrl === '/opac') onNavigate('opac');
                              else onNavigate('docs');
                            }}
                            className="text-xs font-semibold text-[var(--school-primary,#4F46E5)] hover:underline cursor-pointer pt-1"
                          >
                            {t('Buka Sumber Referensi Modul', 'Open Resource')}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* TAB 2: TUGAS & UPLOAD */}
                {activeTab === 'tugas' && (
                  <div className="space-y-6">
                    {isTeacherOrAdmin && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          await saveCourseAssignment(activeCourse.id, {
                            title: newAsgTitle,
                            instructions: newAsgInstructions,
                            dueDate: newAsgDue,
                            maxScore: 100,
                            rubricSummary: 'Penilaian ketepatan & kelengkapan tugas',
                            published: true,
                            createdByEmail: user.email || '',
                          });
                          setNewAsgTitle('');
                          setNewAsgInstructions('');
                          notifyOk(t('Tugas baru diterbitkan ke kelas.', 'Assignment posted.'));
                        }}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
                      >
                        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                          {t('Tambah Tugas Baru', 'Post New Assignment')}
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <input
                            type="text"
                            required
                            value={newAsgTitle}
                            onChange={(e) => setNewAsgTitle(e.target.value)}
                            placeholder={t('Judul Tugas', 'Assignment Title')}
                            className="sm:col-span-2 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                          />
                          <input
                            type="date"
                            required
                            value={newAsgDue}
                            onChange={(e) => setNewAsgDue(e.target.value)}
                            className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg tabular-nums"
                          />
                        </div>
                        <textarea
                          rows={2}
                          required
                          value={newAsgInstructions}
                          onChange={(e) => setNewAsgInstructions(e.target.value)}
                          placeholder={t('Instruksi & rubrik penilaian...', 'Instructions & rubric...')}
                          className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg cursor-pointer"
                        >
                          {t('Terbitkan Tugas', 'Publish Assignment')}
                        </button>
                      </form>
                    )}

                    {assignments.map((asg) => {
                      const mySub = submissions.find(
                        (s) => s.assignmentId === asg.id && s.studentUid === user.uid
                      );
                      const asgSubs = submissions.filter((s) => s.assignmentId === asg.id);

                      return (
                        <div
                          key={asg.id}
                          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="text-xs font-mono text-[var(--school-accent,#0284C7)] tabular-nums">
                                Tenggat: {asg.dueDate} · Skor Maks: {asg.maxScore}
                              </p>
                              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                                {asg.title}
                              </h3>
                              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                                {asg.instructions}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setSubmittingAsgId(submittingAsgId === asg.id ? null : asg.id)
                              }
                              className="px-3.5 py-2 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg cursor-pointer"
                            >
                              {mySub
                                ? t('Perbarui Pengumpulan', 'Update Submission')
                                : t('Kumpulkan / Upload Tugas', 'Submit Work')}
                            </button>
                          </div>

                          {mySub && (
                            <div className="p-3 bg-slate-50 dark:bg-slate-800/70 rounded-lg text-xs space-y-1">
                              <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                                {mySub.status === 'graded'
                                  ? `Dinilai: ${mySub.score}/${asg.maxScore} · Catatan: ${mySub.feedback || '-'}`
                                  : 'Sudah Dikumpulkan (Menunggu Penilaian Guru)'}
                              </p>
                              {mySub.submissionUrl && (
                                <p className="font-mono text-slate-600 dark:text-slate-300 truncate">
                                  Berkas: {mySub.fileName || mySub.submissionUrl}
                                </p>
                              )}
                            </div>
                          )}

                          {submittingAsgId === asg.id && (
                            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg space-y-3">
                              <textarea
                                rows={3}
                                value={answerDraft}
                                onChange={(e) => setAnswerDraft(e.target.value)}
                                placeholder={t('Catatan / jawaban teks tugas...', 'Answer text or submission notes...')}
                                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                              />
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <label className="flex items-center gap-2 px-3 py-2 text-xs border border-dashed border-slate-300 dark:border-slate-600 rounded-lg cursor-pointer bg-white dark:bg-slate-900">
                                  <FileUp className="w-4 h-4 text-[var(--school-primary,#4F46E5)]" />
                                  <span>
                                    {uploadingFile
                                      ? t('Mengunggah ke R2...', 'Uploading...')
                                      : attachmentName || t('Unggah Berkas (R2 / PDF / ZIP)', 'Upload File (R2)')}
                                  </span>
                                  <input type="file" onChange={handleFileUploadR2} className="hidden" />
                                </label>
                                <input
                                  type="url"
                                  value={attachmentUrl}
                                  onChange={(e) => setAttachmentUrl(e.target.value)}
                                  placeholder="Atau tempel URL Google Drive / GitHub..."
                                  className="px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleSubmitWork(asg)}
                                className="px-4 py-2 text-xs font-semibold bg-emerald-600 text-white rounded-lg cursor-pointer"
                              >
                                {t('Kirim Pengumpulan Tugas', 'Submit Assignment')}
                              </button>
                            </div>
                          )}

                          {/* Teacher Grading Queue */}
                          {isTeacherOrAdmin && asgSubs.length > 0 && (
                            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                {t('Daftar Pengumpulan Siswa', 'Student Submissions')} ({asgSubs.length})
                              </p>
                              {asgSubs.map((sub) => (
                                <div
                                  key={sub.id}
                                  className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs"
                                >
                                  <div>
                                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                                      {sub.studentName} ({sub.studentEmail})
                                    </p>
                                    <p className="text-slate-600 dark:text-slate-300">{sub.textAnswer}</p>
                                    {sub.submissionUrl && (
                                      <a
                                        href={sub.submissionUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-[var(--school-primary,#4F46E5)] underline"
                                      >
                                        {sub.fileName || sub.submissionUrl}
                                      </a>
                                    )}
                                  </div>

                                  {gradingSubId === sub.id ? (
                                    <div className="flex flex-wrap items-center gap-2">
                                      <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={gradeScore}
                                        onChange={(e) => setGradeScore(Number(e.target.value))}
                                        className="w-20 px-2 py-1 border rounded bg-white dark:bg-slate-900 tabular-nums"
                                      />
                                      <input
                                        type="text"
                                        value={gradeFeedback}
                                        onChange={(e) => setGradeFeedback(e.target.value)}
                                        placeholder="Catatan rubrik..."
                                        className="px-2 py-1 border rounded bg-white dark:bg-slate-900"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => void handleSaveGrade(sub)}
                                        className="px-3 py-1 bg-emerald-600 text-white rounded font-semibold cursor-pointer"
                                      >
                                        Simpan
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setGradingSubId(sub.id);
                                        setGradeScore(sub.score ?? 90);
                                        setGradeFeedback(sub.feedback ?? '');
                                      }}
                                      className="px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-md font-semibold cursor-pointer"
                                    >
                                      {sub.status === 'graded' ? `Skor: ${sub.score}` : t('Beri Nilai', 'Grade')}
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* TAB 3: KUIS CBT OTOMATIS */}
                {activeTab === 'kuis' && (
                  <div className="space-y-6">
                    {isTeacherOrAdmin && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          await saveCourseQuiz(activeCourse.id, {
                            title: newQuizTitle,
                            description: 'Evaluasi CBT Pilihan Ganda',
                            passingScore: 70,
                            durationMinutes: 15,
                            published: true,
                            questions: [
                              {
                                id: 'q-1',
                                prompt: newQPrompt,
                                options: [newQOpt0, newQOpt1, newQOpt2].filter(Boolean),
                                correctIndex: newQCorrect,
                                points: 100,
                              },
                            ],
                            createdByEmail: user.email || '',
                          });
                          setNewQuizTitle('');
                          setNewQPrompt('');
                          setNewQOpt0('');
                          setNewQOpt1('');
                          setNewQOpt2('');
                          notifyOk(t('Kuis pilihan ganda CBT ditambahkan.', 'Quiz published.'));
                        }}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
                      >
                        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                          {t('Buat Kuis Pilihan Ganda (Auto-Graded CBT)', 'Create Auto-Graded Quiz')}
                        </h3>
                        <input
                          type="text"
                          required
                          value={newQuizTitle}
                          onChange={(e) => setNewQuizTitle(e.target.value)}
                          placeholder={t('Judul Kuis (mis: Evaluasi Bab 2)', 'Quiz Title')}
                          className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                        />
                        <input
                          type="text"
                          required
                          value={newQPrompt}
                          onChange={(e) => setNewQPrompt(e.target.value)}
                          placeholder={t('Pertanyaan nomor 1...', 'Question prompt...')}
                          className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            required
                            value={newQOpt0}
                            onChange={(e) => setNewQOpt0(e.target.value)}
                            placeholder="Opsi A"
                            className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                          />
                          <input
                            type="text"
                            required
                            value={newQOpt1}
                            onChange={(e) => setNewQOpt1(e.target.value)}
                            placeholder="Opsi B"
                            className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                          />
                          <input
                            type="text"
                            required
                            value={newQOpt2}
                            onChange={(e) => setNewQOpt2(e.target.value)}
                            placeholder="Opsi C"
                            className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <select
                            value={newQCorrect}
                            onChange={(e) => setNewQCorrect(Number(e.target.value))}
                            className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                          >
                            <option value={0}>Kunci Jawaban: Opsi A</option>
                            <option value={1}>Kunci Jawaban: Opsi B</option>
                            <option value={2}>Kunci Jawaban: Opsi C</option>
                          </select>
                          <button
                            type="submit"
                            className="px-4 py-2 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg cursor-pointer"
                          >
                            {t('Simpan Kuis CBT', 'Publish Quiz')}
                          </button>
                        </div>
                      </form>
                    )}

                    {quizzes.map((qz) => {
                      const myAttempt = attempts.find(
                        (a) => a.quizId === qz.id && a.studentUid === user.uid
                      );
                      return (
                        <div
                          key={qz.id}
                          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="text-xs font-mono text-[var(--school-accent,#0284C7)] tabular-nums">
                                {qz.questions.length} Soal · KKM {qz.passingScore}% · {qz.durationMinutes} Menit
                              </p>
                              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                                {qz.title}
                              </h3>
                            </div>
                            {myAttempt ? (
                              <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                Skor Anda: {myAttempt.scorePercent}% ({myAttempt.passed ? 'LULUS' : 'REMEDI'})
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setQuizAnswers({});
                                  setActiveQuizId(activeQuizId === qz.id ? null : qz.id);
                                }}
                                className="px-4 py-2 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg cursor-pointer"
                              >
                                {t('Mulai Kuis CBT', 'Start Quiz')}
                              </button>
                            )}
                          </div>

                          {activeQuizId === qz.id && (
                            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-4">
                              {qz.questions.map((q, qIdx) => (
                                <div key={q.id || qIdx} className="space-y-2">
                                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                    {qIdx + 1}. {q.prompt}
                                  </p>
                                  <div className="space-y-1.5 pl-2">
                                    {q.options.map((opt, oIdx) => (
                                      <label
                                        key={oIdx}
                                        className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                                      >
                                        <input
                                          type="radio"
                                          name={`quiz-${qz.id}-${qIdx}`}
                                          checked={quizAnswers[qIdx] === oIdx}
                                          onChange={() =>
                                            setQuizAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))
                                          }
                                        />
                                        <span>{opt}</span>
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              ))}
                              <button
                                type="button"
                                onClick={() => void handleSubmitQuiz(qz)}
                                className="px-4 py-2 text-xs font-semibold bg-emerald-600 text-white rounded-lg cursor-pointer"
                              >
                                {t('Kumpulkan & Nilai Otomatis', 'Submit & Auto-Grade')}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* TAB 4: PRESENSI DIGITAL */}
                {activeTab === 'presensi' && (
                  <div className="space-y-6">
                    {isTeacherOrAdmin && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          await saveAttendanceSession(activeCourse.id, {
                            sessionTitle: newAttTitle,
                            sessionDate: newAttDate,
                            meetingNumber: attendance.length + 1,
                            records: [],
                            recordedByEmail: user.email || '',
                          });
                          setNewAttTitle('');
                          notifyOk(t('Sesi presensi baru dibuka.', 'Attendance session created.'));
                        }}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap gap-3 items-center"
                      >
                        <input
                          type="text"
                          required
                          value={newAttTitle}
                          onChange={(e) => setNewAttTitle(e.target.value)}
                          placeholder={t('Judul Sesi Pertemuan (mis: Pertemuan 2)', 'Session Title')}
                          className="flex-1 min-w-[200px] px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                        />
                        <input
                          type="date"
                          required
                          value={newAttDate}
                          onChange={(e) => setNewAttDate(e.target.value)}
                          className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg tabular-nums"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg cursor-pointer"
                        >
                          {t('Buka Sesi Presensi', 'Open Attendance')}
                        </button>
                      </form>
                    )}

                    {attendance.map((sess) => {
                      const myEntry = sess.records.find(
                        (e) => e.studentEmail.toLowerCase() === user.email?.toLowerCase()
                      );
                      return (
                        <div
                          key={sess.id}
                          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="text-xs font-mono text-[var(--school-accent,#0284C7)] tabular-nums">
                                Pertemuan #{sess.meetingNumber} · {sess.sessionDate} · {sess.records.length}{' '}
                                {t('tercatat', 'recorded')}
                              </p>
                              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                                {sess.sessionTitle}
                              </h3>
                            </div>
                            {myEntry ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                <ClipboardCheck className="w-4 h-4" />
                                Status: {myEntry.mark.toUpperCase()}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                {t('Dicatat oleh pengajar kelas', 'Recorded by instructor')}
                              </span>
                            )}
                          </div>

                          {sess.records.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                              {sess.records.map((rec, idx) => (
                                <div
                                  key={`${rec.studentEmail}-${idx}`}
                                  className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between"
                                >
                                  <span className="text-slate-800 dark:text-slate-200 truncate">
                                    {rec.studentName}
                                  </span>
                                  <span className="font-mono font-semibold uppercase text-[var(--school-primary,#4F46E5)]">
                                    {rec.mark}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          {isTeacherOrAdmin && (
                            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2 items-center">
                              <input
                                type="email"
                                value={attStudentEmail[sess.id] || ''}
                                onChange={(e) =>
                                  setAttStudentEmail((prev) => ({ ...prev, [sess.id]: e.target.value }))
                                }
                                placeholder="Email siswa..."
                                className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                              />
                              <input
                                type="text"
                                value={attStudentName[sess.id] || ''}
                                onChange={(e) =>
                                  setAttStudentName((prev) => ({ ...prev, [sess.id]: e.target.value }))
                                }
                                placeholder="Nama siswa..."
                                className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                              />
                              <select
                                value={attMarkChoice[sess.id] || 'hadir'}
                                onChange={(e) =>
                                  setAttMarkChoice((prev) => ({
                                    ...prev,
                                    [sess.id]: e.target.value as AttendanceMark,
                                  }))
                                }
                                className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                              >
                                <option value="hadir">Hadir</option>
                                <option value="izin">Izin</option>
                                <option value="sakit">Sakit</option>
                                <option value="alpha">Alpha</option>
                              </select>
                              <button
                                type="button"
                                onClick={async () => {
                                  const em = (attStudentEmail[sess.id] || '').trim().toLowerCase();
                                  const nm = (attStudentName[sess.id] || em.split('@')[0] || 'Siswa').trim();
                                  const mk = attMarkChoice[sess.id] || 'hadir';
                                  if (!em.includes('@')) return;
                                  const nextRecords = [
                                    ...sess.records.filter((r) => r.studentEmail.toLowerCase() !== em),
                                    { studentEmail: em, studentName: nm, mark: mk },
                                  ];
                                  await saveAttendanceSession(activeCourse.id, {
                                    id: sess.id,
                                    sessionTitle: sess.sessionTitle,
                                    sessionDate: sess.sessionDate,
                                    meetingNumber: sess.meetingNumber,
                                    records: nextRecords,
                                    recordedByEmail: user.email || '',
                                  });
                                  setAttStudentEmail((prev) => ({ ...prev, [sess.id]: '' }));
                                  setAttStudentName((prev) => ({ ...prev, [sess.id]: '' }));
                                  notifyOk(t(`Presensi ${nm}: ${mk.toUpperCase()} disimpan.`, 'Attendance updated.'));
                                }}
                                className="px-3 py-1.5 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg cursor-pointer"
                              >
                                {t('Catat Kehadiran', 'Record')}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* TAB 5: FORUM DISKUSI Q&A */}
                {activeTab === 'forum' && (
                  <div className="space-y-6">
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await createDiscussionThread(activeCourse.id, {
                          title: newThreadTitle,
                          body: newThreadBody,
                          authorName: user.displayName || user.email || 'Siswa',
                          authorRole: userRole || 'student',
                          authorUid: user.uid,
                        });
                        setNewThreadTitle('');
                        setNewThreadBody('');
                        notifyOk(t('Topik diskusi Q&A diterbitkan.', 'Question posted.'));
                      }}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
                    >
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        {t('Ajukan Pertanyaan / Topik Diskusi Kelas', 'Ask a Class Q&A Question')}
                      </h3>
                      <input
                        type="text"
                        required
                        value={newThreadTitle}
                        onChange={(e) => setNewThreadTitle(e.target.value)}
                        placeholder={t('Judul pertanyaan...', 'Question title...')}
                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                      />
                      <textarea
                        rows={2}
                        required
                        value={newThreadBody}
                        onChange={(e) => setNewThreadBody(e.target.value)}
                        placeholder={t('Uraikan detail pertanyaan atau topik diskusi...', 'Describe your question...')}
                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg cursor-pointer"
                      >
                        {t('Terbitkan Topik Q&A', 'Post Question')}
                      </button>
                    </form>

                    {discussions.map((th) => (
                      <div
                        key={th.id}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs text-slate-500 font-mono">
                              {th.pinned ? '[PINNED] · ' : ''}
                              {th.authorName} ({th.authorRole})
                            </p>
                            <h4 className="font-display text-base font-bold text-slate-900 dark:text-white mt-0.5">
                              {th.title}
                            </h4>
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                              {th.body}
                            </p>
                          </div>
                          {isTeacherOrAdmin && (
                            <button
                              type="button"
                              onClick={() => void togglePinDiscussion(activeCourse.id, th.id, th.pinned)}
                              className="p-1.5 border border-slate-300 dark:border-slate-700 rounded-md text-xs cursor-pointer"
                              title="Pin/Unpin"
                            >
                              <Pin className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {th.replies.length > 0 && (
                          <div className="space-y-2 pl-4 border-l-2 border-slate-200 dark:border-slate-700">
                            {th.replies.map((rep) => (
                              <div key={rep.id} className="text-xs space-y-0.5">
                                <p className="font-semibold text-slate-900 dark:text-slate-100">
                                  {rep.authorName} ({rep.authorRole}){' '}
                                  {rep.isVerifiedAnswer && (
                                    <span className="text-emerald-600 dark:text-emerald-400">
                                      · Jawaban Terverifikasi Pengajar
                                    </span>
                                  )}
                                </p>
                                <p className="text-slate-600 dark:text-slate-300">{rep.body}</p>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={replyDrafts[th.id] || ''}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({ ...prev, [th.id]: e.target.value }))
                            }
                            placeholder={t('Tulis balasan...', 'Write a reply...')}
                            className="flex-1 px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const txt = (replyDrafts[th.id] || '').trim();
                              if (!txt) return;
                              await addDiscussionReply({
                                courseId: activeCourse.id,
                                thread: th,
                                authorUid: user.uid,
                                authorName: user.displayName || user.email || 'Anggota',
                                authorRole: userRole || 'student',
                                body: txt,
                                isVerifiedAnswer: isTeacherOrAdmin,
                              });
                              setReplyDrafts((prev) => ({ ...prev, [th.id]: '' }));
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                            {t('Balas', 'Reply')}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* TAB 6: NILAI, CSV & E-SERTIFIKAT */}
                {activeTab === 'nilai' && (
                  <div className="space-y-6">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                            {t('Rekap Capaian, Ekspor CSV & E-Sertifikat Kelulusan', 'Gradebook, CSV Export & E-Certificate')}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {t(
                              'Rekapitulasi nilai tugas, kuis CBT otomatis, kehadiran sesi, serta sertifikat kelulusan (minimal nilai akhir 70).',
                              'Combined grade summary across assignments, CBT quizzes, attendance, and completion E-Certificate.'
                            )}
                          </p>
                        </div>
                        {isTeacherOrAdmin && (
                          <button
                            type="button"
                            onClick={handleExportCsv}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-600 text-white rounded-lg cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            {t('Ekspor Rekap Nilai CSV', 'Export CSV Gradebook')}
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
                        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                          <p className="text-xs text-slate-500">{t('Rata-rata Tugas', 'Assignment Avg')}</p>
                          <p className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                            {myMetrics.assignAvg}
                          </p>
                        </div>
                        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                          <p className="text-xs text-slate-500">{t('Rata-rata Kuis', 'Quiz Avg')}</p>
                          <p className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                            {myMetrics.quizAvg}%
                          </p>
                        </div>
                        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                          <p className="text-xs text-slate-500">{t('Kehadiran Sesi', 'Attendance')}</p>
                          <p className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                            {myMetrics.hadirCount}
                          </p>
                        </div>
                        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                          <p className="text-xs text-slate-500">{t('Nilai Akhir', 'Final Score')}</p>
                          <p className="font-display text-2xl font-bold tabular-nums text-[var(--school-primary,#4F46E5)]">
                            {myMetrics.finalScore}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Printable E-Certificate Card */}
                    <div className="bg-white dark:bg-slate-900 border-2 border-[var(--school-primary,#4F46E5)] rounded-xl p-8 text-center space-y-4">
                      <Award className="w-10 h-10 mx-auto text-[var(--school-primary,#4F46E5)]" />
                      <p className="text-xs uppercase tracking-[0.2em] font-semibold text-[var(--school-accent,#0284C7)]">
                        {settings.schoolName} · E-Certificate
                      </p>
                      <h4 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
                        {user.displayName || user.email}
                      </h4>
                      <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xl mx-auto">
                        {t(
                          `Sertifikat capaian pembelajaran untuk kelas "${activeCourse.title}" (${activeCourse.code}) di bawah bimbingan ${activeCourse.instructorName}.`,
                          `Certificate of academic progress for "${activeCourse.title}" (${activeCourse.code}) led by ${activeCourse.instructorName}.`
                        )}
                      </p>
                      <div className="pt-2 flex flex-wrap items-center justify-center gap-4 text-xs font-mono text-slate-500">
                        <span>
                          Status:{' '}
                          <strong className={myMetrics.eligible ? 'text-emerald-600' : 'text-amber-600'}>
                            {myMetrics.eligible
                              ? t('LULUS & TERVERIFIKASI', 'VERIFIED COMPLETION')
                              : t('PRA-SERTIFIKAT (SKOR < 70)', 'IN PROGRESS')}
                          </strong>
                        </span>
                        <span>·</span>
                        <span className="tabular-nums">
                          {new Date().toLocaleDateString(lang === 'en' ? 'en-US' : 'id-ID')}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="no-print inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-900 dark:bg-indigo-600 text-white rounded-lg cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {t('Cetak / Simpan PDF E-Sertifikat', 'Print / Save PDF Certificate')}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500">
              {t('Pilih kelas di sebelah kiri untuk membuka ruang belajar.', 'Select a course on the left.')}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
