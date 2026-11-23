import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import type {
  SchoolEvent,
  SchoolEventAudience,
  SchoolEventCategory,
  StudentReport,
  SupportTicket,
  TicketStatus,
} from '../../types.ts';
import {
  deleteSchoolEvent,
  deleteStudentReport,
  replySupportTicket,
  saveSchoolEvent,
  saveStudentReport,
  writeAuditLog,
} from '../../services/ecosystemService.ts';
import { useDemo } from '../../contexts/DemoContext.tsx';

interface ReportsEventsTicketsPanelProps {
  userRole: 'admin' | 'teacher' | 'staff';
  actorEmail: string;
  reports: StudentReport[];
  events: SchoolEvent[];
  tickets: SupportTicket[];
  onToast: (type: 'ok' | 'err', text: string) => void;
}

type SubTab = 'reports' | 'events' | 'tickets';

function generateRandomPortalCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = (len: number) =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `WX-${part(4)}-${part(4)}`;
}

export function ReportsEventsTicketsPanel({
  userRole,
  actorEmail,
  reports,
  events,
  tickets,
  onToast,
}: ReportsEventsTicketsPanelProps) {
  const { t, tenant } = useDemo();
  const canManageReports = userRole === 'admin' || userRole === 'teacher';
  const [subTab, setSubTab] = useState<SubTab>(canManageReports ? 'reports' : 'events');
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const trackALabel = t(tenant.cohortALabelId, tenant.cohortALabelEn);
  const trackBLabel = t(tenant.cohortBLabelId, tenant.cohortBLabelEn);

  const statusLabels: Record<TicketStatus, string> = {
    open: t('Menunggu Balasan', 'Open'),
    in_progress: t('Sedang Ditangani', 'In Progress'),
    resolved: t('Selesai', 'Resolved'),
  };

  // --- Student Reports State ---
  const [editingReportId, setEditingReportId] = useState<string | undefined>(undefined);
  const [studentName, setStudentName] = useState('');
  const [classGroup, setClassGroup] = useState<'Kelompok A' | 'Kelompok B'>('Kelompok A');
  const [semester, setSemester] = useState('Semester 1 (Ganjil)');
  const [academicYear, setAcademicYear] = useState('2026/2027');
  const [parentEmailsText, setParentEmailsText] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [hadir, setHadir] = useState(45);
  const [izin, setIzin] = useState(1);
  const [sakit, setSakit] = useState(0);
  const [alpha, setAlpha] = useState(0);
  const [nilaiAgama, setNilaiAgama] = useState('');
  const [jatiDiri, setJatiDiri] = useState('');
  const [literasiSteam, setLiterasiSteam] = useState('');
  const [teacherNotes, setTeacherNotes] = useState('');
  const [savingReport, setSavingReport] = useState(false);

  // --- School Events State ---
  const [editingEventId, setEditingEventId] = useState<string | undefined>(undefined);
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState('2026-11-25');
  const [endDate, setEndDate] = useState('');
  const [eventCategory, setEventCategory] = useState<SchoolEventCategory>('Kegiatan Anak');
  const [eventLocation, setEventLocation] = useState(
    `${tenant.settings.schoolName} Main Campus`
  );
  const [eventAudience, setEventAudience] = useState<SchoolEventAudience>('Semua');
  const [eventDesc, setEventDesc] = useState('');
  const [eventPublished, setEventPublished] = useState(true);
  const [savingEvent, setSavingEvent] = useState(false);

  // --- Support Tickets State ---
  const [ticketFilter, setTicketFilter] = useState<'all' | TicketStatus>('all');
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyStatus, setReplyStatus] = useState<TicketStatus>('in_progress');
  const [sendingReply, setSendingReply] = useState(false);

  const resetReportForm = () => {
    setEditingReportId(undefined);
    setStudentName('');
    setClassGroup('Kelompok A');
    setSemester('Semester 1 (Ganjil)');
    setAcademicYear('2026/2027');
    setParentEmailsText('');
    setStudentEmail('');
    setAccessCode('');
    setHadir(45);
    setIzin(1);
    setSakit(0);
    setAlpha(0);
    setNilaiAgama('');
    setJatiDiri('');
    setLiterasiSteam('');
    setTeacherNotes('');
  };

  const handleSaveReport = async (e: FormEvent) => {
    e.preventDefault();
    if (studentName.trim().length < 2) {
      onToast('err', t('Nama peserta didik wajib diisi.', 'Student name is required.'));
      return;
    }
    const cleanSemester = semester.trim() || 'Semester 1 (Ganjil)';
    const cleanAcademicYear = academicYear.trim() || '2026/2027';
    const cleanTeacherNotes = teacherNotes.trim();
    if (cleanSemester.length < 3 || cleanAcademicYear.length < 4) {
      onToast('err', t('Semester min 3 karakter & tahun ajaran min 4 karakter.', 'Invalid term or academic year.'));
      return;
    }
    if (cleanTeacherNotes.length > 0 && cleanTeacherNotes.length < 5) {
      onToast('err', t('Catatan pengajar minimal 5 karakter jika diisi.', 'Advisor notes must be at least 5 characters.'));
      return;
    }
    setSavingReport(true);
    try {
      const parentEmails = parentEmailsText
        .split(/[,;\n]/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      const docId = await saveStudentReport({
        id: editingReportId,
        studentName,
        classGroup,
        semester: cleanSemester,
        academicYear: cleanAcademicYear,
        parentEmails,
        studentEmail: studentEmail.trim() || undefined,
        accessCode: accessCode.trim() || undefined,
        attendance: { hadir, izin, sakit, alpha },
        assessments: {
          nilaiAgamaBudiPekerti:
            nilaiAgama.trim() ||
            'Consistently demonstrates ethical conduct, teamwork, and academic discipline.',
          jatiDiri:
            jatiDiri.trim() ||
            'Exhibits strong autonomy, leadership, and active engagement across sessions.',
          dasarLiterasiSteam:
            literasiSteam.trim() ||
            'Strong mastery in literacy, quantitative reasoning, and applied STEM projects.',
        },
        teacherNotes:
          cleanTeacherNotes || 'Maintain consistent project review and independent reading habits.',
        updatedBy: actorEmail,
      });
      await writeAuditLog({
        actorEmail,
        actorRole: userRole,
        action: editingReportId ? 'update_student_report' : 'create_student_report',
        targetCollection: 'student_reports',
        targetId: docId,
        summary: `Saved report for ${studentName} (${classGroup})`,
      });
      onToast(
        'ok',
        accessCode.trim().length >= 8
          ? t(
              `Rapor ${studentName} disimpan & disinkronkan dengan kode ${accessCode.trim().toUpperCase()}.`,
              `Report for ${studentName} saved & synced with code ${accessCode.trim().toUpperCase()}.`
            )
          : t(`Rapor ${studentName} berhasil disimpan.`, `Report for ${studentName} saved.`)
      );
      resetReportForm();
    } catch {
      onToast('err', t('Gagal menyimpan rapor siswa.', 'Failed to save student report.'));
    } finally {
      setSavingReport(false);
    }
  };

  const resetEventForm = () => {
    setEditingEventId(undefined);
    setEventTitle('');
    setEventDate('2026-11-25');
    setEndDate('');
    setEventCategory('Kegiatan Anak');
    setEventLocation(`${tenant.settings.schoolName} Main Campus`);
    setEventAudience('Semua');
    setEventDesc('');
    setEventPublished(true);
  };

  const handleSaveEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (eventTitle.trim().length < 3 || !eventDate) {
      onToast('err', t('Judul agenda dan tanggal wajib diisi.', 'Event title and date are required.'));
      return;
    }
    setSavingEvent(true);
    try {
      const docId = await saveSchoolEvent({
        id: editingEventId,
        title: eventTitle,
        eventDate,
        endDate: endDate || undefined,
        category: eventCategory,
        location: eventLocation,
        description: eventDesc || `Official academic event at ${tenant.settings.schoolName}.`,
        audience: eventAudience,
        published: eventPublished,
      });
      await writeAuditLog({
        actorEmail,
        actorRole: userRole,
        action: editingEventId ? 'update_school_event' : 'create_school_event',
        targetCollection: 'school_events',
        targetId: docId,
        summary: `Saved calendar event "${eventTitle}" (${eventDate})`,
      });
      onToast('ok', t('Agenda kalender berhasil disimpan.', 'Calendar event saved.'));
      resetEventForm();
    } catch {
      onToast('err', t('Gagal menyimpan agenda kalender.', 'Failed to save event.'));
    } finally {
      setSavingEvent(false);
    }
  };

  const handleSendTicketReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;
    setSendingReply(true);
    try {
      await replySupportTicket({
        ticketId: selectedTicket.id,
        existingMessages: selectedTicket.messages,
        senderName: actorEmail.split('@')[0] || 'Staff',
        senderRole: userRole,
        replyText,
        newStatus: replyStatus,
      });
      await writeAuditLog({
        actorEmail,
        actorRole: userRole,
        action: 'reply_support_ticket',
        targetCollection: 'support_tickets',
        targetId: selectedTicket.ticketCode,
        summary: `Replied to ticket ${selectedTicket.ticketCode} (${replyStatus})`,
      });
      onToast('ok', t(`Balasan tiket ${selectedTicket.ticketCode} terkirim.`, `Reply sent to ${selectedTicket.ticketCode}.`));
      setReplyText('');
      setSelectedTicket(null);
    } catch {
      onToast('err', t('Gagal mengirim balasan tiket.', 'Failed to send reply.'));
    } finally {
      setSendingReply(false);
    }
  };

  const filteredTickets =
    ticketFilter === 'all' ? tickets : tickets.filter((tk) => tk.status === ticketFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 p-1 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg w-fit">
        {canManageReports && (
          <button
            type="button"
            onClick={() => setSubTab('reports')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md cursor-pointer ${
              subTab === 'reports'
                ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] font-semibold shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            {t('Rapor & Absensi', 'Reports & Attendance')} ({reports.length})
          </button>
        )}
        <button
          type="button"
          onClick={() => setSubTab('events')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md cursor-pointer ${
            subTab === 'events'
              ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] font-semibold shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          {t('Kalender Kegiatan', 'Calendar Events')} ({events.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('tickets')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md cursor-pointer ${
            subTab === 'tickets'
              ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] font-semibold shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          {t('Tiket Dukungan', 'Support Tickets')} ({tickets.length})
        </button>
      </div>

      {/* SUBTAB 1: PROGRESS REPORTS & ATTENDANCE */}
      {subTab === 'reports' && canManageReports && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSaveReport}
            className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
                  {t('Evaluasi & Capaian Belajar', 'Formative Evaluation Module')}
                </p>
                <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100">
                  {editingReportId
                    ? t('Sunting Rapor Siswa', 'Edit Progress Report')
                    : t('Input Rapor & Kehadiran', 'New Progress Report')}
                </h2>
              </div>
              {editingReportId && (
                <button
                  type="button"
                  onClick={resetReportForm}
                  className="text-xs text-[var(--school-primary,#4F46E5)] hover:underline cursor-pointer"
                >
                  {t('Batal Edit', 'Cancel')}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Nama Lengkap Siswa', 'Student Full Name')}
                </label>
                <input
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="e.g., Aria Wijaya"
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Kelompok / Jalur', 'Track / Cohort')}
                </label>
                <select
                  value={classGroup}
                  onChange={(e) =>
                    setClassGroup(e.target.value === 'Kelompok B' ? 'Kelompok B' : 'Kelompok A')
                  }
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                >
                  <option value="Kelompok A">{trackALabel}</option>
                  <option value="Kelompok B">{trackBLabel}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Semester
                </label>
                <input
                  type="text"
                  required
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Tahun Akademik', 'Academic Year')}
                </label>
                <input
                  type="text"
                  required
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Email Google Wali (pisahkan koma)', 'Guardian Emails (comma-separated)')}
                </label>
                <input
                  type="text"
                  value={parentEmailsText}
                  onChange={(e) => setParentEmailsText(e.target.value)}
                  placeholder="guardian@gmail.com"
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Kode Akses Cepat (8+ karakter)', 'Quick Access Code (8+ chars)')}
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={accessCode}
                    onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                    placeholder="WX-XXXX-YYYY"
                    className="flex-1 px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg uppercase text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setAccessCode(generateRandomPortalCode())}
                    title={t('Buat kode akses acak', 'Generate code')}
                    className="px-2.5 py-2 border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 rounded-lg hover:border-[var(--school-primary,#4F46E5)] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[var(--school-primary,#4F46E5)]" />
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Email Google Akun Siswa (Opsional)', 'Student Google Email (Optional)')}
              </label>
              <input
                type="email"
                value={studentEmail}
                onChange={(e) => setStudentEmail(e.target.value)}
                placeholder="student@gmail.com"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-4 gap-2.5">
              {[
                { label: t('Hadir', 'Present'), val: hadir, set: setHadir },
                { label: t('Izin', 'Excused'), val: izin, set: setIzin },
                { label: t('Sakit', 'Medical'), val: sakit, set: setSakit },
                { label: 'Alpha', val: alpha, set: setAlpha },
              ].map((att) => (
                <div key={att.label}>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                    {att.label}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={att.val}
                    onChange={(e) => att.set(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('1. Etika, Sikap & Karakter', '1. Ethics, Conduct & Character')}
              </label>
              <textarea
                rows={2}
                value={nilaiAgama}
                onChange={(e) => setNilaiAgama(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('2. Kemandirian & Kepemimpinan', '2. Autonomy & Collaboration')}
              </label>
              <textarea
                rows={2}
                value={jatiDiri}
                onChange={(e) => setJatiDiri(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('3. Kompetensi Inti, Literasi & STEM', '3. Core Mastery, Literacy & STEM')}
              </label>
              <textarea
                rows={2}
                value={literasiSteam}
                onChange={(e) => setLiterasiSteam(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Catatan Pembimbing / Wali Kelas', 'Advisor / Instructor Notes')}
              </label>
              <textarea
                rows={2}
                value={teacherNotes}
                onChange={(e) => setTeacherNotes(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={savingReport}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg hover:opacity-95 cursor-pointer disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              {savingReport
                ? t('Menyimpan Rapor...', 'Saving Report...')
                : editingReportId
                ? t('Perbarui Rapor', 'Update Report')
                : t('Simpan & Sinkronkan Rapor', 'Save & Sync Report')}
            </button>
          </form>

          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
            <div className="p-5">
              <h3 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100">
                {t('Daftar Rapor Peserta Didik', 'Saved Student Reports')} ({reports.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {t(
                  'Wali/siswa dapat mengakses rapor di Portal via Google Sign-In atau Kode Akses.',
                  'Students and guardians access reports via Portal SSO or unique Access Codes.'
                )}
              </p>
            </div>
            {reports.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                {t('Belum ada rapor tersimpan di Firestore.', 'No progress reports stored yet.')}
              </div>
            ) : (
              reports.map((rep) => (
                <div key={rep.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-[var(--school-accent,#0284C7)]">
                        {rep.classGroup === 'Kelompok B' ? trackBLabel : trackALabel}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        · {rep.semester} · {rep.academicYear}
                      </span>
                      {rep.accessCode && (
                        <span className="font-mono font-semibold text-[var(--school-primary,#4F46E5)]">
                          Code: {rep.accessCode}
                        </span>
                      )}
                    </div>
                    <h4 className="font-serif text-base font-semibold text-slate-900 dark:text-slate-100">
                      {rep.studentName}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      Present {rep.attendance.hadir} · Excused {rep.attendance.izin} · Medical{' '}
                      {rep.attendance.sakit} · Absent {rep.attendance.alpha}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingReportId(rep.id);
                        setStudentName(rep.studentName);
                        setClassGroup(rep.classGroup);
                        setSemester(rep.semester);
                        setAcademicYear(rep.academicYear);
                        setParentEmailsText(rep.parentEmails.join(', '));
                        setStudentEmail(rep.studentEmail || '');
                        setAccessCode(rep.accessCode || '');
                        setHadir(rep.attendance.hadir);
                        setIzin(rep.attendance.izin);
                        setSakit(rep.attendance.sakit);
                        setAlpha(rep.attendance.alpha);
                        setNilaiAgama(rep.assessments.nilaiAgamaBudiPekerti);
                        setJatiDiri(rep.assessments.jatiDiri);
                        setLiterasiSteam(rep.assessments.dasarLiterasiSteam);
                        setTeacherNotes(rep.teacherNotes);
                      }}
                      className="p-2 border border-slate-300 dark:border-slate-700 rounded-lg hover:border-[var(--school-primary,#4F46E5)] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmAction({
                          title: t('Hapus Rapor Siswa?', 'Delete Progress Report?'),
                          message: t(
                            `Yakin menghapus rapor "${rep.studentName}"?`,
                            `Delete report for "${rep.studentName}"?`
                          ),
                          onConfirm: async () => {
                            await deleteStudentReport(rep.id);
                            onToast('ok', t('Rapor dihapus.', 'Report deleted.'));
                          },
                        })
                      }
                      className="p-2 border border-slate-300 dark:border-slate-700 rounded-lg hover:border-red-500 text-red-600 dark:text-red-400 cursor-pointer"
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

      {/* SUBTAB 2: ACADEMIC EVENTS */}
      {subTab === 'events' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSaveEvent}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100">
                {editingEventId ? t('Sunting Agenda Kalender', 'Edit Event') : t('Tambah Agenda Kampus', 'Add Calendar Event')}
              </h2>
              {editingEventId && (
                <button
                  type="button"
                  onClick={resetEventForm}
                  className="text-xs text-[var(--school-primary,#4F46E5)] hover:underline cursor-pointer"
                >
                  {t('Batal Edit', 'Cancel')}
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Nama Kegiatan / Agenda', 'Event Title')}
              </label>
              <input
                type="text"
                required
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                placeholder="e.g., STEM Showcase & Project Expo"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Tanggal Mulai', 'Start Date')}
                </label>
                <input
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Tanggal Selesai', 'End Date')}
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Kategori', 'Category')}
                </label>
                <select
                  value={eventCategory}
                  onChange={(e) => setEventCategory(e.target.value as SchoolEventCategory)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                >
                  <option value="Kegiatan Anak">{t('Kegiatan Siswa', 'Student Activity')}</option>
                  <option value="Akademik">{t('Akademik', 'Academic')}</option>
                  <option value="Parenting">{t('Komunitas / Wali', 'Families & Community')}</option>
                  <option value="Libur Sekolah">{t('Libur Akademik', 'Academic Break')}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('Sasaran', 'Audience')}
                </label>
                <select
                  value={eventAudience}
                  onChange={(e) => setEventAudience(e.target.value as SchoolEventAudience)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                >
                  <option value="Semua">{t('Semua', 'All')}</option>
                  <option value="Kelompok A">{trackALabel}</option>
                  <option value="Kelompok B">{trackBLabel}</option>
                  <option value="Wali Murid">{t('Wali / Komunitas', 'Guardians / Community')}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Lokasi', 'Location')}
              </label>
              <input
                type="text"
                required
                value={eventLocation}
                onChange={(e) => setEventLocation(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('Keterangan Kegiatan', 'Event Details')}
              </label>
              <textarea
                rows={3}
                value={eventDesc}
                onChange={(e) => setEventDesc(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={eventPublished}
                onChange={(e) => setEventPublished(e.target.checked)}
              />
              {t('Tampilkan di Kalender Publik', 'Publish to Public Calendar')}
            </label>

            <button
              type="submit"
              disabled={savingEvent}
              className="w-full py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg hover:opacity-95 cursor-pointer disabled:opacity-60"
            >
              {savingEvent ? t('Menyimpan...', 'Saving...') : editingEventId ? t('Perbarui Agenda', 'Update Event') : t('Simpan Agenda', 'Save Event')}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
            <div className="p-5">
              <h3 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100">
                {t('Daftar Agenda Kalender', 'Scheduled Events')} ({events.length})
              </h3>
            </div>
            {events.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                {t('Belum ada agenda kalender tersimpan.', 'No events scheduled yet.')}
              </div>
            ) : (
              events.map((ev) => (
                <div key={ev.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-[var(--school-accent,#0284C7)] font-medium tabular-nums">
                      {ev.eventDate} {ev.endDate ? `— ${ev.endDate}` : ''} · {ev.category} ·{' '}
                      {ev.audience}
                    </p>
                    <h4 className="font-serif text-base font-semibold text-slate-900 dark:text-slate-100">
                      {ev.title}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{ev.location}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEventId(ev.id);
                        setEventTitle(ev.title);
                        setEventDate(ev.eventDate);
                        setEndDate(ev.endDate || '');
                        setEventCategory(ev.category);
                        setEventLocation(ev.location);
                        setEventAudience(ev.audience);
                        setEventDesc(ev.description);
                        setEventPublished(ev.published);
                      }}
                      className="p-2 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmAction({
                          title: t('Hapus Agenda?', 'Delete Event?'),
                          message: t(`Yakin menghapus agenda "${ev.title}"?`, `Delete "${ev.title}"?`),
                          onConfirm: async () => {
                            await deleteSchoolEvent(ev.id);
                            onToast('ok', t('Agenda dihapus.', 'Event deleted.'));
                          },
                        })
                      }
                      className="p-2 border border-slate-300 dark:border-slate-700 rounded-lg text-red-600 dark:text-red-400 cursor-pointer"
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

      {/* SUBTAB 3: SUPPORT TICKETS */}
      {subTab === 'tickets' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-serif text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {t('Kotak Masuk Tiket Dukungan', 'Support Ticket Inbox')}
            </h2>
            <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
              {(['all', 'open', 'in_progress', 'resolved'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setTicketFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    ticketFilter === st
                      ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] font-semibold shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st === 'all' ? t('Semua', 'All') : statusLabels[st]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
              {filteredTickets.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  {t('Belum ada tiket dukungan pada status ini.', 'No tickets in this status.')}
                </div>
              ) : (
                filteredTickets.map((ticket) => (
                  <div
                    key={ticket.id}
                    className={`p-5 flex items-start justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                      selectedTicket?.id === ticket.id ? 'bg-slate-50 dark:bg-slate-800/50' : ''
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="font-mono text-xs text-[var(--school-primary,#4F46E5)] font-semibold">
                        {ticket.ticketCode} ·{' '}
                        <span className="text-[var(--school-accent,#0284C7)] font-sans">
                          {statusLabels[ticket.status]}
                        </span>
                      </p>
                      <h3 className="font-serif text-base font-semibold text-slate-900 dark:text-slate-100">
                        {ticket.subject}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {ticket.requesterName} ({ticket.requesterContact}) · {ticket.category}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTicket(ticket);
                        setReplyStatus(ticket.status === 'resolved' ? 'resolved' : 'in_progress');
                      }}
                      className="px-3 py-1.5 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg shrink-0 cursor-pointer"
                    >
                      {t('Buka & Balas', 'Open & Reply')}
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              {selectedTicket ? (
                <form onSubmit={handleSendTicketReply} className="space-y-4">
                  <div className="border-b border-slate-200 dark:border-slate-800 pb-3 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs font-semibold text-[var(--school-primary,#4F46E5)]">
                        {selectedTicket.ticketCode}
                      </p>
                      <h3 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                        {selectedTicket.subject}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {selectedTicket.requesterName} ({selectedTicket.requesterContact})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedTicket(null)}
                      className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      {t('Tutup', 'Close')}
                    </button>
                  </div>

                  <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                    {selectedTicket.messages.map((m, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-lg border text-xs ${
                          m.role === 'visitor' || m.role === 'parent' || m.role === 'student'
                            ? 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                            : 'bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-800'
                        }`}
                      >
                        <p className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                          {m.sender} ({m.role})
                        </p>
                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{m.text}</p>
                      </div>
                    ))}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Ubah Status Tiket', 'Update Status')}
                    </label>
                    <select
                      value={replyStatus}
                      onChange={(e) => setReplyStatus(e.target.value as TicketStatus)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    >
                      <option value="open">{statusLabels.open}</option>
                      <option value="in_progress">{statusLabels.in_progress}</option>
                      <option value="resolved">{statusLabels.resolved}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {t('Balasan Petugas', 'Official Reply')}
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={sendingReply}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg hover:opacity-95 cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {sendingReply ? t('Mengirim...', 'Sending...') : t('Kirim Balasan', 'Send Reply')}
                  </button>
                </form>
              ) : (
                <div className="text-center py-10 space-y-2 text-xs text-slate-500 dark:text-slate-400">
                  <CheckCircle2 className="w-6 h-6 text-[var(--school-primary,#4F46E5)] mx-auto" />
                  <p>
                    {t(
                      'Pilih salah satu tiket di sebelah kiri untuk membaca riwayat pesan dan membalas.',
                      'Select a ticket on the left to inspect thread history and reply.'
                    )}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {confirmAction && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {confirmAction.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {confirmAction.message}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
              >
                {t('Batal', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = confirmAction.onConfirm;
                  setConfirmAction(null);
                  await fn();
                }}
                className="px-4 py-2 text-xs font-semibold bg-red-600 text-white rounded-lg cursor-pointer"
              >
                {t('Ya, Hapus', 'Yes, Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
