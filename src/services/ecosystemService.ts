import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ADMIN_EMAIL, auth, db, handleFirestoreError, OperationType } from '../firebase.ts';
import type {
  AccessCode,
  ApiKeyRecord,
  AuditLog,
  BackupJob,
  DomainRoutingType,
  MediaAsset,
  PortalPass,
  SchoolEvent,
  SiteStats,
  StudentReport,
  SupportTicket,
  TenantDomainRecord,
  TenantResolutionPayload,
  ThemeConfig,
  TicketMessage,
  TicketStatus,
  UptimeCheck,
  UserRole,
  UserRoleAssignment,
  WebhookConfig,
} from '../types.ts';
import { DEFAULT_THEME_CONFIG } from '../utils/themeEngine.ts';
import { sanitizeId } from './firestoreService.ts';

function toDate(val: unknown): Date {
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  if (typeof val === 'string' || typeof val === 'number') {
    const d = new Date(val);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

export async function sha256HexClient(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// --- 5-Role Dynamic RBAC ---

export async function resolveUserRoleByEmail(
  email: string | null | undefined,
  uid: string | null | undefined
): Promise<{ role: UserRole | null; assignment: UserRoleAssignment | null }> {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail) return { role: null, assignment: null };
  if (cleanEmail === ADMIN_EMAIL) {
    return { role: 'admin', assignment: null };
  }

  try {
    const roleSnap = await getDoc(doc(db, 'user_roles', cleanEmail));
    if (roleSnap.exists()) {
      const data = roleSnap.data();
      if (data.status === 'active') {
        const assignment: UserRoleAssignment = {
          id: roleSnap.id,
          email: String(data.email || cleanEmail),
          displayName: String(data.displayName || cleanEmail),
          role: data.role as UserRole,
          status: 'active',
          classGroup: data.classGroup ? String(data.classGroup) : undefined,
          linkedStudentName: data.linkedStudentName ? String(data.linkedStudentName) : undefined,
          notes: data.notes ? String(data.notes) : undefined,
          updatedBy: String(data.updatedBy || ''),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
        return { role: assignment.role, assignment };
      }
      return { role: null, assignment: null };
    }
  } catch {
    // Fall through to legacy admins check
  }

  if (uid) {
    try {
      const legacyAdmin = await getDoc(doc(db, 'admins', uid));
      if (legacyAdmin.exists()) {
        return { role: 'admin', assignment: null };
      }
    } catch {
      // Ignore
    }
  }

  return { role: null, assignment: null };
}

export async function ensurePublicVisitorRole(
  email: string | null | undefined,
  displayName: string | null | undefined
): Promise<{ role: UserRole | null; assignment: UserRoleAssignment | null }> {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail) return { role: null, assignment: null };

  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified || currentUser.email?.toLowerCase() !== cleanEmail) {
    return { role: null, assignment: null };
  }

  const docRef = doc(db, 'user_roles', cleanEmail);
  try {
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      const data = existing.data();
      if (data.status === 'active') {
        const assignment: UserRoleAssignment = {
          id: existing.id,
          email: String(data.email || cleanEmail),
          displayName: String(data.displayName || cleanEmail),
          role: data.role as UserRole,
          status: 'active',
          classGroup: data.classGroup ? String(data.classGroup) : undefined,
          linkedStudentName: data.linkedStudentName ? String(data.linkedStudentName) : undefined,
          notes: data.notes ? String(data.notes) : undefined,
          updatedBy: String(data.updatedBy || ''),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
        return { role: assignment.role, assignment };
      }
      return { role: null, assignment: null };
    }

    const safeName = (displayName || cleanEmail.split('@')[0] || 'Pengunjung')
      .trim()
      .slice(0, 120);
    await setDoc(docRef, {
      email: cleanEmail,
      displayName: safeName,
      role: 'public',
      status: 'active',
      notes: 'Auto-registered Google visitor/applicant',
      updatedBy: cleanEmail,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      role: 'public',
      assignment: {
        id: cleanEmail,
        email: cleanEmail,
        displayName: safeName,
        role: 'public',
        status: 'active',
        updatedBy: cleanEmail,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    };
  } catch {
    return { role: null, assignment: null };
  }
}

export function subscribeUserRoles(
  onData: (rows: UserRoleAssignment[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'user_roles';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const rows: UserRoleAssignment[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          email: String(data.email || d.id),
          displayName: String(data.displayName || ''),
          role: data.role as UserRole,
          status: data.status === 'suspended' ? 'suspended' : 'active',
          classGroup: data.classGroup ? String(data.classGroup) : undefined,
          linkedStudentName: data.linkedStudentName ? String(data.linkedStudentName) : undefined,
          notes: data.notes ? String(data.notes) : undefined,
          updatedBy: String(data.updatedBy || ''),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      rows.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      onData(rows);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveUserRoleAssignment(input: {
  email: string;
  displayName: string;
  role: UserRole;
  status: 'active' | 'suspended';
  classGroup?: string;
  linkedStudentName?: string;
  notes?: string;
  updatedBy: string;
}): Promise<void> {
  const cleanEmail = input.email.trim().toLowerCase();
  const docRef = doc(db, 'user_roles', cleanEmail);
  const path = `user_roles/${cleanEmail}`;
  const existing = await getDoc(docRef);

  const basePayload: Record<string, unknown> = {
    email: cleanEmail,
    displayName: input.displayName.trim().slice(0, 120),
    role: input.role,
    status: input.status,
    updatedBy: input.updatedBy.trim().toLowerCase().slice(0, 160),
    updatedAt: serverTimestamp(),
  };
  if (input.classGroup?.trim()) basePayload.classGroup = input.classGroup.trim().slice(0, 60);
  if (input.linkedStudentName?.trim())
    basePayload.linkedStudentName = input.linkedStudentName.trim().slice(0, 120);
  if (input.notes?.trim()) basePayload.notes = input.notes.trim().slice(0, 300);

  try {
    if (!existing.exists()) {
      basePayload.createdAt = serverTimestamp();
      await setDoc(docRef, basePayload);
    } else {
      await updateDoc(docRef, {
        displayName: basePayload.displayName,
        role: basePayload.role,
        status: basePayload.status,
        classGroup: input.classGroup?.trim().slice(0, 60) || '',
        linkedStudentName: input.linkedStudentName?.trim().slice(0, 120) || '',
        notes: input.notes?.trim().slice(0, 300) || '',
        updatedBy: basePayload.updatedBy,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existing.exists() ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteUserRoleAssignment(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const path = `user_roles/${cleanEmail}`;
  try {
    await deleteDoc(doc(db, 'user_roles', cleanEmail));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Access Codes & Portal Passes (Parent / Student Dual Login) ---

export function subscribeAccessCodes(
  onData: (rows: AccessCode[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'access_codes';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const rows: AccessCode[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          code: String(data.code || d.id),
          role: data.role === 'student' ? 'student' : 'parent',
          studentName: String(data.studentName || ''),
          classGroup: data.classGroup === 'Kelompok B' ? 'Kelompok B' : 'Kelompok A',
          reportId: data.reportId ? String(data.reportId) : undefined,
          active: Boolean(data.active),
          createdBy: String(data.createdBy || ''),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      rows.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      onData(rows);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createAccessCodeRecord(input: {
  code: string;
  role: 'parent' | 'student';
  studentName: string;
  classGroup: 'Kelompok A' | 'Kelompok B';
  reportId?: string;
  createdBy: string;
}): Promise<string> {
  const cleanCode = input.code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const path = `access_codes/${cleanCode}`;
  const payload: Record<string, unknown> = {
    code: cleanCode,
    role: input.role,
    studentName: input.studentName.trim().slice(0, 120),
    classGroup: input.classGroup,
    active: true,
    createdBy: input.createdBy.trim().toLowerCase().slice(0, 160),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.reportId?.trim()) payload.reportId = sanitizeId(input.reportId);

  try {
    await setDoc(doc(db, 'access_codes', cleanCode), payload);
    return cleanCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAccessCodeRecord(code: string): Promise<void> {
  const cleanCode = sanitizeId(code);
  try {
    await deleteDoc(doc(db, 'access_codes', cleanCode));
    await deleteDoc(doc(db, 'portal_passes', cleanCode)).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `access_codes/${cleanCode}`);
  }
}

export async function verifyPortalAccessCode(rawCode: string): Promise<{
  codeDoc: AccessCode | null;
  portalPass: PortalPass | null;
}> {
  const cleanCode = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (cleanCode.length < 8) return { codeDoc: null, portalPass: null };

  const codeSnap = await getDoc(doc(db, 'access_codes', cleanCode));
  if (!codeSnap.exists() || !codeSnap.data().active) {
    return { codeDoc: null, portalPass: null };
  }
  const cData = codeSnap.data();
  const codeDoc: AccessCode = {
    id: codeSnap.id,
    code: String(cData.code || cleanCode),
    role: cData.role === 'student' ? 'student' : 'parent',
    studentName: String(cData.studentName || ''),
    classGroup: cData.classGroup === 'Kelompok B' ? 'Kelompok B' : 'Kelompok A',
    reportId: cData.reportId ? String(cData.reportId) : undefined,
    active: Boolean(cData.active),
    createdBy: String(cData.createdBy || ''),
    createdAt: toDate(cData.createdAt),
    updatedAt: toDate(cData.updatedAt),
  };

  let portalPass: PortalPass | null = null;
  try {
    const passSnap = await getDoc(doc(db, 'portal_passes', cleanCode));
    if (passSnap.exists() && passSnap.data().active) {
      const pData = passSnap.data();
      portalPass = {
        accessCode: String(pData.accessCode || cleanCode),
        role: pData.role === 'student' ? 'student' : 'parent',
        studentName: String(pData.studentName || codeDoc.studentName),
        classGroup: pData.classGroup === 'Kelompok B' ? 'Kelompok B' : 'Kelompok A',
        semester: String(pData.semester || 'Ganjil'),
        academicYear: String(pData.academicYear || '2026/2027'),
        attendance: {
          hadir: Number(pData.attendance?.hadir || 0),
          izin: Number(pData.attendance?.izin || 0),
          sakit: Number(pData.attendance?.sakit || 0),
          alpha: Number(pData.attendance?.alpha || 0),
        },
        assessments: {
          nilaiAgamaBudiPekerti: String(pData.assessments?.nilaiAgamaBudiPekerti || ''),
          jatiDiri: String(pData.assessments?.jatiDiri || ''),
          dasarLiterasiSteam: String(pData.assessments?.dasarLiterasiSteam || ''),
        },
        teacherNotes: String(pData.teacherNotes || ''),
        active: Boolean(pData.active),
        updatedAt: toDate(pData.updatedAt),
      };
    }
  } catch {
    // Optional if report not yet synced
  }

  return { codeDoc, portalPass };
}

// --- Theme, Appearance, CDN & Backup Config ---

export function subscribeThemeConfig(
  onData: (theme: ThemeConfig) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'theme_configs/active';
  return onSnapshot(
    doc(db, 'theme_configs', 'active'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_THEME_CONFIG);
        return;
      }
      const d = snap.data();
      onData({
        heroBadge: String(d.heroBadge || DEFAULT_THEME_CONFIG.heroBadge),
        heroHeadline: String(d.heroHeadline || DEFAULT_THEME_CONFIG.heroHeadline),
        heroSubtitle: String(d.heroSubtitle || DEFAULT_THEME_CONFIG.heroSubtitle),
        heroCtaLabel: String(d.heroCtaLabel || DEFAULT_THEME_CONFIG.heroCtaLabel),
        heroBannerUrl: String(d.heroBannerUrl || DEFAULT_THEME_CONFIG.heroBannerUrl),
        heroBannerCaption: String(d.heroBannerCaption || DEFAULT_THEME_CONFIG.heroBannerCaption),
        primaryColor: String(d.primaryColor || DEFAULT_THEME_CONFIG.primaryColor),
        accentColor: String(d.accentColor || DEFAULT_THEME_CONFIG.accentColor),
        bgColor: String(d.bgColor || DEFAULT_THEME_CONFIG.bgColor),
        surfaceColor: String(d.surfaceColor || DEFAULT_THEME_CONFIG.surfaceColor),
        fontDisplay: String(d.fontDisplay || DEFAULT_THEME_CONFIG.fontDisplay),
        fontBody: String(d.fontBody || DEFAULT_THEME_CONFIG.fontBody),
        layoutOrder:
          Array.isArray(d.layoutOrder) && d.layoutOrder.length > 0
            ? d.layoutOrder
            : DEFAULT_THEME_CONFIG.layoutOrder,
        customCss: String(d.customCss ?? DEFAULT_THEME_CONFIG.customCss),
        themeXml: String(d.themeXml ?? DEFAULT_THEME_CONFIG.themeXml),
        cdnConfig: {
          ...DEFAULT_THEME_CONFIG.cdnConfig,
          ...(typeof d.cdnConfig === 'object' && d.cdnConfig ? d.cdnConfig : {}),
        },
        backupConfig: {
          ...DEFAULT_THEME_CONFIG.backupConfig,
          ...(typeof d.backupConfig === 'object' && d.backupConfig ? d.backupConfig : {}),
        },
        updatedBy: String(d.updatedBy || DEFAULT_THEME_CONFIG.updatedBy),
        updatedAt: toDate(d.updatedAt),
      });
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveThemeConfig(
  input: Omit<ThemeConfig, 'updatedAt'>
): Promise<void> {
  const path = 'theme_configs/active';
  try {
    await setDoc(doc(db, 'theme_configs', 'active'), {
      heroBadge: input.heroBadge.trim().slice(0, 160),
      heroHeadline: input.heroHeadline.trim().slice(0, 220),
      heroSubtitle: input.heroSubtitle.trim().slice(0, 500),
      heroCtaLabel: input.heroCtaLabel.trim().slice(0, 60),
      heroBannerUrl: input.heroBannerUrl.trim().slice(0, 1000),
      heroBannerCaption: input.heroBannerCaption.trim().slice(0, 260),
      primaryColor: /^#[0-9a-fA-F]{6}$/.test(input.primaryColor) ? input.primaryColor : '#4F46E5',
      accentColor: /^#[0-9a-fA-F]{6}$/.test(input.accentColor) ? input.accentColor : '#0284C7',
      bgColor: /^#[0-9a-fA-F]{6}$/.test(input.bgColor) ? input.bgColor : '#F8FAFC',
      surfaceColor: /^#[0-9a-fA-F]{6}$/.test(input.surfaceColor) ? input.surfaceColor : '#FFFFFF',
      fontDisplay: input.fontDisplay.trim().slice(0, 80),
      fontBody: input.fontBody.trim().slice(0, 80),
      layoutOrder: input.layoutOrder.slice(0, 10),
      customCss: input.customCss.slice(0, 20000),
      themeXml: input.themeXml.slice(0, 25000),
      cdnConfig: input.cdnConfig,
      backupConfig: input.backupConfig,
      updatedBy: input.updatedBy.trim().toLowerCase().slice(0, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Media & Document Assets ---

function mapMediaAsset(id: string, data: Record<string, unknown>): MediaAsset {
  return {
    id,
    title: String(data.title || ''),
    fileName: String(data.fileName || ''),
    mimeType: String(data.mimeType || 'application/octet-stream'),
    sizeBytes: Number(data.sizeBytes || 0),
    provider: (data.provider as MediaAsset['provider']) || 'firebase',
    url: String(data.url || ''),
    cdnUrl: data.cdnUrl ? String(data.cdnUrl) : undefined,
    driveFileId: data.driveFileId ? String(data.driveFileId) : undefined,
    r2ObjectKey: data.r2ObjectKey ? String(data.r2ObjectKey) : undefined,
    workspaceAccountEmail: data.workspaceAccountEmail
      ? String(data.workspaceAccountEmail)
      : undefined,
    category: String(data.category || 'Dokumen Sekolah'),
    isPublicDownload: Boolean(data.isPublicDownload),
    uploadedBy: String(data.uploadedBy || ''),
    createdAt: toDate(data.createdAt),
  };
}

export function subscribePublicDownloads(
  onData: (items: MediaAsset[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'media_assets';
  const q = query(collection(db, path), where('isPublicDownload', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => mapMediaAsset(d.id, d.data()));
      rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      onData(rows);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAllMediaAssets(
  onData: (items: MediaAsset[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'media_assets';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const rows = snap.docs.map((d) => mapMediaAsset(d.id, d.data()));
      rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      onData(rows);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveMediaAssetRecord(
  input: Omit<MediaAsset, 'id' | 'createdAt'>
): Promise<string> {
  const docId = `media-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
  const path = `media_assets/${docId}`;
  const payload: Record<string, unknown> = {
    title: input.title.trim().slice(0, 160),
    fileName: input.fileName.trim().slice(0, 220),
    mimeType: input.mimeType.trim().slice(0, 120),
    sizeBytes: Math.max(0, Math.round(input.sizeBytes)),
    provider: input.provider,
    url: input.url.trim().slice(0, 1500),
    category: input.category.trim().slice(0, 60),
    isPublicDownload: Boolean(input.isPublicDownload),
    uploadedBy: input.uploadedBy.trim().toLowerCase().slice(0, 160),
    createdAt: serverTimestamp(),
  };
  if (input.cdnUrl?.trim()) payload.cdnUrl = input.cdnUrl.trim().slice(0, 1500);
  if (input.driveFileId?.trim()) payload.driveFileId = input.driveFileId.trim().slice(0, 200);
  if (input.r2ObjectKey?.trim()) payload.r2ObjectKey = input.r2ObjectKey.trim().slice(0, 240);
  if (input.workspaceAccountEmail?.trim()) {
    payload.workspaceAccountEmail = input.workspaceAccountEmail.trim().toLowerCase().slice(0, 160);
  }

  try {
    await setDoc(doc(db, 'media_assets', docId), payload);
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteMediaAssetRecord(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'media_assets', sanitizeId(id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `media_assets/${id}`);
  }
}

// --- School Calendar Events ---

export function subscribePublishedEvents(
  onData: (items: SchoolEvent[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'school_events';
  const q = query(collection(db, path), where('published', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const rows: SchoolEvent[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title || ''),
          eventDate: String(data.eventDate || ''),
          endDate: data.endDate ? String(data.endDate) : undefined,
          category: data.category,
          location: String(data.location || ''),
          description: String(data.description || ''),
          audience: data.audience,
          published: Boolean(data.published),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      rows.sort((a, b) => a.eventDate.localeCompare(b.eventDate));
      onData(rows);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAllEvents(
  onData: (items: SchoolEvent[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'school_events';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const rows: SchoolEvent[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title || ''),
          eventDate: String(data.eventDate || ''),
          endDate: data.endDate ? String(data.endDate) : undefined,
          category: data.category,
          location: String(data.location || ''),
          description: String(data.description || ''),
          audience: data.audience,
          published: Boolean(data.published),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      rows.sort((a, b) => a.eventDate.localeCompare(b.eventDate));
      onData(rows);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveSchoolEvent(
  input: Omit<SchoolEvent, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const isNew = !input.id;
  const docId = sanitizeId(input.id || `evt-${Date.now()}`);
  const payload: Record<string, unknown> = {
    title: input.title.trim().slice(0, 160),
    eventDate: input.eventDate.trim().slice(0, 24),
    category: input.category,
    location: input.location.trim().slice(0, 140),
    description: input.description.trim().slice(0, 600),
    audience: input.audience,
    published: Boolean(input.published),
    updatedAt: serverTimestamp(),
  };
  if (input.endDate?.trim()) payload.endDate = input.endDate.trim().slice(0, 24);

  try {
    if (isNew) {
      payload.createdAt = serverTimestamp();
      await setDoc(doc(db, 'school_events', docId), payload);
    } else {
      await updateDoc(doc(db, 'school_events', docId), payload);
    }
    return docId;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `school_events/${docId}`);
  }
}

export async function deleteSchoolEvent(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'school_events', sanitizeId(id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `school_events/${id}`);
  }
}

// --- Student Progress Reports & Portal Passes ---

function mapStudentReport(id: string, data: Record<string, unknown>): StudentReport {
  const att = (data.attendance as Record<string, unknown>) || {};
  const ass = (data.assessments as Record<string, unknown>) || {};
  return {
    id,
    studentName: String(data.studentName || ''),
    classGroup: data.classGroup === 'Kelompok B' ? 'Kelompok B' : 'Kelompok A',
    semester: String(data.semester || 'Semester 1'),
    academicYear: String(data.academicYear || '2026/2027'),
    parentEmails: Array.isArray(data.parentEmails) ? data.parentEmails.map(String) : [],
    studentEmail: data.studentEmail ? String(data.studentEmail) : undefined,
    accessCode: data.accessCode ? String(data.accessCode) : undefined,
    attendance: {
      hadir: Number(att.hadir || 0),
      izin: Number(att.izin || 0),
      sakit: Number(att.sakit || 0),
      alpha: Number(att.alpha || 0),
    },
    assessments: {
      nilaiAgamaBudiPekerti: String(ass.nilaiAgamaBudiPekerti || ''),
      jatiDiri: String(ass.jatiDiri || ''),
      dasarLiterasiSteam: String(ass.dasarLiterasiSteam || ''),
    },
    teacherNotes: String(data.teacherNotes || ''),
    updatedBy: String(data.updatedBy || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export function subscribeAllStudentReports(
  onData: (rows: StudentReport[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'student_reports';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const rows = snap.docs.map((d) => mapStudentReport(d.id, d.data()));
      rows.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      onData(rows);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeReportsForParentEmail(
  email: string,
  onData: (rows: StudentReport[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const cleanEmail = email.trim().toLowerCase();
  const path = 'student_reports';
  const q = query(collection(db, path), where('parentEmails', 'array-contains', cleanEmail));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => mapStudentReport(d.id, d.data()));
      onData(rows);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeReportsForStudentEmail(
  email: string,
  onData: (rows: StudentReport[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const cleanEmail = email.trim().toLowerCase();
  const path = 'student_reports';
  const q = query(collection(db, path), where('studentEmail', '==', cleanEmail));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => mapStudentReport(d.id, d.data()));
      onData(rows);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveStudentReport(
  input: Omit<StudentReport, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const isNew = !input.id;
  const docId = sanitizeId(input.id || `rep-${Date.now()}`);
  const cleanAccessCode = input.accessCode
    ? input.accessCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 32)
    : '';
  const cleanParentEmails = input.parentEmails
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 4);

  const payload: Record<string, unknown> = {
    studentName: input.studentName.trim().slice(0, 120),
    classGroup: input.classGroup,
    semester: input.semester.trim().slice(0, 40),
    academicYear: input.academicYear.trim().slice(0, 40),
    parentEmails: cleanParentEmails,
    attendance: input.attendance,
    assessments: input.assessments,
    teacherNotes: input.teacherNotes.trim().slice(0, 1500),
    updatedBy: input.updatedBy.trim().toLowerCase().slice(0, 160),
    updatedAt: serverTimestamp(),
  };
  if (input.studentEmail?.trim()) {
    payload.studentEmail = input.studentEmail.trim().toLowerCase().slice(0, 160);
  }
  if (cleanAccessCode.length >= 8) {
    payload.accessCode = cleanAccessCode;
  }

  try {
    if (isNew) {
      payload.createdAt = serverTimestamp();
      await setDoc(doc(db, 'student_reports', docId), payload);
    } else {
      await updateDoc(doc(db, 'student_reports', docId), payload);
    }

    if (cleanAccessCode.length >= 8) {
      await setDoc(doc(db, 'portal_passes', cleanAccessCode), {
        accessCode: cleanAccessCode,
        role: 'parent',
        studentName: payload.studentName,
        classGroup: payload.classGroup,
        semester: payload.semester,
        academicYear: payload.academicYear,
        attendance: payload.attendance,
        assessments: payload.assessments,
        teacherNotes: payload.teacherNotes,
        active: true,
        updatedAt: serverTimestamp(),
      });
    }

    return docId;
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      `student_reports/${docId}`
    );
  }
}

export async function deleteStudentReport(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'student_reports', sanitizeId(id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `student_reports/${id}`);
  }
}

// --- Support Tickets ---

function mapTicket(id: string, data: Record<string, unknown>): SupportTicket {
  return {
    id,
    ticketCode: String(data.ticketCode || id),
    requesterName: String(data.requesterName || ''),
    requesterContact: String(data.requesterContact || ''),
    requesterEmail: data.requesterEmail ? String(data.requesterEmail) : undefined,
    category: data.category as SupportTicket['category'],
    subject: String(data.subject || ''),
    status: (data.status as TicketStatus) || 'open',
    messages: Array.isArray(data.messages) ? (data.messages as TicketMessage[]) : [],
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export function subscribeAllSupportTickets(
  onData: (rows: SupportTicket[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'support_tickets';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const rows = snap.docs.map((d) => mapTicket(d.id, d.data()));
      rows.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      onData(rows);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createSupportTicket(input: {
  requesterName: string;
  requesterContact: string;
  requesterEmail?: string;
  category: SupportTicket['category'];
  subject: string;
  initialMessage: string;
}): Promise<string> {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  const ticketCode = `TKT-${new Date().getFullYear()}-${rand}`;
  const payload: Record<string, unknown> = {
    ticketCode,
    requesterName: input.requesterName.trim().slice(0, 120),
    requesterContact: input.requesterContact.trim().slice(0, 160),
    category: input.category,
    subject: input.subject.trim().slice(0, 180),
    status: 'open',
    messages: [
      {
        sender: input.requesterName.trim().slice(0, 100),
        role: 'visitor',
        text: input.initialMessage.trim().slice(0, 1500),
        sentAt: new Date().toISOString(),
      },
    ],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.requesterEmail?.trim()) {
    payload.requesterEmail = input.requesterEmail.trim().toLowerCase().slice(0, 160);
  }

  try {
    await setDoc(doc(db, 'support_tickets', ticketCode), payload);
    return ticketCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `support_tickets/${ticketCode}`);
  }
}

export async function lookupSupportTicketByCode(ticketCode: string): Promise<SupportTicket | null> {
  const cleanCode = ticketCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (cleanCode.length < 10) return null;
  try {
    const snap = await getDoc(doc(db, 'support_tickets', cleanCode));
    if (!snap.exists()) return null;
    return mapTicket(snap.id, snap.data());
  } catch {
    return null;
  }
}

export async function replySupportTicket(params: {
  ticketId: string;
  existingMessages: TicketMessage[];
  senderName: string;
  senderRole: 'staff' | 'teacher' | 'admin';
  replyText: string;
  newStatus: TicketStatus;
}): Promise<void> {
  const nextMessages: TicketMessage[] = [
    ...params.existingMessages.slice(-28),
    {
      sender: params.senderName.trim().slice(0, 100),
      role: params.senderRole,
      text: params.replyText.trim().slice(0, 1500),
      sentAt: new Date().toISOString(),
    },
  ];
  try {
    await updateDoc(doc(db, 'support_tickets', sanitizeId(params.ticketId)), {
      status: params.newStatus,
      messages: nextMessages,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `support_tickets/${params.ticketId}`);
  }
}

// --- Public API Keys & Webhooks ---

export function subscribeApiKeys(
  onData: (rows: ApiKeyRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'api_keys';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const rows: ApiKeyRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          label: String(data.label || ''),
          keyPrefix: String(data.keyPrefix || ''),
          keyHash: String(data.keyHash || ''),
          permissions: Array.isArray(data.permissions) ? data.permissions.map(String) : ['read'],
          rateLimitPerMin: Number(data.rateLimitPerMin || 120),
          active: Boolean(data.active),
          usageCount: Number(data.usageCount || 0),
          createdBy: String(data.createdBy || ''),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      onData(rows);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function generateApiKeyRecord(input: {
  label: string;
  permissions: string[];
  rateLimitPerMin: number;
  createdBy: string;
}): Promise<{ id: string; rawKey: string }> {
  const randomBytes = new Uint8Array(18);
  crypto.getRandomValues(randomBytes);
  const secretPart = Array.from(randomBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const rawKey = `wx_live_${secretPart}`;
  const keyHash = await sha256HexClient(rawKey);
  const keyPrefix = rawKey.slice(0, 14);
  const docId = `key-${Date.now()}`;

  try {
    await setDoc(doc(db, 'api_keys', docId), {
      label: input.label.trim().slice(0, 100),
      keyPrefix,
      keyHash,
      permissions: input.permissions.slice(0, 10),
      rateLimitPerMin: Math.max(1, Math.min(5000, Math.round(input.rateLimitPerMin))),
      active: true,
      usageCount: 0,
      createdBy: input.createdBy.trim().toLowerCase().slice(0, 160),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'api_key_hashes', keyHash), {
      keyHash,
      keyPrefix,
      permissions: input.permissions.slice(0, 10),
      rateLimitPerMin: Math.max(1, Math.min(5000, Math.round(input.rateLimitPerMin))),
      active: true,
      updatedAt: serverTimestamp(),
    });
    return { id: docId, rawKey };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `api_keys/${docId}`);
  }
}

export async function deleteApiKeyRecord(record: ApiKeyRecord): Promise<void> {
  try {
    await deleteDoc(doc(db, 'api_keys', record.id));
    await deleteDoc(doc(db, 'api_key_hashes', record.keyHash)).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `api_keys/${record.id}`);
  }
}

export function subscribeWebhooks(
  onData: (rows: WebhookConfig[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'webhooks';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const rows: WebhookConfig[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || ''),
          targetUrl: String(data.targetUrl || ''),
          events: Array.isArray(data.events) ? data.events.map(String) : ['post.published'],
          active: Boolean(data.active),
          deliveryCount: Number(data.deliveryCount || 0),
          lastStatus: data.lastStatus ? String(data.lastStatus) : undefined,
          lastTriggeredAt: data.lastTriggeredAt ? String(data.lastTriggeredAt) : undefined,
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      onData(rows);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveWebhookConfig(input: {
  name: string;
  targetUrl: string;
  events: string[];
  active: boolean;
}): Promise<string> {
  const docId = `wh-${Date.now()}`;
  try {
    await setDoc(doc(db, 'webhooks', docId), {
      name: input.name.trim().slice(0, 100),
      targetUrl: input.targetUrl.trim().slice(0, 500),
      events: input.events.slice(0, 10),
      active: Boolean(input.active),
      deliveryCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `webhooks/${docId}`);
  }
}

export async function deleteWebhookConfig(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'webhooks', sanitizeId(id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `webhooks/${id}`);
  }
}

export async function triggerWebhookDelivery(
  webhook: WebhookConfig,
  event: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; statusText: string }> {
  let statusText = '200 OK';
  let ok = false;
  try {
    const res = await fetch(webhook.targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Wiyatax-Event': event,
      },
      body: JSON.stringify({
        event,
        platform: 'WiyataxLMS',
        timestamp: new Date().toISOString(),
        payload,
      }),
    });
    ok = res.ok;
    statusText = `${res.status} ${res.statusText || (res.ok ? 'OK' : 'Error')}`;
  } catch {
    statusText = 'CORS / Network';
  }

  await updateDoc(doc(db, 'webhooks', webhook.id), {
    deliveryCount: webhook.deliveryCount + 1,
    lastStatus: statusText.slice(0, 60),
    lastTriggeredAt: new Date().toISOString(),
    updatedAt: serverTimestamp(),
  }).catch(() => {});

  return { ok, statusText };
}

// --- Real Visitor Counter ---

export function subscribeSiteStats(
  onData: (stats: SiteStats) => void
): () => void {
  return onSnapshot(
    doc(db, 'site_stats', 'global'),
    (snap) => {
      if (!snap.exists()) {
        onData({
          totalVisits: 1,
          todayVisits: 1,
          lastDate: new Date().toISOString().slice(0, 10),
          updatedAt: new Date(),
        });
        return;
      }
      const d = snap.data();
      onData({
        totalVisits: Number(d.totalVisits || 1),
        todayVisits: Number(d.todayVisits || 1),
        lastDate: String(d.lastDate || new Date().toISOString().slice(0, 10)),
        updatedAt: toDate(d.updatedAt),
      });
    },
    () => {
      // Silent fallback for stats
    }
  );
}

export async function recordSiteVisitOnce(): Promise<void> {
  if (typeof window === 'undefined') return;
  const sessionKey = 'wiyatax_visit_recorded_v1';
  try {
    if (window.sessionStorage.getItem(sessionKey)) return;
    window.sessionStorage.setItem(sessionKey, '1');
  } catch {
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const statsRef = doc(db, 'site_stats', 'global');
  try {
    const snap = await getDoc(statsRef);
    if (!snap.exists()) {
      await setDoc(statsRef, {
        totalVisits: 1,
        todayVisits: 1,
        lastDate: today,
        updatedAt: serverTimestamp(),
      });
    } else {
      const d = snap.data();
      const prevTotal = Number(d.totalVisits || 0);
      const prevToday = Number(d.todayVisits || 0);
      const sameDay = String(d.lastDate || '') === today;
      await updateDoc(statsRef, {
        totalVisits: prevTotal + 1,
        todayVisits: sameDay ? prevToday + 1 : 1,
        lastDate: today,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-blocking telemetry
  }
}

// --- Uptime Checks, Audit Logs & Backup Jobs ---

export function subscribeUptimeChecks(
  onData: (rows: UptimeCheck[]) => void
): () => void {
  const q = query(collection(db, 'uptime_checks'), orderBy('createdAt', 'desc'), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            endpoint: String(data.endpoint || ''),
            status: (data.status as UptimeCheck['status']) || 'up',
            statusCode: Number(data.statusCode || 200),
            latencyMs: Number(data.latencyMs || 0),
            checkedBy: String(data.checkedBy || ''),
            createdAt: toDate(data.createdAt),
          };
        })
      );
    },
    () => {}
  );
}

export async function recordUptimeProbe(input: Omit<UptimeCheck, 'id' | 'createdAt'>): Promise<void> {
  const docId = `up-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
  await setDoc(doc(db, 'uptime_checks', docId), {
    endpoint: input.endpoint.slice(0, 160),
    status: input.status,
    statusCode: input.statusCode,
    latencyMs: input.latencyMs,
    checkedBy: input.checkedBy.slice(0, 160),
    createdAt: serverTimestamp(),
  }).catch(() => {});
}

export function subscribeAuditLogs(
  onData: (rows: AuditLog[]) => void
): () => void {
  const q = query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            actorEmail: String(data.actorEmail || ''),
            actorRole: (data.actorRole as AuditLog['actorRole']) || 'admin',
            action: String(data.action || ''),
            targetCollection: String(data.targetCollection || ''),
            targetId: String(data.targetId || ''),
            summary: String(data.summary || ''),
            createdAt: toDate(data.createdAt),
          };
        })
      );
    },
    () => {}
  );
}

export async function writeAuditLog(input: {
  actorEmail: string;
  actorRole: 'admin' | 'teacher' | 'staff';
  action: string;
  targetCollection: string;
  targetId: string;
  summary: string;
}): Promise<void> {
  const docId = `log-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
  await setDoc(doc(db, 'audit_logs', docId), {
    actorEmail: input.actorEmail.trim().toLowerCase().slice(0, 160),
    actorRole: input.actorRole,
    action: input.action.trim().slice(0, 100),
    targetCollection: input.targetCollection.trim().slice(0, 80),
    targetId: input.targetId.trim().slice(0, 140),
    summary: input.summary.trim().slice(0, 400),
    createdAt: serverTimestamp(),
  }).catch(() => {});
}

export function subscribeBackupJobs(
  onData: (rows: BackupJob[]) => void
): () => void {
  const q = query(collection(db, 'backup_jobs'), orderBy('createdAt', 'desc'), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            mode: data.mode as BackupJob['mode'],
            destination: data.destination as BackupJob['destination'],
            driveFileId: data.driveFileId ? String(data.driveFileId) : undefined,
            driveAccountEmail: data.driveAccountEmail ? String(data.driveAccountEmail) : undefined,
            r2ObjectKey: data.r2ObjectKey ? String(data.r2ObjectKey) : undefined,
            fileName: String(data.fileName || ''),
            itemCount: Number(data.itemCount || 0),
            byteSize: Number(data.byteSize || 0),
            status: data.status as BackupJob['status'],
            triggeredBy: String(data.triggeredBy || ''),
            createdAt: toDate(data.createdAt),
          };
        })
      );
    },
    () => {}
  );
}

export async function recordBackupJob(input: Omit<BackupJob, 'id' | 'createdAt'>): Promise<string> {
  const docId = `bkp-${Date.now()}`;
  const payload: Record<string, unknown> = {
    mode: input.mode,
    destination: input.destination,
    fileName: input.fileName.slice(0, 220),
    itemCount: Math.max(0, Math.round(input.itemCount)),
    byteSize: Math.max(0, Math.round(input.byteSize)),
    status: input.status,
    triggeredBy: input.triggeredBy.trim().toLowerCase().slice(0, 160),
    createdAt: serverTimestamp(),
  };
  if (input.driveFileId?.trim()) payload.driveFileId = input.driveFileId.trim().slice(0, 200);
  if (input.driveAccountEmail?.trim()) {
    payload.driveAccountEmail = input.driveAccountEmail.trim().toLowerCase().slice(0, 160);
  }
  if (input.r2ObjectKey?.trim()) payload.r2ObjectKey = input.r2ObjectKey.trim().slice(0, 240);
  await setDoc(doc(db, 'backup_jobs', docId), payload);
  return docId;
}

export async function deleteBackupJobRecord(jobId: string): Promise<void> {
  await deleteDoc(doc(db, 'backup_jobs', sanitizeId(jobId)));
}

// --- Multi-Tenant SaaS Subdomains & Custom School Domains ---

export function sanitizeHostnameId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split(':')[0]
    .replace(/[^a-z0-9.-]/g, '')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 190);
}

export function subscribeTenantDomains(
  onData: (rows: TenantDomainRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'tenant_domains';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const rows: TenantDomainRecord[] = snap.docs.map((d) => {
        const data = d.data();
        const presetRaw = String(data.presetId || 'k12');
        const presetId: TenantDomainRecord['presetId'] =
          presetRaw === 'university' || presetRaw === 'preschool' ? presetRaw : 'k12';
        return {
          id: d.id,
          hostname: String(data.hostname || d.id),
          domainType: (data.domainType === 'custom_domain'
            ? 'custom_domain'
            : 'system_subdomain') as DomainRoutingType,
          rootDomain: data.rootDomain ? String(data.rootDomain) : undefined,
          subdomainLabel: data.subdomainLabel ? String(data.subdomainLabel) : undefined,
          tenantSlug: String(data.tenantSlug || 'default'),
          presetId,
          institutionName: String(data.institutionName || ''),
          deployMode: data.deployMode === 'self_hosted' ? 'self_hosted' : 'saas',
          verificationStatus: data.verificationStatus === 'active' ? 'active' : 'pending_dns',
          verificationToken: String(data.verificationToken || ''),
          ownerEmail: String(data.ownerEmail || ''),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      rows.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      onData(rows);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveTenantDomainRecord(input: {
  hostname: string;
  domainType: DomainRoutingType;
  rootDomain?: string;
  subdomainLabel?: string;
  tenantSlug: string;
  presetId: 'k12' | 'university' | 'preschool';
  institutionName: string;
  deployMode: 'saas' | 'self_hosted';
  verificationStatus: 'pending_dns' | 'active';
  verificationToken: string;
  ownerEmail: string;
}): Promise<string> {
  const cleanHost = sanitizeHostnameId(input.hostname);
  if (cleanHost.length < 4 || !cleanHost.includes('.')) {
    throw new Error('Hostname harus berupa domain atau subdomain yang valid (contoh: sekolah.wiyataxlms.cloud).');
  }
  const path = `tenant_domains/${cleanHost}`;
  const docRef = doc(db, 'tenant_domains', cleanHost);
  const existing = await getDoc(docRef);
  const cleanSlug =
    input.tenantSlug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'campus';

  const basePayload: Record<string, unknown> = {
    hostname: cleanHost,
    domainType: input.domainType,
    tenantSlug: cleanSlug,
    presetId: input.presetId,
    institutionName: input.institutionName.trim().slice(0, 140),
    deployMode: input.deployMode,
    verificationStatus: input.verificationStatus,
    verificationToken: input.verificationToken.trim().slice(0, 80),
    ownerEmail: input.ownerEmail.trim().toLowerCase().slice(0, 160),
    updatedAt: serverTimestamp(),
  };
  if (input.rootDomain?.trim()) basePayload.rootDomain = input.rootDomain.trim().toLowerCase().slice(0, 120);
  if (input.subdomainLabel?.trim()) basePayload.subdomainLabel = input.subdomainLabel.trim().toLowerCase().slice(0, 64);

  try {
    if (!existing.exists()) {
      basePayload.createdAt = serverTimestamp();
      await setDoc(docRef, basePayload);
    } else {
      await updateDoc(docRef, {
        domainType: basePayload.domainType,
        rootDomain: basePayload.rootDomain || '',
        subdomainLabel: basePayload.subdomainLabel || '',
        tenantSlug: basePayload.tenantSlug,
        presetId: basePayload.presetId,
        institutionName: basePayload.institutionName,
        deployMode: basePayload.deployMode,
        verificationStatus: basePayload.verificationStatus,
        verificationToken: basePayload.verificationToken,
        ownerEmail: basePayload.ownerEmail,
        updatedAt: serverTimestamp(),
      });
    }
    return cleanHost;
  } catch (error) {
    handleFirestoreError(error, existing.exists() ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteTenantDomainRecord(hostname: string): Promise<void> {
  const cleanHost = sanitizeHostnameId(hostname);
  try {
    await deleteDoc(doc(db, 'tenant_domains', cleanHost));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `tenant_domains/${cleanHost}`);
  }
}

export async function fetchTenantResolution(hostOverride?: string): Promise<TenantResolutionPayload | null> {
  try {
    const queryStr = hostOverride ? `?host=${encodeURIComponent(hostOverride)}` : '';
    const res = await fetch(`/api/tenant-resolve${queryStr}`);
    if (!res.ok) return null;
    return (await res.json()) as TenantResolutionPayload;
  } catch {
    return null;
  }
}

export async function purgeTenantEdgeCache(hostname: string): Promise<{ ok: boolean; kvPurged?: boolean }> {
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  if (!token) throw new Error('Autentikasi admin diperlukan.');
  const res = await fetch('/api/tenant-resolve', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action: 'purge_cache', hostname }),
  });
  const payload = (await res.json().catch(() => ({}))) as { ok?: boolean; kvPurged?: boolean; error?: string };
  if (!res.ok) {
    throw new Error(payload.error || `Gagal membersihkan cache KV (${res.status}).`);
  }
  return { ok: true, kvPurged: Boolean(payload.kvPurged) };
}

export async function checkCustomDomainDns(
  hostname: string,
  expectedToken: string
): Promise<{
  cnameRecords: string[];
  txtRecords: string[];
  cnameMatched: boolean;
  txtMatched: boolean;
  verified: boolean;
}> {
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  if (!token) throw new Error('Autentikasi admin diperlukan.');
  const res = await fetch('/api/tenant-resolve', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action: 'check_dns', hostname, expectedToken }),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    cnameRecords?: string[];
    txtRecords?: string[];
    cnameMatched?: boolean;
    txtMatched?: boolean;
    verified?: boolean;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(payload.error || `Gagal memeriksa DNS DoH (${res.status}).`);
  }
  return {
    cnameRecords: payload.cnameRecords || [],
    txtRecords: payload.txtRecords || [],
    cnameMatched: Boolean(payload.cnameMatched),
    txtMatched: Boolean(payload.txtMatched),
    verified: Boolean(payload.verified),
  };
}
