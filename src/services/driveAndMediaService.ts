import JSZip from 'jszip';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, storage } from '../firebase.ts';
import type {
  BackupMode,
  CdnConfig,
  CdnProvider,
  GalleryItem,
  HelpArticle,
  MediaAsset,
  Post,
  SchoolEvent,
  SiteSettings,
  ThemeConfig,
} from '../types.ts';

export interface UploadResult {
  url: string;
  cdnUrl: string;
  provider: CdnProvider;
  driveFileId?: string;
  r2ObjectKey?: string;
  workspaceAccountEmail?: string;
}

export interface DriveFileSummary {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
}

export function applyCustomCdnUrl(originalUrl: string, cdnConfig: CdnConfig): string {
  const base = cdnConfig.customCdnBaseUrl.trim().replace(/\/+$/, '');
  if (!base) return originalUrl;
  try {
    const parsed = new URL(originalUrl);
    return `${base}${parsed.pathname}${parsed.search}`;
  } catch {
    return originalUrl;
  }
}

export function validateWorkspaceDomain(
  accountEmail: string | null,
  cdnConfig: CdnConfig
): { ok: boolean; reason?: string } {
  if (!cdnConfig.workspaceDomainOnly) return { ok: true };
  const allowed = (cdnConfig.allowedWorkspaceDomain || 'wiyataxlms.dev')
    .trim()
    .toLowerCase();
  if (!accountEmail) {
    return {
      ok: false,
      reason: `Akun Google Drive belum terhubung. Hubungkan akun @${allowed} terlebih dahulu.`,
    };
  }
  const emailLower = accountEmail.toLowerCase();
  if (!emailLower.endsWith(`@${allowed}`)) {
    return {
      ok: false,
      reason: `Kebijakan pembatasan domain CDN aktif: hanya akun Google Workspace *@${allowed} yang diizinkan (akun aktif saat ini: ${emailLower}).`,
    };
  }
  return { ok: true };
}

export async function listDriveFiles(params: {
  accessToken: string;
  folderId?: string;
  qExtra?: string;
}): Promise<DriveFileSummary[]> {
  const parts = ['trashed = false'];
  if (params.folderId?.trim()) {
    parts.push(`'${params.folderId.trim().replace(/'/g, '')}' in parents`);
  }
  if (params.qExtra) {
    parts.push(params.qExtra);
  }
  const q = encodeURIComponent(parts.join(' and '));
  const fields = encodeURIComponent('files(id,name,mimeType,modifiedTime,size,webViewLink)');
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&orderBy=modifiedTime%20desc&pageSize=25`,
    {
      headers: { Authorization: `Bearer ${params.accessToken}` },
    }
  );
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Gagal membaca daftar berkas Google Drive (${res.status}): ${txt}`);
  }
  const data = (await res.json()) as { files?: DriveFileSummary[] };
  return data.files || [];
}

export async function listDriveFolders(accessToken: string): Promise<DriveFileSummary[]> {
  return listDriveFiles({
    accessToken,
    qExtra: "mimeType = 'application/vnd.google-apps.folder'",
  });
}

export async function createDriveFolder(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<DriveFileSummary> {
  const metadata: Record<string, unknown> = {
    name: name.trim(),
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId?.trim()) {
    metadata.parents = [parentId.trim()];
  }
  const res = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,webViewLink', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(metadata),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Gagal membuat folder di Google Drive (${res.status}): ${txt}`);
  }
  return (await res.json()) as DriveFileSummary;
}

export async function uploadBlobToGoogleDrive(params: {
  accessToken: string;
  fileName: string;
  mimeType: string;
  blob: Blob;
  folderId?: string;
  makeReadableForCdn?: boolean;
  workspaceDomainOnly?: boolean;
  allowedWorkspaceDomain?: string;
}): Promise<{ fileId: string; webViewLink: string; gatewayUrl: string }> {
  const metadata: Record<string, unknown> = {
    name: params.fileName,
    mimeType: params.mimeType || 'application/octet-stream',
  };
  if (params.folderId?.trim()) {
    metadata.parents = [params.folderId.trim()];
  }

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', params.blob, params.fileName);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink,webContentLink',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${params.accessToken}` },
      body: form,
    }
  );
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Unggah ke Google Drive gagal (${res.status}): ${txt}`);
  }

  const uploaded = (await res.json()) as { id: string; webViewLink?: string };

  if (params.makeReadableForCdn) {
    const permBody =
      params.workspaceDomainOnly && params.allowedWorkspaceDomain
        ? {
            role: 'reader',
            type: 'domain',
            domain: params.allowedWorkspaceDomain.trim().toLowerCase(),
          }
        : {
            role: 'reader',
            type: 'anyone',
          };
    await fetch(`https://www.googleapis.com/drive/v3/files/${uploaded.id}/permissions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(permBody),
    }).catch(() => {});
  }

  return {
    fileId: uploaded.id,
    webViewLink:
      uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
    gatewayUrl: `/api/cdn-gateway?driveId=${encodeURIComponent(uploaded.id)}`,
  };
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Gagal menghapus berkas Google Drive (${res.status}): ${txt}`);
  }
}

export async function deleteR2Object(r2Key: string): Promise<void> {
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  if (!token) {
    throw new Error('Autentikasi staff/admin diperlukan untuk menghapus objek R2.');
  }
  const res = await fetch(`/api/r2-storage?key=${encodeURIComponent(r2Key)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const errPayload = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errPayload.error || `Gagal menghapus objek R2 (${res.status}).`);
  }
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export async function uploadBackupToR2(params: {
  fileName: string;
  blob: Blob;
  tenantSlug?: string;
}): Promise<{ key: string; url: string; cdnUrl: string; sizeBytes: number }> {
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  if (!token) {
    throw new Error('Autentikasi admin diperlukan untuk mengunggah backup ke Cloudflare R2.');
  }
  const buf = await params.blob.arrayBuffer();
  const contentBase64 = arrayBufferToBase64(buf);
  const res = await fetch('/api/r2-storage', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      kind: 'backup',
      fileName: params.fileName,
      tenantSlug: params.tenantSlug || 'default',
      contentBase64,
      mimeType: params.blob.type || 'application/zip',
    }),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    key?: string;
    url?: string;
    cdnUrl?: string;
    sizeBytes?: number;
    error?: string;
  };
  if (!res.ok || !payload.key) {
    throw new Error(payload.error || `Unggah backup ke Cloudflare R2 gagal (${res.status}).`);
  }
  return {
    key: payload.key,
    url: payload.url || `/api/cdn-gateway?r2Key=${encodeURIComponent(payload.key)}`,
    cdnUrl: payload.cdnUrl || payload.url || `/api/cdn-gateway?r2Key=${encodeURIComponent(payload.key)}`,
    sizeBytes: payload.sizeBytes || params.blob.size,
  };
}

export async function uploadSchoolMediaFile(params: {
  file: File;
  category: string;
  cdnConfig: CdnConfig;
  driveAccessToken: string | null;
  driveAccountEmail: string | null;
  tenantSlug?: string;
}): Promise<UploadResult> {
  const { file, category, cdnConfig, driveAccessToken, driveAccountEmail, tenantSlug } = params;
  const provider = cdnConfig.activeProvider;
  const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

  if (provider === 'r2') {
    const token = await auth.currentUser?.getIdToken().catch(() => null);
    if (!token) {
      throw new Error('Silakan masuk dengan akun staff/admin sebelum mengunggah ke Cloudflare R2.');
    }
    const formData = new FormData();
    formData.append('file', file);
    formData.append('category', category);
    formData.append('tenantSlug', tenantSlug || 'default');
    const res = await fetch('/api/r2-storage', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      key?: string;
      url?: string;
      cdnUrl?: string;
      error?: string;
    };
    if (!res.ok || !data.key) {
      throw new Error(
        data.error ||
          `Unggah Cloudflare R2 gagal (${res.status}). Pastikan Worker dijalankan via \`npx wrangler dev\` atau sudah dideploy dengan binding WIYATAX_R2.`
      );
    }
    const baseUrl = data.url || `/api/cdn-gateway?r2Key=${encodeURIComponent(data.key)}`;
    const resolvedCdn = data.cdnUrl || baseUrl;
    return {
      url: baseUrl,
      cdnUrl: cdnConfig.customCdnBaseUrl ? applyCustomCdnUrl(resolvedCdn, cdnConfig) : resolvedCdn,
      provider: 'r2',
      r2ObjectKey: data.key,
    };
  }

  if (provider === 'google_drive') {
    const domainCheck = validateWorkspaceDomain(driveAccountEmail, cdnConfig);
    if (!domainCheck.ok || !driveAccessToken) {
      throw new Error(domainCheck.reason || 'Silakan hubungkan akun Google Drive terlebih dahulu.');
    }
    const driveRes = await uploadBlobToGoogleDrive({
      accessToken: driveAccessToken,
      fileName: safeName,
      mimeType: file.type || 'application/octet-stream',
      blob: file,
      folderId: cdnConfig.driveFolderId,
      makeReadableForCdn: true,
      workspaceDomainOnly: cdnConfig.workspaceDomainOnly,
      allowedWorkspaceDomain: cdnConfig.allowedWorkspaceDomain,
    });

    const cdnUrl = cdnConfig.gatewayEnabled
      ? driveRes.gatewayUrl
      : cdnConfig.customCdnBaseUrl
      ? applyCustomCdnUrl(driveRes.gatewayUrl, cdnConfig)
      : driveRes.webViewLink;

    return {
      url: driveRes.webViewLink,
      cdnUrl,
      provider: 'google_drive',
      driveFileId: driveRes.fileId,
      workspaceAccountEmail: driveAccountEmail || undefined,
    };
  }

  if (provider === 'cloudinary') {
    const cloudName = cdnConfig.cloudinaryCloudName.trim();
    const preset = cdnConfig.cloudinaryUploadPreset.trim();
    if (!cloudName || !preset) {
      throw new Error('Konfigurasi Cloudinary (Cloud Name & Upload Preset) belum diisi.');
    }
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', preset);
    formData.append('folder', `wiyataxlms/${category.toLowerCase().replace(/\s+/g, '-')}`);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/auto/upload`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Unggah Cloudinary gagal (${res.status}): ${txt}`);
    }
    const data = (await res.json()) as { secure_url?: string };
    const secureUrl = data.secure_url || '';
    return {
      url: secureUrl,
      cdnUrl: applyCustomCdnUrl(secureUrl, cdnConfig),
      provider: 'cloudinary',
    };
  }

  if (provider === 's3') {
    const endpoint = cdnConfig.s3Endpoint.trim().replace(/\/+$/, '');
    const bucket = cdnConfig.s3Bucket.trim();
    if (!endpoint || !bucket) {
      throw new Error('Konfigurasi S3 Endpoint & Bucket belum lengkap.');
    }
    const uploadUrl = `${endpoint}/${encodeURIComponent(bucket)}/${encodeURIComponent(safeName)}`;
    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
      },
      body: file,
    });
    if (!putRes.ok) {
      throw new Error(`Unggah S3 gagal (${putRes.status}). Pastikan CORS/presigned endpoint mengizinkan PUT.`);
    }
    const basePublic = cdnConfig.s3PublicBaseUrl.trim().replace(/\/+$/, '') || `${endpoint}/${bucket}`;
    const finalUrl = `${basePublic}/${safeName}`;
    return {
      url: finalUrl,
      cdnUrl: applyCustomCdnUrl(finalUrl, cdnConfig),
      provider: 's3',
    };
  }

  // Default: Firebase Storage
  const storageRef = ref(storage, `school-media/${category.toLowerCase().replace(/\s+/g, '-')}/${safeName}`);
  await uploadBytes(storageRef, file, {
    contentType: file.type || 'application/octet-stream',
  });
  const downloadUrl = await getDownloadURL(storageRef);
  return {
    url: downloadUrl,
    cdnUrl: applyCustomCdnUrl(downloadUrl, cdnConfig),
    provider: 'firebase',
  };
}

export interface BackupDataBundleInput {
  mode: BackupMode;
  settings: SiteSettings;
  theme: ThemeConfig;
  posts: Post[];
  helpArticles: HelpArticle[];
  gallery: GalleryItem[];
  events: SchoolEvent[];
  mediaAssets: MediaAsset[];
  lastIncrementalCursor?: string;
}

export async function buildBackupZipArchive(input: BackupDataBundleInput): Promise<{
  blob: Blob;
  fileName: string;
  itemCount: number;
  manifest: Record<string, unknown>;
}> {
  const zip = new JSZip();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const cursorDate = input.lastIncrementalCursor ? new Date(input.lastIncrementalCursor) : null;

  let itemCount = 0;

  const isAfterCursor = (d: Date) => !cursorDate || d.getTime() > cursorDate.getTime();

  if (input.mode === 'text_code') {
    zip.file('theme/custom.css', input.theme.customCss || '');
    zip.file('theme/theme.xml', input.theme.themeXml || '');
    zip.file('config/site-settings.json', JSON.stringify(input.settings, null, 2));
    zip.file('config/theme-config.json', JSON.stringify(input.theme, null, 2));
    input.posts.forEach((p) => {
      zip.file(`content/posts/${p.slug || p.id}.${p.format === 'html' ? 'html' : 'txt'}`, p.content);
    });
    itemCount = 4 + input.posts.length;
  } else if (input.mode === 'media') {
    const mediaManifest = {
      generatedAt: new Date().toISOString(),
      mode: 'media',
      gallery: input.gallery,
      mediaAssets: input.mediaAssets,
    };
    zip.file('media/media-catalog.json', JSON.stringify(mediaManifest, null, 2));
    itemCount = input.gallery.length + input.mediaAssets.length;
  } else if (input.mode === 'incremental') {
    const recentPosts = input.posts.filter((p) => isAfterCursor(p.updatedAt));
    const recentHelp = input.helpArticles.filter((h) => isAfterCursor(h.updatedAt));
    const recentGallery = input.gallery.filter((g) => isAfterCursor(g.updatedAt));
    const recentEvents = input.events.filter((e) => isAfterCursor(e.updatedAt));
    const recentMedia = input.mediaAssets.filter((m) => isAfterCursor(m.createdAt));

    const payload = {
      generatedAt: new Date().toISOString(),
      mode: 'incremental',
      sinceCursor: input.lastIncrementalCursor || 'initial',
      posts: recentPosts,
      helpArticles: recentHelp,
      gallery: recentGallery,
      events: recentEvents,
      mediaAssets: recentMedia,
    };
    zip.file('backup-incremental.json', JSON.stringify(payload, null, 2));
    itemCount =
      recentPosts.length +
      recentHelp.length +
      recentGallery.length +
      recentEvents.length +
      recentMedia.length;
  } else if (input.mode === 'partial') {
    const payload = {
      generatedAt: new Date().toISOString(),
      mode: 'partial',
      settings: input.settings,
      posts: input.posts,
      helpArticles: input.helpArticles,
      events: input.events,
    };
    zip.file('backup-partial.json', JSON.stringify(payload, null, 2));
    itemCount = 1 + input.posts.length + input.helpArticles.length + input.events.length;
  } else {
    // full
    zip.file('theme/custom.css', input.theme.customCss || '');
    zip.file('theme/theme.xml', input.theme.themeXml || '');
    const payload = {
      generatedAt: new Date().toISOString(),
      mode: 'full',
      settings: input.settings,
      theme: input.theme,
      posts: input.posts,
      helpArticles: input.helpArticles,
      gallery: input.gallery,
      events: input.events,
      mediaAssets: input.mediaAssets,
    };
    zip.file('backup-full.json', JSON.stringify(payload, null, 2));
    itemCount =
      3 +
      input.posts.length +
      input.helpArticles.length +
      input.gallery.length +
      input.events.length +
      input.mediaAssets.length;
  }

  const manifest = {
    school: input.settings.schoolName,
    npsn: input.settings.npsn,
    mode: input.mode,
    itemCount,
    createdAt: new Date().toISOString(),
  };
  zip.file('MANIFEST.json', JSON.stringify(manifest, null, 2));

  const blob = await zip.generateAsync({ type: 'blob' });
  const fileName = `wiyataxlms-backup-${input.mode}-${stamp}.zip`;
  return { blob, fileName, itemCount, manifest };
}
