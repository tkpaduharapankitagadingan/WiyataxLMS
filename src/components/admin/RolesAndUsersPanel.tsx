import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Copy, KeyRound, Shield, Trash2, UserPlus } from 'lucide-react';
import type { AccessCode, UserRole, UserRoleAssignment } from '../../types.ts';
import {
  createAccessCodeRecord,
  deleteAccessCodeRecord,
  deleteUserRoleAssignment,
  saveUserRoleAssignment,
  writeAuditLog,
} from '../../services/ecosystemService.ts';
import { useDemo } from '../../contexts/DemoContext.tsx';

interface RolesAndUsersPanelProps {
  actorEmail: string;
  userRoles: UserRoleAssignment[];
  accessCodes: AccessCode[];
  onToast: (type: 'ok' | 'err', text: string) => void;
}

const ROLE_ORDER: UserRole[] = ['public', 'student', 'parent', 'staff', 'teacher', 'admin'];

export function RolesAndUsersPanel({
  actorEmail,
  userRoles,
  accessCodes,
  onToast,
}: RolesAndUsersPanelProps) {
  const { t, tenant } = useDemo();
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<UserRole>('teacher');
  const [classGroup, setClassGroup] = useState('Kelompok A');
  const [linkedStudentName, setLinkedStudentName] = useState('');
  const [savingUser, setSavingUser] = useState(false);

  const [codeRole, setCodeRole] = useState<'parent' | 'student'>('parent');
  const [codeStudentName, setCodeStudentName] = useState('');
  const [codeClassGroup, setCodeClassGroup] = useState<'Kelompok A' | 'Kelompok B'>('Kelompok A');
  const [creatingCode, setCreatingCode] = useState(false);

  const trackALabel = t(tenant.cohortALabelId, tenant.cohortALabelEn);
  const trackBLabel = t(tenant.cohortBLabelId, tenant.cohortBLabelEn);

  const roleLabels: Record<UserRole, string> = {
    admin: t('Admin / Pimpinan', 'Admin / Director'),
    teacher: t('Pendidik / Dosen / Guru', 'Instructor / Faculty'),
    staff: t('Staf Administrasi (TU)', 'Administration Staff'),
    parent: t('Orang Tua / Wali', 'Guardian / Parent'),
    student: t('Siswa / Mahasiswa', 'Student / Learner'),
    public: t('Publik / Pendaftar', 'Public / Visitor'),
  };

  const handleSaveUser = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.includes('@') || displayName.trim().length < 2) {
      onToast(
        'err',
        t(
          'Masukkan alamat email Google yang valid dan nama lengkap.',
          'Enter a valid email and full name.'
        )
      );
      return;
    }
    setSavingUser(true);
    try {
      await saveUserRoleAssignment({
        email,
        displayName,
        role,
        status: 'active',
        classGroup,
        linkedStudentName,
        updatedBy: actorEmail,
      });
      await writeAuditLog({
        actorEmail,
        actorRole: 'admin',
        action: 'assign_user_role',
        targetCollection: 'user_roles',
        targetId: email.trim().toLowerCase(),
        summary: `Assigned role ${role} to ${email.trim().toLowerCase()}`,
      });
      setEmail('');
      setDisplayName('');
      setLinkedStudentName('');
      onToast('ok', t(`Akun ditambahkan sebagai ${roleLabels[role]}.`, `Account added as ${roleLabels[role]}.`));
    } catch (err) {
      onToast(
        'err',
        err instanceof Error ? err.message : t('Gagal menyimpan peran pengguna.', 'Failed to assign role.')
      );
    } finally {
      setSavingUser(false);
    }
  };

  const handlePromoteDemote = async (row: UserRoleAssignment, delta: 1 | -1) => {
    const idx = ROLE_ORDER.indexOf(row.role);
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= ROLE_ORDER.length) return;
    const nextRole = ROLE_ORDER[nextIdx];
    try {
      await saveUserRoleAssignment({
        email: row.email,
        displayName: row.displayName,
        role: nextRole,
        status: row.status,
        classGroup: row.classGroup,
        linkedStudentName: row.linkedStudentName,
        updatedBy: actorEmail,
      });
      await writeAuditLog({
        actorEmail,
        actorRole: 'admin',
        action: delta > 0 ? 'promote_user' : 'demote_user',
        targetCollection: 'user_roles',
        targetId: row.email,
        summary: `${delta > 0 ? 'Promoted' : 'Demoted'} ${row.email}: ${row.role} -> ${nextRole}`,
      });
      onToast('ok', `${row.displayName} → ${roleLabels[nextRole]}`);
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : t('Gagal mengubah peran.', 'Role update failed.'));
    }
  };

  const handleToggleSuspend = async (row: UserRoleAssignment) => {
    const nextStatus = row.status === 'active' ? 'suspended' : 'active';
    await saveUserRoleAssignment({
      email: row.email,
      displayName: row.displayName,
      role: row.role,
      status: nextStatus,
      classGroup: row.classGroup,
      linkedStudentName: row.linkedStudentName,
      updatedBy: actorEmail,
    });
    onToast('ok', `${row.email} → ${nextStatus}`);
  };

  const handleGenerateAccessCode = async (e: FormEvent) => {
    e.preventDefault();
    if (codeStudentName.trim().length < 2) {
      onToast('err', t('Masukkan nama siswa untuk kode akses.', 'Enter a student name first.'));
      return;
    }
    setCreatingCode(true);
    try {
      const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
      const rand2 = Math.random().toString(36).slice(2, 6).toUpperCase();
      const code = `WX-${rand}-${rand2}`;
      await createAccessCodeRecord({
        code,
        role: codeRole,
        studentName: codeStudentName,
        classGroup: codeClassGroup,
        createdBy: actorEmail,
      });
      setCodeStudentName('');
      onToast('ok', t(`Kode akses ${code} berhasil diterbitkan.`, `Access code ${code} issued.`));
    } catch (err) {
      onToast(
        'err',
        err instanceof Error ? err.message : t('Gagal menerbitkan kode akses.', 'Failed to create access code.')
      );
    } finally {
      setCreatingCode(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* 5-Role Dynamic RBAC Directory */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSaveUser}
          className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3.5"
        >
          <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
            <UserPlus className="w-4 h-4 text-[var(--school-primary,#4F46E5)]" />
            <h2 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
              {t('Tambah Akun 5 Peran (RBAC)', 'Assign 5-Tier RBAC Account')}
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t(
              'Tetapkan email Gmail atau Google Workspace untuk Admin, Pengajar, Staf, Wali, atau Siswa secara dinamis.',
              'Assign Gmail or Google Workspace accounts to Admin, Faculty, Staff, Guardian, or Student roles dynamically.'
            )}
          </p>

          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Email Google / Workspace
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@wiyataxlms.dev"
              className="mt-1 w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {t('Nama Lengkap', 'Full Name')}
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Dr. Elena Vance / Maya Kartika"
              className="mt-1 w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {t('Peran Pengguna', 'User Role')}
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="mt-1 w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg font-medium text-slate-900 dark:text-slate-100"
            >
              <option value="admin">1. {roleLabels.admin}</option>
              <option value="teacher">2. {roleLabels.teacher}</option>
              <option value="staff">3. {roleLabels.staff}</option>
              <option value="parent">4. {roleLabels.parent}</option>
              <option value="student">5. {roleLabels.student}</option>
              <option value="public">6. {roleLabels.public}</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {t('Jalur / Divisi', 'Cohort / Unit')}
              </label>
              <select
                value={classGroup}
                onChange={(e) => setClassGroup(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="Kelompok A">{trackALabel}</option>
                <option value="Kelompok B">{trackBLabel}</option>
                <option value="Manajemen">{t('Manajemen', 'Administration')}</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {t('Siswa Tertaut (Opsional)', 'Linked Student (Opt.)')}
              </label>
              <input
                type="text"
                value={linkedStudentName}
                onChange={(e) => setLinkedStudentName(e.target.value)}
                placeholder={t('Untuk Wali/Siswa', 'Student full name')}
                className="mt-1 w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingUser}
            className="w-full py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg hover:opacity-95 cursor-pointer"
          >
            {savingUser ? t('Menyimpan...', 'Saving...') : t('Simpan & Aktifkan Akun', 'Assign & Activate')}
          </button>
        </form>

        {/* Users Table */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[var(--school-accent,#0284C7)]" />
              <h3 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                {t('Direktori Pengguna & Kontrol Promosi / Demosi', 'User Directory & Role Governance')} ({userRoles.length})
              </h3>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[11px]">
                  <th className="py-2 pr-3">{t('Nama & Email', 'Name & Email')}</th>
                  <th className="py-2 pr-3">{t('Peran', 'Role')}</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">{t('Promosi / Demosi / Aksi', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {userRoles.map((row) => {
                  const rank = ROLE_ORDER.indexOf(row.role);
                  return (
                    <tr key={row.id}>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {row.displayName}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {row.email}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-[var(--school-primary,#4F46E5)]">
                        {roleLabels[row.role]}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px]">
                        <span
                          className={
                            row.status === 'active'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-700 dark:text-red-400'
                          }
                        >
                          {row.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          disabled={rank >= ROLE_ORDER.length - 1}
                          onClick={() => void handlePromoteDemote(row, 1)}
                          className="inline-flex items-center gap-0.5 px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-[11px] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3 text-emerald-600" />
                          Promote
                        </button>
                        <button
                          type="button"
                          disabled={rank <= 0}
                          onClick={() => void handlePromoteDemote(row, -1)}
                          className="inline-flex items-center gap-0.5 px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-[11px] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3 text-amber-600" />
                          Demote
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleSuspend(row)}
                          className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-[11px] cursor-pointer"
                        >
                          {row.status === 'active'
                            ? t('Nonaktifkan', 'Suspend')
                            : t('Aktifkan', 'Activate')}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteUserRoleAssignment(row.email);
                            onToast('ok', t(`Akun ${row.email} dihapus.`, `Removed ${row.email}.`));
                          }}
                          className="p-1 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {userRoles.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-500 dark:text-slate-400">
                      {t('Belum ada akun tambahan yang didaftarkan.', 'No additional accounts assigned yet.')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Access Codes Generator */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
          <KeyRound className="w-4 h-4 text-[var(--school-accent,#0284C7)]" />
          <h3 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
            {t('Generator Kode Akses Unik Siswa & Wali', 'Student & Guardian Access Code Generator')}
          </h3>
        </div>

        <form onSubmit={handleGenerateAccessCode} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={codeStudentName}
            onChange={(e) => setCodeStudentName(e.target.value)}
            placeholder={t('Nama Lengkap Siswa', 'Student Full Name')}
            className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
          />
          <select
            value={codeClassGroup}
            onChange={(e) => setCodeClassGroup(e.target.value as 'Kelompok A' | 'Kelompok B')}
            className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
          >
            <option value="Kelompok A">{trackALabel}</option>
            <option value="Kelompok B">{trackBLabel}</option>
          </select>
          <select
            value={codeRole}
            onChange={(e) => setCodeRole(e.target.value as 'parent' | 'student')}
            className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
          >
            <option value="parent">{t('Kode Akses Wali', 'Guardian Code')}</option>
            <option value="student">{t('Kode Akses Siswa', 'Student Code')}</option>
          </select>
          <button
            type="submit"
            disabled={creatingCode}
            className="py-2 px-4 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            {creatingCode ? t('Menerbitkan...', 'Generating...') : t('Terbitkan Kode Unik', 'Issue Access Code')}
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {accessCodes.map((ac) => (
            <div
              key={ac.id}
              className="p-3.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg flex items-center justify-between gap-2 text-xs"
            >
              <div>
                <p className="font-mono font-bold text-[var(--school-primary,#4F46E5)]">
                  {ac.code}
                </p>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  {ac.studentName}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {ac.classGroup === 'Kelompok B' ? trackBLabel : trackALabel} ·{' '}
                  {ac.role === 'parent' ? t('Wali', 'Guardian') : t('Siswa', 'Student')}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(ac.code);
                    onToast('ok', t(`Kode ${ac.code} disalin.`, `Copied ${ac.code}.`));
                  }}
                  className="p-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void deleteAccessCodeRecord(ac.code)}
                  className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
