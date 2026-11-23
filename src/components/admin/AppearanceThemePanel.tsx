import { useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Code2,
  Download,
  Eye,
  FileCode2,
  Image as ImageIcon,
  Palette,
  RefreshCw,
  Save,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { HomeSectionId, ThemeConfig } from '../../types.ts';
import {
  DEFAULT_THEME_CONFIG,
  THEME_PRESETS,
  parseThemeXml,
  sanitizeCustomCss,
  serializeThemeToXml,
  type ThemePresetDefinition,
} from '../../utils/themeEngine.ts';
import { uploadSchoolMediaFile } from '../../services/driveAndMediaService.ts';
import {
  saveMediaAssetRecord,
  saveThemeConfig,
  writeAuditLog,
} from '../../services/ecosystemService.ts';
import { useDemo } from '../../contexts/DemoContext.tsx';

interface AppearanceThemePanelProps {
  theme: ThemeConfig;
  actorEmail: string;
  driveAccessToken: string | null;
  driveAccountEmail: string | null;
  onToast: (type: 'ok' | 'err', text: string) => void;
}

export function AppearanceThemePanel({
  theme,
  actorEmail,
  driveAccessToken,
  driveAccountEmail,
  onToast,
}: AppearanceThemePanelProps) {
  const { t, lang, themePresetId, setThemePresetId, tenant } = useDemo();
  const [draft, setDraft] = useState<ThemeConfig>(theme);
  const [editorMode, setEditorMode] = useState<'visual' | 'css' | 'xml'>('visual');
  const [saving, setSaving] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [xmlStatus, setXmlStatus] = useState<string | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const xmlImportRef = useRef<HTMLInputElement | null>(null);

  const sectionLabels: Record<HomeSectionId, string> = {
    hero: t('Hero & Pita Info Operasional', 'Hero & Operational Ribbon'),
    programs: t('Jalur Akademik & Sambutan Pimpinan', 'Academic Tracks & Leadership'),
    news: t('Berita & Blog Komunitas Terbaru', 'Latest News & Blog'),
    gallery: t('Galeri Fasilitas & Dokumentasi', 'Spaces & Activity Gallery'),
    events: t('Kalender Agenda Terdekat', 'Upcoming Campus Calendar'),
    downloads: t('Kotak Unduhan Dokumen Resmi', 'Document Download Center'),
    map: t('Peta Lokasi & Kontak Institusi', 'Campus Map & Official Contact'),
  };

  const applyPresetToDraft = (preset: ThemePresetDefinition) => {
    setThemePresetId(preset.id);
    const updated: ThemeConfig = {
      ...draft,
      primaryColor: preset.primaryColor,
      accentColor: preset.accentColor,
      bgColor: preset.bgColor,
      surfaceColor: preset.surfaceColor,
      fontDisplay: preset.fontDisplay,
      fontBody: preset.fontBody,
      customCss: preset.customCss,
    };
    updated.themeXml = serializeThemeToXml(updated);
    setDraft(updated);
    setXmlStatus(
      t(
        `Preset "${preset.name}" dimuat ke pratinjau. Klik "Terapkan ke Root Domain" untuk menyimpan permanen ke Firestore.`,
        `Preset "${preset.name}" applied to live preview. Click "Publish to Domain" to persist to Firestore.`
      )
    );
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= draft.layoutOrder.length) return;
    const copy = [...draft.layoutOrder];
    const [removed] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, removed);
    const updated = { ...draft, layoutOrder: copy };
    updated.themeXml = serializeThemeToXml(updated);
    setDraft(updated);
  };

  const handleBannerUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBanner(true);
    try {
      const res = await uploadSchoolMediaFile({
        file,
        category: 'Banner Beranda',
        cdnConfig: draft.cdnConfig,
        driveAccessToken,
        driveAccountEmail,
      });
      const finalUrl = res.cdnUrl || res.url;
      await saveMediaAssetRecord({
        title: `Hero Banner: ${file.name}`,
        fileName: file.name,
        mimeType: file.type || 'image/jpeg',
        sizeBytes: file.size,
        provider: res.provider,
        url: res.url,
        cdnUrl: res.cdnUrl,
        driveFileId: res.driveFileId,
        workspaceAccountEmail: res.workspaceAccountEmail,
        category: 'Banner Beranda',
        isPublicDownload: false,
        uploadedBy: actorEmail,
      });
      setDraft((prev) => ({ ...prev, heroBannerUrl: finalUrl }));
      onToast(
        'ok',
        t(
          'Gambar banner berhasil diunggah. Klik "Terapkan ke Root Domain" untuk menyimpan.',
          'Banner uploaded. Click "Publish to Domain" to persist.'
        )
      );
    } catch (err) {
      onToast(
        'err',
        err instanceof Error ? err.message : t('Gagal mengunggah gambar banner.', 'Banner upload failed.')
      );
    } finally {
      setUploadingBanner(false);
      e.target.value = '';
    }
  };

  const handleSyncXmlFromVisual = () => {
    const xml = serializeThemeToXml(draft);
    setDraft((prev) => ({ ...prev, themeXml: xml }));
    setXmlStatus(t('XML disinkronkan dari pengaturan visual saat ini.', 'XML synced from visual config.'));
  };

  const handleApplyXmlToVisual = () => {
    const res = parseThemeXml(draft.themeXml);
    if (!res.valid || !res.patch) {
      setXmlStatus(`Error XML: ${res.error}`);
      onToast('err', res.error || t('XML tidak valid.', 'Invalid XML.'));
      return;
    }
    setDraft((prev) => ({ ...prev, ...res.patch }));
    setXmlStatus(t('XML valid dan diterapkan ke pratinjau visual.', 'Valid XML applied to visual preview.'));
    onToast('ok', t('Tema XML diterapkan ke pratinjau langsung.', 'XML theme applied to live preview.'));
  };

  const handleImportXmlFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseThemeXml(text);
    if (!parsed.valid || !parsed.patch) {
      onToast('err', parsed.error || t('Berkas XML tema tidak valid.', 'Invalid XML theme file.'));
    } else {
      setDraft((prev) => ({ ...prev, ...parsed.patch, themeXml: text }));
      setXmlStatus(t(`Berkas ${file.name} berhasil dimuat.`, `Loaded ${file.name}.`));
      onToast('ok', t('Tema XML berhasil diimpor.', 'XML theme imported.'));
    }
    e.target.value = '';
  };

  const handleDownloadXml = () => {
    const xml = draft.themeXml || serializeThemeToXml(draft);
    const blob = new Blob([xml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'wiyataxlms-theme.xml';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveTheme = async () => {
    setSaving(true);
    try {
      const sanitizedCss = sanitizeCustomCss(draft.customCss);
      const xmlToSave = draft.themeXml.trim() || serializeThemeToXml(draft);
      await saveThemeConfig({
        ...draft,
        customCss: sanitizedCss,
        themeXml: xmlToSave,
        updatedBy: actorEmail,
      });
      await writeAuditLog({
        actorEmail,
        actorRole: 'admin',
        action: 'update_theme_config',
        targetCollection: 'theme_configs',
        targetId: 'active',
        summary: `Updated portal theme (${draft.primaryColor} / ${draft.fontDisplay})`,
      });
      onToast(
        'ok',
        t(
          'Konfigurasi tema, CSS/XML, dan banner beranda aktif diterapkan.',
          'Theme configuration, CSS/XML, and hero banner saved to Firestore.'
        )
      );
    } catch (err) {
      onToast(
        'err',
        err instanceof Error ? err.message : t('Gagal menyimpan tema.', 'Failed to save theme.')
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = () => {
    setThemePresetId('saas-crisp');
    setDraft({
      ...DEFAULT_THEME_CONFIG,
      cdnConfig: draft.cdnConfig,
      backupConfig: draft.backupConfig,
    });
    setXmlStatus(
      t(
        'Tema dikembalikan ke preset default SaaS Modern Crisp. Klik Simpan untuk menerapkan.',
        'Reset to default SaaS Modern Crisp preset. Save to persist.'
      )
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100">
            {t(
              'Studio Tema & Kustomisasi Tampilan (Preset + Visual + CSS + XML)',
              'Theme Studio & Appearance Editor (Presets + Visual + CSS + XML)'
            )}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t(
              'Pilih kulit tema instan ala SaaS, WordPress, Moodle, atau WoWonder, lalu sesuaikan warna, font, tata letak, CSS aman, dan XML.',
              'Switch instant theme skins (SaaS, WordPress, Moodle, WoWonder styles) or customize colors, typography, block order, CSS, and XML.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResetDefault}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t('Reset Bawaan', 'Reset Default')}
          </button>
          <button
            type="button"
            onClick={handleSaveTheme}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg hover:opacity-95 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? t('Menyimpan...', 'Saving...') : t('Terapkan ke Root Domain', 'Publish to Domain')}
          </button>
        </div>
      </div>

      {/* 1-Click Theme Preset Gallery */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[var(--school-primary,#4F46E5)]" />
          <h3 className="text-xs uppercase tracking-widest font-semibold text-slate-700 dark:text-slate-300">
            {t('Galeri Preset Tema Instan (1-Klik)', 'Instant Theme Presets (1-Click Skin Switcher)')}
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {THEME_PRESETS.map((preset) => {
            const selected = themePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPresetToDraft(preset)}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer space-y-2 ${
                  selected
                    ? 'border-[var(--school-primary,#4F46E5)] ring-1 ring-[var(--school-primary,#4F46E5)] bg-slate-50 dark:bg-slate-800/80'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-400 dark:hover:border-slate-500'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-4 h-4 rounded-full border border-black/15"
                      style={{ backgroundColor: preset.primaryColor }}
                    />
                    <span
                      className="w-4 h-4 rounded-full border border-black/15"
                      style={{ backgroundColor: preset.accentColor }}
                    />
                    <span
                      className="w-4 h-4 rounded-full border border-slate-300"
                      style={{ backgroundColor: preset.bgColor }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    {preset.styleOrigin}
                  </span>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {preset.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                    {lang === 'en' ? preset.taglineEn : preset.taglineId}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Split Workspace: Editor Left + Live Preview Right */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/70 text-xs font-medium">
            {[
              { id: 'visual', label: t('Editor Visual & Banner', 'Visual & Banner'), icon: Palette },
              { id: 'css', label: t('Custom CSS Aman', 'Safe Custom CSS'), icon: Code2 },
              { id: 'xml', label: t('Tema XML Config', 'XML Theme Config'), icon: FileCode2 },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setEditorMode(tab.id as 'visual' | 'css' | 'xml')}
                  className={`flex-1 py-3 px-3 inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    editorMode === tab.id
                      ? 'bg-white dark:bg-slate-900 text-[var(--school-primary,#4F46E5)] font-semibold border-b-2 border-[var(--school-primary,#4F46E5)]'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="p-6 space-y-5">
            {editorMode === 'visual' && (
              <>
                <div className="space-y-3">
                  <h3 className="text-xs uppercase tracking-widest font-semibold text-[var(--school-accent,#0284C7)]">
                    {t('Banner Utama & Teks Pembuka', 'Hero Banner & Copy')}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        {t('Label Institusi / Badge', 'Hero Eyebrow / ID')}
                      </label>
                      <input
                        type="text"
                        value={draft.heroBadge}
                        onChange={(e) => setDraft({ ...draft, heroBadge: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        {t('Teks Tombol Utama', 'Primary CTA Label')}
                      </label>
                      <input
                        type="text"
                        value={draft.heroCtaLabel}
                        onChange={(e) => setDraft({ ...draft, heroCtaLabel: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {t('Judul Utama (H1 Beranda)', 'Hero Headline (H1)')}
                    </label>
                    <input
                      type="text"
                      value={draft.heroHeadline}
                      onChange={(e) => setDraft({ ...draft, heroHeadline: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {t('Deskripsi Pembuka', 'Hero Subtitle')}
                    </label>
                    <textarea
                      rows={2}
                      value={draft.heroSubtitle}
                      onChange={(e) => setDraft({ ...draft, heroSubtitle: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  {/* Hero Banner Image Upload or URL */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-[var(--school-primary,#4F46E5)]" />
                        {t('Gambar Banner Depan (Hero)', 'Hero Banner Asset')}
                      </label>
                      <button
                        type="button"
                        onClick={() => bannerInputRef.current?.click()}
                        disabled={uploadingBanner}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-lg hover:border-[var(--school-primary,#4F46E5)] cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 text-[var(--school-primary,#4F46E5)]" />
                        {uploadingBanner
                          ? t('Mengunggah...', 'Uploading...')
                          : t('Unggah Banner Baru', 'Upload Banner')}
                      </button>
                      <input
                        ref={bannerInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleBannerUpload}
                        className="hidden"
                      />
                    </div>
                    <input
                      type="text"
                      value={draft.heroBannerUrl}
                      onChange={(e) => setDraft({ ...draft, heroBannerUrl: e.target.value })}
                      placeholder="https://... or /assets/..."
                      className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                    <input
                      type="text"
                      value={draft.heroBannerCaption}
                      onChange={(e) => setDraft({ ...draft, heroBannerCaption: e.target.value })}
                      placeholder={t('Keterangan gambar (Fig. 1...)', 'Image caption (Fig. 1...)')}
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                {/* Colors & Typography */}
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <h3 className="text-xs uppercase tracking-widest font-semibold text-[var(--school-accent,#0284C7)]">
                    {t('Warna & Tipografi', 'Colors & Typography')}
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { key: 'primaryColor', label: t('Aksen Utama', 'Primary') },
                      { key: 'accentColor', label: t('Aksen Sekunder', 'Accent') },
                      { key: 'bgColor', label: t('Latar Halaman', 'Background') },
                      { key: 'surfaceColor', label: t('Permukaan Kartu', 'Surface') },
                    ].map((c) => (
                      <label key={c.key} className="block space-y-1 text-xs">
                        <span className="text-slate-600 dark:text-slate-300">{c.label}</span>
                        <div className="flex items-center gap-2 p-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg">
                          <input
                            type="color"
                            value={String(draft[c.key as keyof ThemeConfig])}
                            onChange={(e) =>
                              setDraft({ ...draft, [c.key]: e.target.value })
                            }
                            className="w-7 h-6 rounded cursor-pointer border-0 bg-transparent"
                          />
                          <span className="font-mono text-[11px] uppercase text-slate-900 dark:text-slate-100">
                            {String(draft[c.key as keyof ThemeConfig])}
                          </span>
                        </div>
                      </label>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        {t('Font Judul (Display)', 'Display Font')}
                      </label>
                      <select
                        value={draft.fontDisplay}
                        onChange={(e) => setDraft({ ...draft, fontDisplay: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                      >
                        <option value="Outfit">Outfit (SaaS Modern Sans)</option>
                        <option value="Playfair Display">Playfair Display (Editorial Serif)</option>
                        <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                        <option value="Georgia">Georgia (Classic Serif)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        {t('Font Isi (Body)', 'Body Font')}
                      </label>
                      <select
                        value={draft.fontBody}
                        onChange={(e) => setDraft({ ...draft, fontBody: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                      >
                        <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                        <option value="Outfit">Outfit</option>
                        <option value="system-ui">System Sans</option>
                        <option value="Georgia">Georgia</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Homepage Block Ordering */}
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <h3 className="text-xs uppercase tracking-widest font-semibold text-[var(--school-accent,#0284C7)]">
                    {t('Urutan Blok Beranda', 'Homepage Section Order')}
                  </h3>
                  <div className="divide-y divide-slate-200 dark:divide-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                    {draft.layoutOrder.map((secId, idx) => (
                      <div
                        key={secId}
                        className="px-3 py-2 flex items-center justify-between text-xs"
                      >
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                          <span className="font-mono text-[var(--school-accent,#0284C7)] mr-2">
                            0{idx + 1}.
                          </span>
                          {sectionLabels[secId]}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveSection(idx, -1)}
                            className="p-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === draft.layoutOrder.length - 1}
                            onClick={() => moveSection(idx, 1)}
                            className="p-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {editorMode === 'css' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {t(
                      'Editor Custom CSS Portal (Tersanitasi Otomatis)',
                      'Portal Custom CSS Editor (Auto-Sanitized)'
                    )}
                  </p>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {draft.customCss.length} / 20000 chars
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t(
                    'Aturan CSS berbahaya seperti @import eksternal, javascript:, dan <script> akan diblokir otomatis saat diterapkan.',
                    'Unsafe rules such as external @import, javascript:, and <script> are stripped automatically.'
                  )}
                </p>
                <textarea
                  rows={16}
                  value={draft.customCss}
                  onChange={(e) => setDraft({ ...draft, customCss: e.target.value })}
                  className="w-full p-3.5 font-mono text-xs bg-slate-950 text-slate-100 rounded-lg leading-relaxed focus:outline-none"
                />
              </div>
            )}

            {editorMode === 'xml' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {t('Konfigurasi Tema XML (`theme.xml`)', 'XML Theme Manifest (`theme.xml`)')}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleSyncXmlFromVisual}
                      className="px-2.5 py-1.5 text-[11px] font-medium bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded hover:border-[var(--school-primary,#4F46E5)] cursor-pointer"
                    >
                      {t('Generate XML dari Visual', 'Sync from Visual')}
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyXmlToVisual}
                      className="px-2.5 py-1.5 text-[11px] font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded cursor-pointer"
                    >
                      {t('Terapkan XML ke Pratinjau', 'Apply XML to Preview')}
                    </button>
                    <button
                      type="button"
                      onClick={() => xmlImportRef.current?.click()}
                      className="px-2.5 py-1.5 text-[11px] font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded cursor-pointer"
                    >
                      {t('Impor .XML', 'Import .XML')}
                    </button>
                    <input
                      ref={xmlImportRef}
                      type="file"
                      accept=".xml,application/xml,text/xml"
                      onChange={handleImportXmlFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={handleDownloadXml}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      {t('Unduh .XML', 'Download .XML')}
                    </button>
                  </div>
                </div>
                {xmlStatus && (
                  <p className="p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200">
                    {xmlStatus}
                  </p>
                )}
                <textarea
                  rows={16}
                  value={draft.themeXml}
                  onChange={(e) => setDraft({ ...draft, themeXml: e.target.value })}
                  className="w-full p-3.5 font-mono text-xs bg-slate-950 text-slate-200 rounded-lg leading-relaxed focus:outline-none"
                />
              </div>
            )}
          </div>
        </div>

        {/* Right: Live Side-by-Side Preview */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden sticky top-20">
          <div className="px-4 py-3 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-[var(--school-primary,#4F46E5)]" />
              {t('Pratinjau Langsung Root Beranda', 'Live Domain Sandbox')}
            </span>
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {tenant.subdomain}
            </span>
          </div>

          <div
            className="p-5 space-y-4 transition-colors"
            style={{
              backgroundColor: draft.bgColor,
              fontFamily: `'${draft.fontBody}', sans-serif`,
            }}
          >
            <style>{sanitizeCustomCss(draft.customCss)}</style>

            <div
              className="p-3 rounded-lg border border-slate-200 flex items-center justify-between text-[11px]"
              style={{ backgroundColor: draft.surfaceColor }}
            >
              <span
                className="font-bold text-slate-900"
                style={{ fontFamily: `'${draft.fontDisplay}', sans-serif` }}
              >
                {tenant.settings.schoolName}
              </span>
              <span
                className="px-2.5 py-1 rounded text-white font-semibold"
                style={{ backgroundColor: draft.primaryColor }}
              >
                {t('Admisi', 'Admissions')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="space-y-2">
                <p
                  className="text-[10px] uppercase tracking-wider font-semibold"
                  style={{ color: draft.accentColor }}
                >
                  {draft.heroBadge}
                </p>
                <h4
                  className="text-lg font-semibold leading-snug text-slate-900"
                  style={{ fontFamily: `'${draft.fontDisplay}', sans-serif` }}
                >
                  {draft.heroHeadline}
                </h4>
                <p className="text-[11px] text-slate-600 line-clamp-3">{draft.heroSubtitle}</p>
                <span
                  className="inline-block px-3 py-1.5 rounded text-[11px] text-white font-semibold"
                  style={{ backgroundColor: draft.primaryColor }}
                >
                  {draft.heroCtaLabel}
                </span>
              </div>
              <div className="aspect-[16/10] rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={draft.heroBannerUrl}
                  alt="Preview Banner"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div
              className="p-3 rounded-lg border border-slate-200 space-y-1.5"
              style={{ backgroundColor: draft.surfaceColor }}
            >
              <p className="text-[10px] uppercase tracking-widest text-slate-500 font-semibold">
                {t('Urutan Blok Aktif', 'Active Section Order')}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {draft.layoutOrder.map((sec, idx) => (
                  <span
                    key={sec}
                    className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-800"
                  >
                    {idx + 1}.{sec}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
