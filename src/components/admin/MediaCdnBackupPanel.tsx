import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Cloud,
  Download,
  FolderPlus,
  HardDrive,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  auth,
  clearDriveSessionToken,
  connectGoogleDriveSession,
} from '../../firebase.ts';
import {
  buildBackupZipArchive,
  createDriveFolder,
  deleteDriveFile,
  deleteR2Object,
  listDriveFolders,
  uploadBackupToR2,
  uploadBlobToGoogleDrive,
  uploadSchoolMediaFile,
  validateWorkspaceDomain,
  type DriveFileSummary,
} from '../../services/driveAndMediaService.ts';
import {
  deleteBackupJobRecord,
  deleteMediaAssetRecord,
  recordBackupJob,
  saveMediaAssetRecord,
  saveThemeConfig,
  writeAuditLog,
} from '../../services/ecosystemService.ts';
import type {
  BackupJob,
  BackupMode,
  CdnProvider,
  GalleryItem,
  HelpArticle,
  MediaAsset,
  Post,
  SchoolEvent,
  SiteSettings,
  ThemeConfig,
} from '../../types.ts';
import { useDemo } from '../../contexts/DemoContext.tsx';

interface MediaCdnBackupPanelProps {
  actorEmail: string;
  actorRole?: 'admin' | 'teacher' | 'staff';
  theme: ThemeConfig;
  settings: SiteSettings;
  posts: Post[];
  helpArticles: HelpArticle[];
  gallery: GalleryItem[];
  events: SchoolEvent[];
  mediaAssets: MediaAsset[];
  backupJobs: BackupJob[];
  driveAccessToken: string | null;
  driveAccountEmail: string | null;
  onDriveSessionChange: (token: string | null, email: string | null) => void;
  onToast: (type: 'ok' | 'err', text: string) => void;
  canConfigureCdn?: boolean;
}

export function MediaCdnBackupPanel({
  actorEmail,
  actorRole = 'admin',
  theme,
  settings,
  posts,
  helpArticles,
  gallery,
  events,
  mediaAssets,
  backupJobs,
  driveAccessToken,
  driveAccountEmail,
  onDriveSessionChange,
  onToast,
  canConfigureCdn = true,
}: MediaCdnBackupPanelProps) {
  const { t, tenantId } = useDemo();
  const [cdnDraft, setCdnDraft] = useState(theme.cdnConfig);
  const [backupDraft, setBackupDraft] = useState(theme.backupConfig);
  const [savingConfig, setSavingConfig] = useState(false);

  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState('Dokumen Resmi');
  const [isPublicDownload, setIsPublicDownload] = useState(true);
  const [uploadingFile, setUploadingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [connectingDrive, setConnectingDrive] = useState(false);
  const [driveFolders, setDriveFolders] = useState<DriveFileSummary[]>([]);
  const [newFolderName, setNewFolderName] = useState('');
  const [runningBackup, setRunningBackup] = useState(false);

  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    detail: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const backupModes: { id: BackupMode; label: string; desc: string }[] = [
    {
      id: 'full',
      label: '1. Full Backup',
      desc: t('Semua konten, pengaturan, tema CSS/XML, kalender & katalog media', 'All content, settings, CSS/XML theme, calendar & media index'),
    },
    {
      id: 'partial',
      label: '2. Partial Backup',
      desc: t('Pengaturan institusi, berita/blog, FAQ, dan kalender', 'Settings, news/blog, FAQ articles, and calendar events'),
    },
    {
      id: 'incremental',
      label: '3. Incremental',
      desc: t('Hanya item yang diubah sejak kursor backup terakhir', 'Delta changes since the last incremental cursor'),
    },
    {
      id: 'text_code',
      label: '4. Only Code / Text',
      desc: t('Khusus CSS, XML tema, konfigurasi JSON, dan naskah HTML/Teks', 'Theme CSS, XML manifests, JSON config, and post text'),
    },
    {
      id: 'media',
      label: '5. Only Media',
      desc: t('Khusus indeks file multimedia, galeri foto, dan tautan CDN', 'Media catalog, gallery entries, and CDN links'),
    },
  ];

  useEffect(() => {
    setCdnDraft(theme.cdnConfig);
    setBackupDraft(theme.backupConfig);
  }, [theme]);

  const loadFolders = async (token: string) => {
    try {
      const list = await listDriveFolders(token);
      setDriveFolders(list);
    } catch {
      // Ignore optional listing error
    }
  };

  useEffect(() => {
    if (driveAccessToken) {
      void loadFolders(driveAccessToken);
    }
  }, [driveAccessToken]);

  const handleConnectDrive = async (useWorkspaceDomainHint: boolean) => {
    setConnectingDrive(true);
    try {
      const res = await connectGoogleDriveSession({
        domainHint: useWorkspaceDomainHint ? cdnDraft.allowedWorkspaceDomain : undefined,
      });
      onDriveSessionChange(res.accessToken, res.accountEmail);
      const check = validateWorkspaceDomain(res.accountEmail, cdnDraft);
      if (!check.ok) {
        onToast('err', check.reason || t('Domain akun Drive tidak sesuai batasan Workspace.', 'Drive email does not match allowed Workspace domain.'));
      } else {
        onToast('ok', `Google Drive connected (${res.accountEmail}).`);
      }
      await loadFolders(res.accessToken);
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : t('Gagal menghubungkan Google Drive.', 'Failed to connect Google Drive.'));
    } finally {
      setConnectingDrive(false);
    }
  };

  const handleCreateFolder = async () => {
    if (!driveAccessToken || !newFolderName.trim()) return;
    try {
      const created = await createDriveFolder(driveAccessToken, newFolderName.trim());
      setDriveFolders((prev) => [created, ...prev]);
      setCdnDraft((prev) => ({ ...prev, driveFolderId: created.id }));
      setBackupDraft((prev) => ({ ...prev, targetDriveFolderId: created.id }));
      setNewFolderName('');
      onToast('ok', t(`Folder Google Drive "${created.name}" dibuat.`, `Drive folder "${created.name}" created.`));
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : t('Gagal membuat folder Drive.', 'Failed to create Drive folder.'));
    }
  };

  const handleSaveCdnBackupConfig = async () => {
    setSavingConfig(true);
    try {
      await saveThemeConfig({
        ...theme,
        cdnConfig: cdnDraft,
        backupConfig: backupDraft,
        updatedBy: actorEmail,
      });
      await writeAuditLog({
        actorEmail,
        actorRole,
        action: 'update_cdn_backup_config',
        targetCollection: 'theme_configs',
        targetId: 'active',
        summary: `Updated CDN (${cdnDraft.activeProvider}) & Backup (${backupDraft.mode} / ${backupDraft.schedule})`,
      });
      onToast('ok', t('Pengaturan CDN Gateway & Jadwal Backup tersimpan.', 'CDN Gateway & Backup schedule saved.'));
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : t('Gagal menyimpan pengaturan CDN.', 'Failed to save CDN settings.'));
    } finally {
      setSavingConfig(false);
    }
  };

  const handleUploadFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const res = await uploadSchoolMediaFile({
        file,
        category: uploadCategory,
        cdnConfig: cdnDraft,
        driveAccessToken,
        driveAccountEmail,
        tenantSlug: tenantId,
      });
      await saveMediaAssetRecord({
        title: uploadTitle.trim() || file.name.replace(/\.[^.]+$/, ''),
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        provider: res.provider,
        url: res.url,
        cdnUrl: res.cdnUrl,
        driveFileId: res.driveFileId,
        r2ObjectKey: res.r2ObjectKey,
        workspaceAccountEmail: res.workspaceAccountEmail,
        category: uploadCategory,
        isPublicDownload,
        uploadedBy: actorEmail,
      });
      await writeAuditLog({
        actorEmail,
        actorRole,
        action: 'upload_media_asset',
        targetCollection: 'media_assets',
        targetId: res.provider,
        summary: `Uploaded ${file.name} to ${res.provider}`,
      });
      setUploadTitle('');
      onToast('ok', t(`Berkas "${file.name}" berhasil diunggah.`, `File "${file.name}" uploaded.`));
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : t('Gagal mengunggah berkas.', 'Upload failed.'));
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const executeBackup = async (destination: 'google_drive' | 'cloudflare_r2' | 'json_download') => {
    setRunningBackup(true);
    try {
      const bundle = await buildBackupZipArchive({
        mode: backupDraft.mode,
        settings,
        theme,
        posts,
        helpArticles,
        gallery,
        events,
        mediaAssets,
        lastIncrementalCursor: backupDraft.lastIncrementalCursor,
      });

      if (destination === 'json_download') {
        const url = URL.createObjectURL(bundle.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = bundle.fileName;
        a.click();
        URL.revokeObjectURL(url);

        await recordBackupJob({
          mode: backupDraft.mode,
          destination: 'json_download',
          fileName: bundle.fileName,
          itemCount: bundle.itemCount,
          byteSize: bundle.blob.size,
          status: 'completed',
          triggeredBy: actorEmail,
        });
        onToast('ok', t(`Arsip backup (${bundle.itemCount} item) diunduh.`, `Backup archive (${bundle.itemCount} items) downloaded.`));
      } else if (destination === 'cloudflare_r2') {
        const uploadedR2 = await uploadBackupToR2({
          fileName: bundle.fileName,
          blob: bundle.blob,
          tenantSlug: tenantId,
        });

        await recordBackupJob({
          mode: backupDraft.mode,
          destination: 'cloudflare_r2',
          r2ObjectKey: uploadedR2.key,
          fileName: bundle.fileName,
          itemCount: bundle.itemCount,
          byteSize: uploadedR2.sizeBytes,
          status: 'completed',
          triggeredBy: actorEmail,
        });

        const nowIso = new Date().toISOString();
        await saveThemeConfig({
          ...theme,
          cdnConfig: cdnDraft,
          backupConfig: {
            ...backupDraft,
            lastRunAt: nowIso,
            lastIncrementalCursor: nowIso,
          },
          updatedBy: actorEmail,
        });

        onToast('ok', t(`Backup ${backupDraft.mode} tersimpan ke Cloudflare R2 (${uploadedR2.key}).`, `Backup archived to Cloudflare R2 (${uploadedR2.key}).`));
      } else {
        if (!driveAccessToken) {
          throw new Error(t('Hubungkan Google Drive terlebih dahulu.', 'Connect Google Drive first.'));
        }
        const check = validateWorkspaceDomain(driveAccountEmail, cdnDraft);
        if (!check.ok) {
          throw new Error(check.reason);
        }
        const uploaded = await uploadBlobToGoogleDrive({
          accessToken: driveAccessToken,
          fileName: bundle.fileName,
          mimeType: 'application/zip',
          blob: bundle.blob,
          folderId: backupDraft.targetDriveFolderId || cdnDraft.driveFolderId,
          makeReadableForCdn: false,
        });

        await recordBackupJob({
          mode: backupDraft.mode,
          destination: 'google_drive',
          driveFileId: uploaded.fileId,
          driveAccountEmail: driveAccountEmail || undefined,
          fileName: bundle.fileName,
          itemCount: bundle.itemCount,
          byteSize: bundle.blob.size,
          status: 'completed',
          triggeredBy: actorEmail,
        });

        const nowIso = new Date().toISOString();
        await saveThemeConfig({
          ...theme,
          cdnConfig: cdnDraft,
          backupConfig: {
            ...backupDraft,
            lastRunAt: nowIso,
            lastIncrementalCursor: nowIso,
          },
          updatedBy: actorEmail,
        });

        onToast('ok', t(`Backup ${backupDraft.mode} diunggah ke Drive (${driveAccountEmail}).`, `Backup uploaded to Drive (${driveAccountEmail}).`));
      }
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : t('Proses backup gagal.', 'Backup process failed.'));
    } finally {
      setRunningBackup(false);
    }
  };

  const executeEdgeCronSnapshot = async () => {
    setRunningBackup(true);
    try {
      const token = await auth.currentUser?.getIdToken().catch(() => null);
      if (!token) {
        throw new Error(t('Sesi admin diperlukan.', 'Admin session required.'));
      }
      const res = await fetch(`/api/cron-backup?mode=${encodeURIComponent(backupDraft.mode)}&persist=1`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = (await res.json().catch(() => ({}))) as {
        r2Stored?: boolean;
        r2ObjectKey?: string;
        totalItems?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(payload.error || `Edge Cron gagal (${res.status}).`);
      }
      onToast(
        'ok',
        payload.r2Stored && payload.r2ObjectKey
          ? t(`Snapshot Cron Edge ditulis ke R2 (${payload.r2ObjectKey}).`, `Edge Cron snapshot written to R2 (${payload.r2ObjectKey}).`)
          : t(`Snapshot Cron Edge berhasil dibuat (${payload.totalItems ?? 0} dokumen).`, `Edge Cron snapshot completed (${payload.totalItems ?? 0} documents).`)
      );
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : t('Gagal menjalankan Cron Snapshot.', 'Edge Cron failed.'));
    } finally {
      setRunningBackup(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* 1. Multi-MIME Uploader */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="font-serif text-xl font-semibold text-slate-900 dark:text-slate-100">
              {t('Unggah Multimedia & Dokumen (Multi-MIME)', 'Media & Document Uploader (All MIME Types)')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('Mendukung gambar, video, audio, PDF, Office, XML/CSS, dan arsip ZIP via penyedia aktif', 'Supports images, video, audio, PDF, Office docs, XML/CSS & ZIP via active provider')} (
              <span className="font-mono font-semibold text-[var(--school-primary,#4F46E5)]">
                {cdnDraft.activeProvider}
              </span>
              ).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-4">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {t('Judul Berkas (Opsional)', 'Document Title (Optional)')}
            </label>
            <input
              type="text"
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              placeholder={t('Misal: Buku Panduan Akademik 2026', 'e.g., Academic Handbook 2026')}
              className="mt-1 w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="md:col-span-3">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {t('Kategori', 'Category')}
            </label>
            <select
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            >
              <option value="Dokumen Resmi">{t('Dokumen Resmi', 'Official Documents')}</option>
              <option value="Media Belajar">{t('Media Belajar (Audio/Video)', 'Learning Media')}</option>
              <option value="Brosur & Formulir">{t('Brosur & Formulir', 'Brochures & Forms')}</option>
              <option value="Galeri & Banner">{t('Galeri & Banner', 'Gallery & Banners')}</option>
            </select>
          </div>
          <div className="md:col-span-3 flex items-center gap-2 pb-2">
            <input
              id="public-dl-chk"
              type="checkbox"
              checked={isPublicDownload}
              onChange={(e) => setIsPublicDownload(e.target.checked)}
              className="rounded border-slate-300"
            />
            <label htmlFor="public-dl-chk" className="text-xs text-slate-800 dark:text-slate-200">
              {t('Tampilkan di Unduhan Publik', 'Show in Public Downloads')}
            </label>
          </div>
          <div className="md:col-span-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingFile}
              className="w-full py-2.5 px-3 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 hover:opacity-95 cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              {uploadingFile ? t('Mengunggah...', 'Uploading...') : t('Pilih Berkas', 'Upload File')}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="*/*"
              onChange={handleUploadFile}
              className="hidden"
            />
          </div>
        </div>

        {/* Assets Table */}
        <div className="pt-2 overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[11px]">
                <th className="py-2 pr-3">{t('Berkas', 'File')}</th>
                <th className="py-2 pr-3">MIME Type</th>
                <th className="py-2 pr-3">{t('Penyedia CDN', 'CDN Provider')}</th>
                <th className="py-2 pr-3">{t('Publik', 'Public')}</th>
                <th className="py-2 text-right">{t('Aksi', 'Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {mediaAssets.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{m.title}</p>
                    <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs">
                      {m.fileName}
                    </p>
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-slate-500 dark:text-slate-400">
                    {m.mimeType}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[var(--school-primary,#4F46E5)]">
                    {m.provider}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-700 dark:text-slate-300">
                    {m.isPublicDownload ? t('Ya', 'Yes') : t('Internal', 'Private')}
                  </td>
                  <td className="py-2.5 text-right space-x-2">
                    <a
                      href={m.cdnUrl || m.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--school-primary,#4F46E5)] font-semibold hover:underline"
                    >
                      {t('Buka', 'Open')}
                    </a>
                    {(canConfigureCdn ||
                      m.uploadedBy.toLowerCase() === actorEmail.toLowerCase()) && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            title: t('Hapus Berkas Media?', 'Delete Media Asset?'),
                            detail: t(
                              `Hapus "${m.title}" (${m.fileName}) dari katalog?`,
                              `Remove "${m.title}" (${m.fileName}) from the asset catalog?`
                            ),
                            confirmLabel: t('Ya, Hapus Berkas', 'Delete Asset'),
                            onConfirm: async () => {
                              if (m.driveFileId && driveAccessToken) {
                                await deleteDriveFile(driveAccessToken, m.driveFileId).catch(
                                  () => {}
                                );
                              }
                              if (m.r2ObjectKey) {
                                await deleteR2Object(m.r2ObjectKey).catch(() => {});
                              }
                              await deleteMediaAssetRecord(m.id);
                              onToast('ok', t(`Berkas "${m.title}" dihapus.`, `Deleted "${m.title}".`));
                            },
                          })
                        }
                        className="text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                      >
                        {t('Hapus', 'Delete')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {mediaAssets.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500 dark:text-slate-400">
                    {t('Belum ada berkas diunggah.', 'No media files uploaded yet.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Configurable CDN & Google Drive Workspace Gateway (Admin Only) */}
      {canConfigureCdn && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <Cloud className="w-5 h-5 text-[var(--school-primary,#4F46E5)]" />
              <h3 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                {t('Konfigurasi Penyimpanan & CDN Gateway', 'Storage Provider & CDN Gateway')}
              </h3>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {t('Penyedia Utama Aktif', 'Active Storage Provider')}
              </label>
              <select
                value={cdnDraft.activeProvider}
                onChange={(e) =>
                  setCdnDraft({ ...cdnDraft, activeProvider: e.target.value as CdnProvider })
                }
                className="mt-1 w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg font-medium text-slate-900 dark:text-slate-100"
              >
                <option value="firebase">Firebase Storage + Custom CDN URL</option>
                <option value="r2">Cloudflare R2 (Worker Binding · Zero Egress)</option>
                <option value="google_drive">Google Drive API (Workspace / CDN Gateway)</option>
                <option value="cloudinary">Cloudinary (Unsigned Upload + CDN)</option>
                <option value="s3">S3-Compatible Storage (External Presigned / MinIO)</option>
              </select>
            </div>

            {cdnDraft.activeProvider === 'r2' && (
              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-300 space-y-1">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Cloudflare R2 Native Worker Binding (<code className="font-mono">WIYATAX_R2</code>)
                </p>
                <p className="text-[11px] leading-relaxed">
                  {t(
                    'Unggahan dialirkan aman via POST /api/r2-storage menggunakan token staf dan disajikan via /api/cdn-gateway?r2Key=... atau URL publik R2 Anda.',
                    'Uploads stream securely through POST /api/r2-storage using staff Bearer tokens and serve via /api/cdn-gateway?r2Key=... or your custom R2 CDN domain.'
                  )}
                </p>
              </div>
            )}

            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {t('URL Base CDN Kustom (Opsional)', 'Custom CDN Base URL (Optional)')}
              </label>
              <input
                type="text"
                value={cdnDraft.customCdnBaseUrl}
                onChange={(e) => setCdnDraft({ ...cdnDraft, customCdnBaseUrl: e.target.value })}
                placeholder="https://cdn.wiyataxlms.dev"
                className="mt-1 w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            {cdnDraft.activeProvider === 'cloudinary' && (
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Cloud Name"
                  value={cdnDraft.cloudinaryCloudName}
                  onChange={(e) =>
                    setCdnDraft({ ...cdnDraft, cloudinaryCloudName: e.target.value })
                  }
                  className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  placeholder="Unsigned Upload Preset"
                  value={cdnDraft.cloudinaryUploadPreset}
                  onChange={(e) =>
                    setCdnDraft({ ...cdnDraft, cloudinaryUploadPreset: e.target.value })
                  }
                  className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            )}

            {cdnDraft.activeProvider === 's3' && (
              <div className="space-y-2">
                <input
                  type="text"
                  placeholder="S3 Endpoint URL (https://...)"
                  value={cdnDraft.s3Endpoint}
                  onChange={(e) => setCdnDraft({ ...cdnDraft, s3Endpoint: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Bucket Name"
                    value={cdnDraft.s3Bucket}
                    onChange={(e) => setCdnDraft({ ...cdnDraft, s3Bucket: e.target.value })}
                    className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    placeholder="Public CDN URL"
                    value={cdnDraft.s3PublicBaseUrl}
                    onChange={(e) => setCdnDraft({ ...cdnDraft, s3PublicBaseUrl: e.target.value })}
                    className="px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            )}

            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cdnDraft.workspaceDomainOnly}
                  onChange={(e) =>
                    setCdnDraft({ ...cdnDraft, workspaceDomainOnly: e.target.checked })
                  }
                  className="mt-0.5"
                />
                <span>
                  <strong>
                    {t(
                      'Batasi Google Drive ke Domain Workspace Institusi',
                      'Restrict Google Drive to Institution Domain'
                    )}
                  </strong>{' '}
                  (<code className="font-mono">@{cdnDraft.allowedWorkspaceDomain || 'wiyataxlms.dev'}</code>)
                </span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cdnDraft.gatewayEnabled}
                  onChange={(e) => setCdnDraft({ ...cdnDraft, gatewayEnabled: e.target.checked })}
                  className="mt-0.5"
                />
                <span>
                  {t(
                    'Aktifkan proxy /api/cdn-gateway untuk caching aset di Edge.',
                    'Enable /api/cdn-gateway edge proxy for asset caching.'
                  )}
                </span>
              </label>
            </div>

            <button
              type="button"
              onClick={handleSaveCdnBackupConfig}
              disabled={savingConfig}
              className="w-full py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-xs font-semibold rounded-lg hover:opacity-95 cursor-pointer"
            >
              {savingConfig
                ? t('Menyimpan...', 'Saving...')
                : t('Simpan Pengaturan CDN & Backup', 'Save CDN & Backup Config')}
            </button>
          </div>

          {/* Google Drive OAuth & 5-Mode Backup Console */}
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <HardDrive className="w-5 h-5 text-[var(--school-accent,#0284C7)]" />
              <h3 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                {t('Google Drive & Backup Terjadwal (5 Mode)', 'Google Drive & 5-Mode Backups')}
              </h3>
            </div>

            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg space-y-3">
              {driveAccessToken ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {t('Google Drive Terhubung', 'Google Drive Connected')}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {driveAccountEmail}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      clearDriveSessionToken();
                      onDriveSessionChange(null, null);
                    }}
                    className="px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded text-[11px] cursor-pointer"
                  >
                    {t('Putuskan Sesi', 'Disconnect')}
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {t(
                      'Hubungkan akun Google atau Workspace untuk menyimpan file media dan arsip backup.',
                      'Connect a Google or Workspace account to store media files and ZIP backup archives.'
                    )}
                  </p>
                  <button
                    type="button"
                    disabled={connectingDrive}
                    onClick={() => handleConnectDrive(cdnDraft.workspaceDomainOnly)}
                    className="gsi-material-button inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-900 hover:bg-slate-50 cursor-pointer"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 48 48" aria-hidden="true">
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
                    <span>
                      {connectingDrive
                        ? t('Menghubungkan...', 'Connecting...')
                        : 'Sign in with Google (Drive API)'}
                    </span>
                  </button>
                </div>
              )}

              {driveAccessToken && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                  <div className="flex gap-2">
                    <select
                      value={cdnDraft.driveFolderId}
                      onChange={(e) => {
                        setCdnDraft({ ...cdnDraft, driveFolderId: e.target.value });
                        setBackupDraft({ ...backupDraft, targetDriveFolderId: e.target.value });
                      }}
                      className="flex-1 px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    >
                      <option value="">{t('Folder Root Google Drive', 'My Drive Root Folder')}</option>
                      {driveFolders.map((f) => (
                        <option key={f.id} value={f.id}>
                          Folder: {f.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => void loadFolders(driveAccessToken)}
                      className="p-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder={t('Buat folder baru di Drive...', 'New Drive folder name...')}
                      className="flex-1 px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={handleCreateFolder}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-lg font-medium cursor-pointer"
                    >
                      <FolderPlus className="w-3.5 h-3.5 text-[var(--school-primary,#4F46E5)]" />
                      {t('Buat', 'Create')}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 5-Mode Backup Selector */}
            <div className="space-y-2.5 text-xs">
              <label className="font-semibold text-slate-600 dark:text-slate-300">
                {t('Pilih Mode Backup (5 Pilihan)', 'Select Backup Mode (5 Options)')}
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {backupModes.map((m) => (
                  <label
                    key={m.id}
                    className={`flex items-start gap-2.5 p-2.5 border rounded-lg cursor-pointer ${
                      backupDraft.mode === m.id
                        ? 'bg-slate-50 dark:bg-slate-800 border-[var(--school-primary,#4F46E5)]'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <input
                      type="radio"
                      name="backup-mode"
                      checked={backupDraft.mode === m.id}
                      onChange={() => setBackupDraft({ ...backupDraft, mode: m.id })}
                      className="mt-0.5"
                    />
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{m.label}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{m.desc}</p>
                    </div>
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <select
                  value={backupDraft.schedule}
                  onChange={(e) =>
                    setBackupDraft({
                      ...backupDraft,
                      schedule: e.target.value as 'manual' | 'daily' | 'weekly',
                    })
                  }
                  className="px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                >
                  <option value="manual">{t('Jadwal: Manual', 'Schedule: Manual')}</option>
                  <option value="daily">{t('Cron: Harian (02:00 UTC)', 'Cron: Daily (02:00 UTC)')}</option>
                  <option value="weekly">{t('Cron: Mingguan', 'Cron: Weekly')}</option>
                </select>
                <label className="flex items-center gap-2 px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={backupDraft.enabled}
                    onChange={(e) => setBackupDraft({ ...backupDraft, enabled: e.target.checked })}
                  />
                  <span>{t('Aktifkan Cron Otomatis', 'Enable Auto Cron')}</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={runningBackup}
                  onClick={() =>
                    setConfirmAction({
                      title: t(`Unggah Backup (${backupDraft.mode}) ke Drive?`, `Upload Backup (${backupDraft.mode}) to Drive?`),
                      detail: t(
                        `Sistem akan membuat arsip ZIP untuk mode "${backupDraft.mode}" ke akun ${driveAccountEmail || '(belum terhubung)'}.`,
                        `Create and upload a ZIP archive (${backupDraft.mode}) to ${driveAccountEmail || '(not connected)'}.`
                      ),
                      confirmLabel: t('Ya, Unggah Backup ke Drive', 'Upload to Drive'),
                      onConfirm: async () => {
                        await executeBackup('google_drive');
                      },
                    })
                  }
                  className="py-2.5 px-3 bg-[var(--school-primary,#4F46E5)] text-white font-semibold rounded-lg hover:opacity-95 cursor-pointer"
                >
                  {runningBackup
                    ? t('Memproses...', 'Processing...')
                    : t('Cadangkan ke Google Drive', 'Backup to Google Drive')}
                </button>
                <button
                  type="button"
                  disabled={runningBackup}
                  onClick={() => void executeBackup('cloudflare_r2')}
                  className="py-2.5 px-3 bg-slate-900 dark:bg-slate-800 text-white font-semibold rounded-lg border border-slate-700 hover:bg-slate-800 cursor-pointer"
                >
                  {runningBackup
                    ? t('Memproses...', 'Processing...')
                    : t('Cadangkan ZIP ke Cloudflare R2', 'Backup ZIP to Cloudflare R2')}
                </button>
                <button
                  type="button"
                  disabled={runningBackup}
                  onClick={() => void executeBackup('json_download')}
                  className="py-2.5 px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 hover:border-[var(--school-primary,#4F46E5)] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t('Unduh Arsip ZIP Lokal', 'Download Local ZIP')}
                </button>
                <button
                  type="button"
                  disabled={runningBackup}
                  onClick={() => void executeEdgeCronSnapshot()}
                  className="py-2.5 px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 hover:border-[var(--school-accent,#0284C7)] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {t('Uji Snapshot Cron R2', 'Trigger Edge Cron R2')}
                </button>
              </div>
            </div>

            {backupJobs.length > 0 && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                <p className="font-semibold text-slate-600 dark:text-slate-300">
                  {t('Riwayat Backup Terakhir', 'Recent Backup Jobs')}
                </p>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-40 overflow-y-auto">
                  {backupJobs.slice(0, 6).map((job) => (
                    <div key={job.id} className="py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {job.fileName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {job.mode} · {job.destination} · {job.itemCount} items
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            title: t('Hapus Riwayat Backup?', 'Delete Backup Record?'),
                            detail: t(
                              `Hapus catatan backup "${job.fileName}"?`,
                              `Remove backup entry "${job.fileName}"?`
                            ),
                            confirmLabel: t('Hapus Permanen', 'Delete Forever'),
                            onConfirm: async () => {
                              if (job.driveFileId && driveAccessToken) {
                                await deleteDriveFile(driveAccessToken, job.driveFileId).catch(
                                  () => {}
                                );
                              }
                              if (job.r2ObjectKey) {
                                await deleteR2Object(job.r2ObjectKey).catch(() => {});
                              }
                              await deleteBackupJobRecord(job.id);
                              onToast('ok', t('Arsip backup dihapus.', 'Backup job deleted.'));
                            },
                          })
                        }
                        className="p-1 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Confirmation Modal */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="font-serif text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {confirmAction.title}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {confirmAction.detail}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 text-xs font-medium bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-lg cursor-pointer"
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
                className="px-4 py-2 text-xs font-semibold bg-[var(--school-primary,#4F46E5)] text-white rounded-lg cursor-pointer"
              >
                {confirmAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
