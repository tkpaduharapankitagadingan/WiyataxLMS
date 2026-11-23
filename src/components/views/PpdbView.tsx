import { useState, type FormEvent } from 'react';
import { CheckCircle2, MessageCircle, Printer } from 'lucide-react';
import { submitPpdbRegistration } from '../../services/firestoreService.ts';
import type { PpdbProgramGroup, SiteSettings } from '../../types.ts';
import { useDemo } from '../../contexts/DemoContext.tsx';

interface PpdbViewProps {
  settings: SiteSettings;
}

interface SubmittedReceipt {
  registrationCode: string;
  childName: string;
  programGroup: PpdbProgramGroup;
  parentName: string;
  phoneWhatsApp: string;
}

export function PpdbView({ settings }: PpdbViewProps) {
  const { t, tenant } = useDemo();
  const [childName, setChildName] = useState('');
  const [nickname, setNickname] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState<'Laki-laki' | 'Perempuan'>('Laki-laki');
  const [programGroup, setProgramGroup] = useState<PpdbProgramGroup>('Kelompok A (4-5 Tahun)');
  const [parentName, setParentName] = useState('');
  const [phoneWhatsApp, setPhoneWhatsApp] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [receipt, setReceipt] = useState<SubmittedReceipt | null>(null);

  const trackALabel = t(tenant.cohortALabelId, tenant.cohortALabelEn);
  const trackBLabel = t(tenant.cohortBLabelId, tenant.cohortBLabelEn);

  const translateProgramGroup = (val: PpdbProgramGroup): string =>
    val === 'Kelompok B (5-6 Tahun)' ? trackBLabel : trackALabel;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (childName.trim().length < 2 || parentName.trim().length < 2) {
      setErrorMsg(
        t(
          'Mohon lengkapi nama lengkap pendaftar dan nama penanggung jawab / wali.',
          'Please enter the applicant full name and guardian / contact name.'
        )
      );
      return;
    }
    if (nickname.trim().length < 1 || birthPlace.trim().length < 2) {
      setErrorMsg(
        t(
          'Mohon lengkapi nama panggilan (min. 1 huruf) dan tempat lahir (min. 2 huruf).',
          'Please fill in short/preferred name (min. 1 char) and place of birth (min. 2 chars).'
        )
      );
      return;
    }
    if (!birthDate || !/^[0-9-]+$/.test(birthDate)) {
      setErrorMsg(
        t(
          'Mohon pilih tanggal lahir calon peserta didik dengan benar.',
          'Please provide a valid date of birth.'
        )
      );
      return;
    }
    const cleanPhone = phoneWhatsApp.replace(/[^0-9+\-\s]/g, '').trim();
    if (cleanPhone.length < 8) {
      setErrorMsg(
        t('Nomor WhatsApp aktif minimal 8 digit angka.', 'Active phone / WhatsApp requires at least 8 digits.')
      );
      return;
    }
    if (address.trim().length < 5) {
      setErrorMsg(t('Mohon tuliskan alamat lengkap.', 'Please provide a complete residential address.'));
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitPpdbRegistration({
        childName,
        nickname,
        birthPlace,
        birthDate,
        gender,
        programGroup,
        parentName,
        phoneWhatsApp: cleanPhone,
        address,
        notes,
      });

      setReceipt({
        registrationCode: result.registrationCode,
        childName: childName.trim(),
        programGroup,
        parentName: parentName.trim(),
        phoneWhatsApp: cleanPhone,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? t(
              'Gagal mengirim formulir ke server. Pastikan seluruh kolom terisi benar dan coba lagi.',
              'Failed to submit registration. Please verify all required fields and try again.'
            )
          : t('Terjadi kesalahan saat menyimpan pendaftaran.', 'An error occurred while saving enrollment.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const cleanWa = settings.whatsappNumber.replace(/[^0-9]/g, '');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-14">
      {/* Header */}
      <header className="pb-8 border-b border-slate-200 dark:border-slate-800 space-y-3">
        <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
          {t('Penerimaan Peserta Didik Baru', 'Online Admissions & Enrollment')} ·{' '}
          {settings.academicYear}
        </p>
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-slate-900 dark:text-slate-50">
          {t('Informasi & Formulir Pendaftaran Online', 'Admissions Info & Online Form')}
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
          {t(
            `Calon peserta didik dan wali dapat mendaftar secara daring melalui formulir ${settings.schoolName} di bawah ini untuk memperoleh Kode Registrasi digital.`,
            `Applicants and guardians can submit digital applications to ${settings.schoolName} below and receive an instant registration tracking code.`
          )}
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Requirements & Steps */}
        <aside className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100">
              {t('Alur Pendaftaran Online', 'Admissions Workflow')}
            </h2>
            <ol className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-3">
                <span className="font-mono text-xs font-semibold text-[var(--school-primary,#4F46E5)] tabular-nums pt-0.5">
                  01.
                </span>
                <span>
                  {t(
                    'Isi formulir pendaftaran online pada halaman ini hingga memperoleh ',
                    'Complete the online application form on this page to generate a '
                  )}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {t('Kode Registrasi', 'Registration Code')}
                  </strong>
                  .
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-mono text-xs font-semibold text-[var(--school-primary,#4F46E5)] tabular-nums pt-0.5">
                  02.
                </span>
                <span>
                  {t(
                    'Siapkan dokumen identitas resmi calon peserta didik (Akta/KTP/Kartu Keluarga/Ijazah sesuai jenjang).',
                    'Prepare supporting identity and prior academic records according to your selected track.'
                  )}
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-mono text-xs font-semibold text-[var(--school-primary,#4F46E5)] tabular-nums pt-0.5">
                  03.
                </span>
                <span>
                  {t(
                    `Konfirmasi atau serahkan berkas ke sekretariat ${settings.schoolName} pada jam operasional (${settings.operatingHours}).`,
                    `Verify documents with ${settings.schoolName} admissions office during service hours (${settings.operatingHours}).`
                  )}
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-mono text-xs font-semibold text-[var(--school-primary,#4F46E5)] tabular-nums pt-0.5">
                  04.
                </span>
                <span>
                  {t(
                    'Tim admisi memverifikasi berkas dan menerbitkan akses Portal Siswa & Wali.',
                    'Admissions officers verify records and activate Student & Guardian Portal access.'
                  )}
                </span>
              </li>
            </ol>
          </div>

          <div className="bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
            <h3 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
              {t('Jalur & Program Tersedia', 'Available Cohorts & Tracks')}
            </h3>
            <dl className="space-y-3 text-sm">
              <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
                <dt className="font-semibold text-slate-900 dark:text-slate-100">{trackALabel}</dt>
                <dd className="text-slate-600 dark:text-slate-300 mt-0.5">
                  {t(tenant.cohortADescId, tenant.cohortADescEn)}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-900 dark:text-slate-100">{trackBLabel}</dt>
                <dd className="text-slate-600 dark:text-slate-300 mt-0.5">
                  {t(tenant.cohortBDescId, tenant.cohortBDescEn)}
                </dd>
              </div>
            </dl>
          </div>
        </aside>

        {/* Right: Registration Form or Receipt */}
        <div className="lg:col-span-7">
          {receipt ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
              <div className="flex items-start gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
                <CheckCircle2
                  className="w-8 h-8 text-[var(--school-primary,#4F46E5)] shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
                    {t('Bukti Pendaftaran Digital', 'Digital Application Receipt')}
                  </p>
                  <h2 className="font-serif text-2xl font-semibold text-slate-900 dark:text-slate-100 mt-1">
                    {t('Pendaftaran Awal Berhasil Disimpan', 'Application Successfully Recorded')}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                    {t(
                      'Simpan atau cetak kode registrasi berikut untuk ditunjukkan saat verifikasi berkas.',
                      'Save or print this registration code for document verification with the admissions desk.'
                    )}
                  </p>
                </div>
              </div>

              <dl className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">
                    {t('Kode Registrasi', 'Registration Code')}
                  </dt>
                  <dd className="font-mono font-bold text-base text-[var(--school-primary,#4F46E5)] tabular-nums">
                    {receipt.registrationCode}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">
                    {t('Nama Calon Peserta Didik', 'Applicant Full Name')}
                  </dt>
                  <dd className="font-semibold text-slate-900 dark:text-slate-100">
                    {receipt.childName}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">
                    {t('Jalur / Program', 'Selected Track')}
                  </dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100 text-right">
                    {translateProgramGroup(receipt.programGroup)}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">
                    {t('Nama Orang Tua / Wali', 'Guardian / Contact')}
                  </dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100">
                    {receipt.parentName}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">
                    {t('Status Verifikasi', 'Verification Status')}
                  </dt>
                  <dd className="font-semibold text-[var(--school-accent,#0284C7)]">
                    {t('Menunggu Verifikasi Berkas', 'Pending Document Review')}
                  </dd>
                </div>
              </dl>

              <div className="no-print flex flex-wrap items-center gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <a
                  href={`https://wa.me/${cleanWa}?text=${encodeURIComponent(
                    t(
                      `Halo Panitia Admisi ${settings.schoolName}. Saya ${receipt.parentName} telah mendaftar online untuk ${receipt.childName} (${translateProgramGroup(receipt.programGroup)}) dengan kode registrasi: ${receipt.registrationCode}.`,
                      `Hello ${settings.schoolName} Admissions. ${receipt.parentName} submitted an online application for ${receipt.childName} (${translateProgramGroup(receipt.programGroup)}). Code: ${receipt.registrationCode}.`
                    )
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg hover:opacity-95 transition-opacity"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  {t('Konfirmasi via WhatsApp', 'Confirm via WhatsApp')}
                </a>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-sm font-medium rounded-lg hover:border-[var(--school-primary,#4F46E5)] cursor-pointer"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                  {t('Cetak Bukti', 'Print Receipt')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReceipt(null);
                    setChildName('');
                    setNickname('');
                    setBirthPlace('');
                    setBirthDate('');
                    setParentName('');
                    setPhoneWhatsApp('');
                    setAddress('');
                    setNotes('');
                  }}
                  className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white ml-auto cursor-pointer"
                >
                  {t('Daftarkan Peserta Lainnya', 'Submit Another Application')}
                </button>
              </div>
            </div>
          ) : !settings.ppdbOpen ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 space-y-3">
              <h2 className="font-serif text-2xl font-semibold text-slate-900 dark:text-slate-100">
                {t('Pendaftaran Online Sedang Ditutup', 'Online Admissions Currently Closed')}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {t(
                  `Untuk informasi kuota atau pendaftaran jalur khusus, silakan hubungi sekretariat ${settings.schoolName} di ${settings.address}.`,
                  `For late intake or transfer availability, please contact ${settings.schoolName} admissions office at ${settings.address}.`
                )}
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6"
            >
              <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
                <h2 className="font-serif text-2xl font-semibold text-slate-900 dark:text-slate-100">
                  {t('Formulir Pendaftaran Calon Peserta Didik', 'Applicant Enrollment Form')}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {t(
                    'Kolom bertanda bintang (*) wajib diisi dengan data identitas resmi.',
                    'Fields marked with (*) are required and must match official identity documents.'
                  )}
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs sm:text-sm text-red-800 dark:text-red-200"
                >
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="ppdb-child"
                    className="block text-xs font-semibold text-slate-900 dark:text-slate-200 mb-1.5"
                  >
                    {t('Nama Lengkap Pendaftar *', 'Applicant Full Name *')}
                  </label>
                  <input
                    id="ppdb-child"
                    type="text"
                    required
                    maxLength={120}
                    value={childName}
                    onChange={(e) => setChildName(e.target.value)}
                    placeholder={t('Sesuai dokumen resmi', 'Per official ID / certificate')}
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--school-primary,#4F46E5)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ppdb-nick"
                    className="block text-xs font-semibold text-slate-900 dark:text-slate-200 mb-1.5"
                  >
                    {t('Nama Panggilan *', 'Preferred / First Name *')}
                  </label>
                  <input
                    id="ppdb-nick"
                    type="text"
                    required
                    maxLength={60}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder={t('Nama panggilan sehari-hari', 'Preferred daily name')}
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--school-primary,#4F46E5)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ppdb-bplace"
                    className="block text-xs font-semibold text-slate-900 dark:text-slate-200 mb-1.5"
                  >
                    {t('Tempat Lahir *', 'Place of Birth *')}
                  </label>
                  <input
                    id="ppdb-bplace"
                    type="text"
                    required
                    maxLength={80}
                    value={birthPlace}
                    onChange={(e) => setBirthPlace(e.target.value)}
                    placeholder={t('Contoh: Jakarta / Bandung', 'e.g., Jakarta / Singapore')}
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--school-primary,#4F46E5)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ppdb-bdate"
                    className="block text-xs font-semibold text-slate-900 dark:text-slate-200 mb-1.5"
                  >
                    {t('Tanggal Lahir *', 'Date of Birth *')}
                  </label>
                  <input
                    id="ppdb-bdate"
                    type="date"
                    required
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--school-primary,#4F46E5)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ppdb-gender"
                    className="block text-xs font-semibold text-slate-900 dark:text-slate-200 mb-1.5"
                  >
                    {t('Jenis Kelamin *', 'Gender *')}
                  </label>
                  <select
                    id="ppdb-gender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'Laki-laki' | 'Perempuan')}
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--school-primary,#4F46E5)]"
                  >
                    <option value="Laki-laki">{t('Laki-laki', 'Male')}</option>
                    <option value="Perempuan">{t('Perempuan', 'Female')}</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="ppdb-group"
                    className="block text-xs font-semibold text-slate-900 dark:text-slate-200 mb-1.5"
                  >
                    {t('Pilihan Jalur / Program *', 'Program / Track *')}
                  </label>
                  <select
                    id="ppdb-group"
                    value={programGroup}
                    onChange={(e) => setProgramGroup(e.target.value as PpdbProgramGroup)}
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--school-primary,#4F46E5)]"
                  >
                    <option value="Kelompok A (4-5 Tahun)">{trackALabel}</option>
                    <option value="Kelompok B (5-6 Tahun)">{trackBLabel}</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="ppdb-parent"
                    className="block text-xs font-semibold text-slate-900 dark:text-slate-200 mb-1.5"
                  >
                    {t('Nama Orang Tua / Wali *', 'Guardian / Emergency Contact *')}
                  </label>
                  <input
                    id="ppdb-parent"
                    type="text"
                    required
                    maxLength={120}
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    placeholder={t('Nama lengkap wali / penanggung jawab', 'Guardian or contact full name')}
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--school-primary,#4F46E5)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ppdb-phone"
                    className="block text-xs font-semibold text-slate-900 dark:text-slate-200 mb-1.5"
                  >
                    {t('Nomor WhatsApp / Telepon *', 'WhatsApp / Phone Number *')}
                  </label>
                  <input
                    id="ppdb-phone"
                    type="tel"
                    required
                    maxLength={24}
                    value={phoneWhatsApp}
                    onChange={(e) => setPhoneWhatsApp(e.target.value)}
                    placeholder="e.g. +6281234567890"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--school-primary,#4F46E5)]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="ppdb-address"
                    className="block text-xs font-semibold text-slate-900 dark:text-slate-200 mb-1.5"
                  >
                    {t('Alamat Lengkap *', 'Residential Address *')}
                  </label>
                  <textarea
                    id="ppdb-address"
                    required
                    rows={2}
                    maxLength={350}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={t(
                      'Jl. Pendidikan No. 10, Kec. Menteng, Jakarta Pusat',
                      'Street address, district, city, and postal code'
                    )}
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--school-primary,#4F46E5)]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="ppdb-notes"
                    className="block text-xs font-semibold text-slate-900 dark:text-slate-200 mb-1.5"
                  >
                    {t('Catatan Tambahan (Opsional)', 'Additional Notes (Optional)')}
                  </label>
                  <input
                    id="ppdb-notes"
                    type="text"
                    maxLength={400}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={t(
                      'Misal: Beasiswa, jalur pindahan, atau kebutuhan pendampingan khusus',
                      'Optional: scholarship interest, transfer status, or learning accommodations'
                    )}
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--school-primary,#4F46E5)]"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto px-6 py-3 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
                >
                  {submitting
                    ? t('Menyimpan Pendaftaran...', 'Submitting Application...')
                    : t('Kirim Formulir Pendaftaran', 'Submit Application Form')}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
