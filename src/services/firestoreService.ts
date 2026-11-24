import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import type {
  GalleryItem,
  HelpArticle,
  Post,
  PpdbRegistration,
  PpdbStatus,
  SiteSettings,
  Teacher,
} from '../types.ts';
import {
  DEFAULT_FEATURE_FLAGS,
  DEFAULT_SITE_SETTINGS,
  INITIAL_ACADEMIC_REPOS,
  INITIAL_ASSIGNMENTS,
  INITIAL_ATTENDANCE,
  INITIAL_COURSES,
  INITIAL_CREATOR_PROFILES,
  INITIAL_DIRECTORY_ENTRIES,
  INITIAL_DISCUSSIONS,
  INITIAL_GALLERY,
  INITIAL_HELP_ARTICLES,
  INITIAL_OPAC_BOOKS,
  INITIAL_POSTS,
  INITIAL_QUIZZES,
  INITIAL_STUDENT_PUBLICATIONS,
  INITIAL_TEACHERS,
} from '../data/seedData.ts';

function toDate(val: unknown): Date {
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  if (typeof val === 'string' || typeof val === 'number') {
    const parsed = new Date(val);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

export function slugify(input: string): string {
  const clean = input
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 170);
  return clean.length >= 3 ? clean : `artikel-${Date.now()}`;
}

export function sanitizeId(input: string): string {
  const clean = input
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 120);
  return clean || `doc-${Date.now()}`;
}

// --- Subscriptions ---

export function subscribePublishedPosts(
  onData: (posts: Post[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'posts';
  const q = query(collection(db, path), where('published', '==', true));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Post[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          type: data.type === 'blog' ? 'blog' : 'news',
          format: data.format === 'html' ? 'html' : 'text',
          title: String(data.title || ''),
          slug: String(data.slug || d.id),
          category: String(data.category || 'Berita Sekolah'),
          excerpt: String(data.excerpt || ''),
          content: String(data.content || ''),
          coverImage: data.coverImage ? String(data.coverImage) : undefined,
          attachments: Array.isArray(data.attachments) ? data.attachments.map(String) : undefined,
          authorName: String(data.authorName || 'Admin Sekolah'),
          readMinutes: Number(data.readMinutes || 3),
          featured: Boolean(data.featured),
          published: Boolean(data.published),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAllPosts(
  onData: (posts: Post[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'posts';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Post[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          type: data.type === 'blog' ? 'blog' : 'news',
          format: data.format === 'html' ? 'html' : 'text',
          title: String(data.title || ''),
          slug: String(data.slug || d.id),
          category: String(data.category || 'Berita Sekolah'),
          excerpt: String(data.excerpt || ''),
          content: String(data.content || ''),
          coverImage: data.coverImage ? String(data.coverImage) : undefined,
          attachments: Array.isArray(data.attachments) ? data.attachments.map(String) : undefined,
          authorName: String(data.authorName || 'Admin Sekolah'),
          readMinutes: Number(data.readMinutes || 3),
          featured: Boolean(data.featured),
          published: Boolean(data.published),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribePublishedHelp(
  onData: (articles: HelpArticle[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'help_articles';
  const q = query(collection(db, path), where('published', '==', true));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: HelpArticle[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          category: data.category,
          question: String(data.question || ''),
          summary: String(data.summary || ''),
          answer: String(data.answer || ''),
          steps: Array.isArray(data.steps) ? data.steps.map(String) : [],
          order: Number(data.order || 0),
          published: Boolean(data.published),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      items.sort((a, b) => a.order - b.order);
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAllHelp(
  onData: (articles: HelpArticle[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'help_articles';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items: HelpArticle[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          category: data.category,
          question: String(data.question || ''),
          summary: String(data.summary || ''),
          answer: String(data.answer || ''),
          steps: Array.isArray(data.steps) ? data.steps.map(String) : [],
          order: Number(data.order || 0),
          published: Boolean(data.published),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      items.sort((a, b) => a.order - b.order);
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeActiveTeachers(
  onData: (teachers: Teacher[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'teachers';
  const q = query(collection(db, path), where('active', '==', true));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Teacher[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || ''),
          role: String(data.role || ''),
          qualification: String(data.qualification || ''),
          bio: String(data.bio || ''),
          photoUrl: data.photoUrl ? String(data.photoUrl) : undefined,
          order: Number(data.order || 0),
          active: Boolean(data.active),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      items.sort((a, b) => a.order - b.order);
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAllTeachers(
  onData: (teachers: Teacher[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'teachers';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items: Teacher[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || ''),
          role: String(data.role || ''),
          qualification: String(data.qualification || ''),
          bio: String(data.bio || ''),
          photoUrl: data.photoUrl ? String(data.photoUrl) : undefined,
          order: Number(data.order || 0),
          active: Boolean(data.active),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      items.sort((a, b) => a.order - b.order);
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribePublishedGallery(
  onData: (items: GalleryItem[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'gallery';
  const q = query(collection(db, path), where('published', '==', true));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: GalleryItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title || ''),
          caption: String(data.caption || ''),
          category: data.category,
          imageUrl: String(data.imageUrl || ''),
          eventDate: String(data.eventDate || ''),
          order: Number(data.order || 0),
          published: Boolean(data.published),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      items.sort((a, b) => a.order - b.order);
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAllGallery(
  onData: (items: GalleryItem[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'gallery';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items: GalleryItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title || ''),
          caption: String(data.caption || ''),
          category: data.category,
          imageUrl: String(data.imageUrl || ''),
          eventDate: String(data.eventDate || ''),
          order: Number(data.order || 0),
          published: Boolean(data.published),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      items.sort((a, b) => a.order - b.order);
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeSiteSettings(
  onData: (settings: SiteSettings | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'site_settings/main';
  return onSnapshot(
    doc(db, 'site_settings', 'main'),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      const data = snapshot.data();
      onData({
        schoolName: String(data.schoolName || DEFAULT_SITE_SETTINGS.schoolName),
        npsn: String(data.npsn || DEFAULT_SITE_SETTINGS.npsn),
        accreditation: String(data.accreditation || DEFAULT_SITE_SETTINGS.accreditation),
        curriculum: String(data.curriculum || DEFAULT_SITE_SETTINGS.curriculum),
        address: String(data.address || DEFAULT_SITE_SETTINGS.address),
        academicYear: String(data.academicYear || DEFAULT_SITE_SETTINGS.academicYear),
        ppdbOpen: Boolean(data.ppdbOpen),
        operatingHours: String(data.operatingHours || DEFAULT_SITE_SETTINGS.operatingHours),
        whatsappNumber: String(data.whatsappNumber || DEFAULT_SITE_SETTINGS.whatsappNumber),
        email:
          !data.email || String(data.email).trim() === 'tkpaduharapankitagadingan@gmail.com'
            ? DEFAULT_SITE_SETTINGS.email
            : String(data.email),
        mapsUrl: String(data.mapsUrl || DEFAULT_SITE_SETTINGS.mapsUrl),
        principalName: String(data.principalName || DEFAULT_SITE_SETTINGS.principalName),
        principalWelcome: String(data.principalWelcome || DEFAULT_SITE_SETTINGS.principalWelcome),
        vision: String(data.vision || DEFAULT_SITE_SETTINGS.vision),
        mission: Array.isArray(data.mission) ? data.mission.map(String) : DEFAULT_SITE_SETTINGS.mission,
        updatedAt: toDate(data.updatedAt),
      });
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribePpdbRegistrations(
  onData: (rows: PpdbRegistration[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'ppdb_registrations';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PpdbRegistration[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          registrationCode: String(data.registrationCode || ''),
          childName: String(data.childName || ''),
          nickname: String(data.nickname || ''),
          birthPlace: String(data.birthPlace || ''),
          birthDate: String(data.birthDate || ''),
          gender: data.gender === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
          programGroup: data.programGroup,
          parentName: String(data.parentName || ''),
          phoneWhatsApp: String(data.phoneWhatsApp || ''),
          address: String(data.address || ''),
          notes: data.notes ? String(data.notes) : undefined,
          status: data.status,
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

// --- Validated Mutations ---

export async function savePost(
  input: Omit<Post, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const isNew = !input.id;
  const docId = sanitizeId(input.id || `post-${Date.now()}`);
  const path = `posts/${docId}`;
  const cleanTitle = input.title.trim().slice(0, 180);
  const cleanSlug = slugify(input.slug || cleanTitle);
  const cleanExcerpt = input.excerpt.trim().slice(0, 420);
  const cleanContent = input.content.trim().slice(0, 45000);
  const cleanAttachments = Array.isArray(input.attachments)
    ? input.attachments.map((a) => a.trim().slice(0, 500)).filter(Boolean).slice(0, 10)
    : undefined;

  try {
    if (isNew) {
      const payload: Record<string, unknown> = {
        type: input.type,
        format: input.format === 'html' ? 'html' : 'text',
        title: cleanTitle,
        slug: cleanSlug,
        category: input.category.trim().slice(0, 60),
        excerpt: cleanExcerpt,
        content: cleanContent,
        authorName: input.authorName.trim().slice(0, 100),
        readMinutes: Math.max(1, Math.min(60, Math.round(input.readMinutes || 3))),
        featured: Boolean(input.featured),
        published: Boolean(input.published),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.coverImage && input.coverImage.trim()) {
        payload.coverImage = input.coverImage.trim().slice(0, 1000);
      }
      if (cleanAttachments && cleanAttachments.length > 0) {
        payload.attachments = cleanAttachments;
      }
      await setDoc(doc(db, 'posts', docId), payload);
    } else {
      const payload: Record<string, unknown> = {
        type: input.type,
        format: input.format === 'html' ? 'html' : 'text',
        title: cleanTitle,
        slug: cleanSlug,
        category: input.category.trim().slice(0, 60),
        excerpt: cleanExcerpt,
        content: cleanContent,
        authorName: input.authorName.trim().slice(0, 100),
        readMinutes: Math.max(1, Math.min(60, Math.round(input.readMinutes || 3))),
        featured: Boolean(input.featured),
        published: Boolean(input.published),
        updatedAt: serverTimestamp(),
      };
      if (input.coverImage && input.coverImage.trim()) {
        payload.coverImage = input.coverImage.trim().slice(0, 1000);
      }
      if (cleanAttachments) {
        payload.attachments = cleanAttachments;
      }
      await updateDoc(doc(db, 'posts', docId), payload);
    }
    return docId;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deletePost(postId: string): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveHelpArticle(
  input: Omit<HelpArticle, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const isNew = !input.id;
  const docId = sanitizeId(input.id || `help-${Date.now()}`);
  const path = `help_articles/${docId}`;
  const cleanSteps = input.steps
    .map((s) => s.trim().slice(0, 300))
    .filter(Boolean)
    .slice(0, 12);

  try {
    if (isNew) {
      await setDoc(doc(db, 'help_articles', docId), {
        category: input.category,
        question: input.question.trim().slice(0, 220),
        summary: input.summary.trim().slice(0, 300),
        answer: input.answer.trim().slice(0, 6000),
        steps: cleanSteps,
        order: Math.max(0, Math.min(1000, Math.round(input.order || 0))),
        published: Boolean(input.published),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'help_articles', docId), {
        category: input.category,
        question: input.question.trim().slice(0, 220),
        summary: input.summary.trim().slice(0, 300),
        answer: input.answer.trim().slice(0, 6000),
        steps: cleanSteps,
        order: Math.max(0, Math.min(1000, Math.round(input.order || 0))),
        published: Boolean(input.published),
        updatedAt: serverTimestamp(),
      });
    }
    return docId;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteHelpArticle(articleId: string): Promise<void> {
  const path = `help_articles/${articleId}`;
  try {
    await deleteDoc(doc(db, 'help_articles', articleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveTeacher(
  input: Omit<Teacher, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const isNew = !input.id;
  const docId = sanitizeId(input.id || `teacher-${Date.now()}`);
  const path = `teachers/${docId}`;
  const payload: Record<string, unknown> = {
    name: input.name.trim().slice(0, 120),
    role: input.role.trim().slice(0, 120),
    qualification: input.qualification.trim().slice(0, 120),
    bio: input.bio.trim().slice(0, 800),
    order: Math.max(0, Math.min(500, Math.round(input.order || 0))),
    active: Boolean(input.active),
    updatedAt: serverTimestamp(),
  };
  if (input.photoUrl && input.photoUrl.trim()) {
    payload.photoUrl = input.photoUrl.trim().slice(0, 500);
  }

  try {
    if (isNew) {
      payload.createdAt = serverTimestamp();
      await setDoc(doc(db, 'teachers', docId), payload);
    } else {
      await updateDoc(doc(db, 'teachers', docId), payload);
    }
    return docId;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteTeacher(teacherId: string): Promise<void> {
  const path = `teachers/${teacherId}`;
  try {
    await deleteDoc(doc(db, 'teachers', teacherId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveGalleryItem(
  input: Omit<GalleryItem, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const isNew = !input.id;
  const docId = sanitizeId(input.id || `gal-${Date.now()}`);
  const path = `gallery/${docId}`;

  try {
    if (isNew) {
      await setDoc(doc(db, 'gallery', docId), {
        title: input.title.trim().slice(0, 160),
        caption: input.caption.trim().slice(0, 400),
        category: input.category,
        imageUrl: input.imageUrl.trim().slice(0, 500),
        eventDate: input.eventDate.trim().slice(0, 40),
        order: Math.max(0, Math.min(1000, Math.round(input.order || 0))),
        published: Boolean(input.published),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'gallery', docId), {
        title: input.title.trim().slice(0, 160),
        caption: input.caption.trim().slice(0, 400),
        category: input.category,
        imageUrl: input.imageUrl.trim().slice(0, 500),
        eventDate: input.eventDate.trim().slice(0, 40),
        order: Math.max(0, Math.min(1000, Math.round(input.order || 0))),
        published: Boolean(input.published),
        updatedAt: serverTimestamp(),
      });
    }
    return docId;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteGalleryItem(galleryId: string): Promise<void> {
  const path = `gallery/${galleryId}`;
  try {
    await deleteDoc(doc(db, 'gallery', galleryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitPpdbRegistration(
  input: Omit<PpdbRegistration, 'id' | 'registrationCode' | 'status' | 'createdAt' | 'updatedAt'>
): Promise<{ id: string; registrationCode: string }> {
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const docId = `ppdb-${Date.now()}-${randomSuffix}`;
  const registrationCode = `ADM-WX-${new Date().getFullYear()}-${randomSuffix}`;
  const path = `ppdb_registrations/${docId}`;

  const payload: Record<string, unknown> = {
    registrationCode,
    childName: input.childName.trim().slice(0, 120),
    nickname: input.nickname.trim().slice(0, 60),
    birthPlace: input.birthPlace.trim().slice(0, 80),
    birthDate: input.birthDate.trim().slice(0, 20),
    gender: input.gender,
    programGroup: input.programGroup,
    parentName: input.parentName.trim().slice(0, 120),
    phoneWhatsApp: input.phoneWhatsApp.replace(/[^0-9+\-\s]/g, '').trim().slice(0, 24),
    address: input.address.trim().slice(0, 350),
    status: 'Menunggu Verifikasi',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.notes && input.notes.trim()) {
    payload.notes = input.notes.trim().slice(0, 400);
  }

  try {
    await setDoc(doc(db, 'ppdb_registrations', docId), payload);
    return { id: docId, registrationCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePpdbStatus(
  registrationId: string,
  status: PpdbStatus,
  notes?: string
): Promise<void> {
  const path = `ppdb_registrations/${registrationId}`;
  const payload: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (notes !== undefined) {
    payload.notes = notes.trim().slice(0, 400);
  }
  try {
    await updateDoc(doc(db, 'ppdb_registrations', registrationId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePpdbRegistration(registrationId: string): Promise<void> {
  const path = `ppdb_registrations/${registrationId}`;
  try {
    await deleteDoc(doc(db, 'ppdb_registrations', registrationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveSiteSettings(
  input: Omit<SiteSettings, 'updatedAt'>
): Promise<void> {
  const path = 'site_settings/main';
  const cleanMission = input.mission
    .map((m) => m.trim().slice(0, 300))
    .filter(Boolean)
    .slice(0, 10);

  try {
    await setDoc(doc(db, 'site_settings', 'main'), {
      schoolName: input.schoolName.trim().slice(0, 140),
      npsn: input.npsn.trim().slice(0, 16),
      accreditation: input.accreditation.trim().slice(0, 60),
      curriculum: input.curriculum.trim().slice(0, 100),
      address: input.address.trim().slice(0, 260),
      academicYear: input.academicYear.trim().slice(0, 40),
      ppdbOpen: Boolean(input.ppdbOpen),
      operatingHours: input.operatingHours.trim().slice(0, 100),
      whatsappNumber: input.whatsappNumber.trim().slice(0, 24),
      email: input.email.trim().slice(0, 140),
      mapsUrl: input.mapsUrl.trim().slice(0, 300),
      principalName: input.principalName.trim().slice(0, 120),
      principalWelcome: input.principalWelcome.trim().slice(0, 2500),
      vision: input.vision.trim().slice(0, 500),
      mission: cleanMission.length > 0 ? cleanMission : DEFAULT_SITE_SETTINGS.mission,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedInitialDataToFirestore(): Promise<void> {
  const batch = writeBatch(db);
  let writeCount = 0;

  const settingsRef = doc(db, 'site_settings', 'main');
  const settingsSnap = await getDoc(settingsRef);
  if (!settingsSnap.exists()) {
    batch.set(settingsRef, {
      schoolName: DEFAULT_SITE_SETTINGS.schoolName,
      npsn: DEFAULT_SITE_SETTINGS.npsn,
      accreditation: DEFAULT_SITE_SETTINGS.accreditation,
      curriculum: DEFAULT_SITE_SETTINGS.curriculum,
      address: DEFAULT_SITE_SETTINGS.address,
      academicYear: DEFAULT_SITE_SETTINGS.academicYear,
      ppdbOpen: DEFAULT_SITE_SETTINGS.ppdbOpen,
      operatingHours: DEFAULT_SITE_SETTINGS.operatingHours,
      whatsappNumber: DEFAULT_SITE_SETTINGS.whatsappNumber,
      email: DEFAULT_SITE_SETTINGS.email,
      mapsUrl: DEFAULT_SITE_SETTINGS.mapsUrl,
      principalName: DEFAULT_SITE_SETTINGS.principalName,
      principalWelcome: DEFAULT_SITE_SETTINGS.principalWelcome,
      vision: DEFAULT_SITE_SETTINGS.vision,
      mission: DEFAULT_SITE_SETTINGS.mission,
      updatedAt: serverTimestamp(),
    });
    writeCount += 1;
  }

  for (const post of INITIAL_POSTS) {
    const ref = doc(db, 'posts', sanitizeId(post.id));
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      batch.set(ref, {
        type: post.type,
        title: post.title,
        slug: post.slug,
        category: post.category,
        excerpt: post.excerpt,
        content: post.content,
        coverImage: post.coverImage || '',
        authorName: post.authorName,
        readMinutes: post.readMinutes,
        featured: post.featured,
        published: post.published,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      writeCount += 1;
    }
  }

  for (const article of INITIAL_HELP_ARTICLES) {
    const ref = doc(db, 'help_articles', sanitizeId(article.id));
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      batch.set(ref, {
        category: article.category,
        question: article.question,
        summary: article.summary,
        answer: article.answer,
        steps: article.steps,
        order: article.order,
        published: article.published,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      writeCount += 1;
    }
  }

  for (const teacher of INITIAL_TEACHERS) {
    const ref = doc(db, 'teachers', sanitizeId(teacher.id));
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      batch.set(ref, {
        name: teacher.name,
        role: teacher.role,
        qualification: teacher.qualification,
        bio: teacher.bio,
        photoUrl: teacher.photoUrl || '',
        order: teacher.order,
        active: teacher.active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      writeCount += 1;
    }
  }

  for (const item of INITIAL_GALLERY) {
    const ref = doc(db, 'gallery', sanitizeId(item.id));
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      batch.set(ref, {
        title: item.title,
        caption: item.caption,
        category: item.category,
        imageUrl: item.imageUrl,
        eventDate: item.eventDate,
        order: item.order,
        published: item.published,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      writeCount += 1;
    }
  }

  const flagsRef = doc(db, 'feature_flags', 'main');
  const flagsSnap = await getDoc(flagsRef);
  if (!flagsSnap.exists()) {
    batch.set(flagsRef, {
      virtualClass: DEFAULT_FEATURE_FLAGS.virtualClass,
      multiRoleChat: DEFAULT_FEATURE_FLAGS.multiRoleChat,
      studentBlog: DEFAULT_FEATURE_FLAGS.studentBlog,
      creatorPages: DEFAULT_FEATURE_FLAGS.creatorPages,
      openDirectory: DEFAULT_FEATURE_FLAGS.openDirectory,
      opacLibrary: DEFAULT_FEATURE_FLAGS.opacLibrary,
      journalRepo: DEFAULT_FEATURE_FLAGS.journalRepo,
      publicComments: DEFAULT_FEATURE_FLAGS.publicComments,
      emailNotifications: DEFAULT_FEATURE_FLAGS.emailNotifications,
      directoryAccessMode: DEFAULT_FEATURE_FLAGS.directoryAccessMode,
      emailWebhookUrl: DEFAULT_FEATURE_FLAGS.emailWebhookUrl || '',
      emailSenderLabel: DEFAULT_FEATURE_FLAGS.emailSenderLabel || 'WiyataxLMS Academic Notification',
      updatedBy: 'seed@wiyataxlms.dev',
      updatedAt: serverTimestamp(),
    });
    writeCount += 1;
  }

  for (const prof of INITIAL_CREATOR_PROFILES) {
    const ref = doc(db, 'creator_profiles', prof.username);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      batch.set(ref, {
        username: prof.username,
        ownerUid: prof.ownerUid,
        displayName: prof.displayName,
        headline: prof.headline,
        bio: prof.bio || '',
        role: prof.role,
        classOrDept: prof.classOrDept || '',
        updatedAt: serverTimestamp(),
      });
      writeCount += 1;
    }
  }

  for (const course of INITIAL_COURSES) {
    const ref = doc(db, 'lms_courses', sanitizeId(course.id));
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      batch.set(ref, {
        code: course.code,
        title: course.title,
        subject: course.subject,
        description: course.description,
        instructorName: course.instructorName,
        instructorEmail: course.instructorEmail,
        cohortLabel: course.cohortLabel,
        published: course.published,
        allowSelfEnroll: course.allowSelfEnroll,
        certificateEnabled: course.certificateEnabled,
        modules: course.modules,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      writeCount += 1;
    }
  }

  for (const asg of INITIAL_ASSIGNMENTS) {
    const ref = doc(db, 'lms_courses', sanitizeId(asg.courseId), 'assignments', sanitizeId(asg.id));
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      batch.set(ref, {
        courseId: asg.courseId,
        title: asg.title,
        instructions: asg.instructions,
        dueDate: asg.dueDate,
        maxScore: asg.maxScore,
        rubricSummary: asg.rubricSummary || '',
        published: asg.published,
        createdByEmail: asg.createdByEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      writeCount += 1;
    }
  }

  for (const qz of INITIAL_QUIZZES) {
    const ref = doc(db, 'lms_courses', sanitizeId(qz.courseId), 'quizzes', sanitizeId(qz.id));
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      batch.set(ref, {
        courseId: qz.courseId,
        title: qz.title,
        description: qz.description,
        durationMinutes: qz.durationMinutes,
        passingScore: qz.passingScore,
        published: qz.published,
        questions: qz.questions,
        createdByEmail: qz.createdByEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      writeCount += 1;
    }
  }

  for (const att of INITIAL_ATTENDANCE) {
    const ref = doc(db, 'lms_courses', sanitizeId(att.courseId), 'attendance', sanitizeId(att.id));
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      batch.set(ref, {
        courseId: att.courseId,
        sessionTitle: att.sessionTitle,
        sessionDate: att.sessionDate,
        meetingNumber: att.meetingNumber,
        records: att.records,
        recordedByEmail: att.recordedByEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      writeCount += 1;
    }
  }

  for (const disc of INITIAL_DISCUSSIONS) {
    const ref = doc(db, 'lms_courses', sanitizeId(disc.courseId), 'discussions', sanitizeId(disc.id));
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      batch.set(ref, {
        courseId: disc.courseId,
        title: disc.title,
        body: disc.body,
        authorUid: disc.authorUid,
        authorName: disc.authorName,
        authorRole: disc.authorRole,
        pinned: disc.pinned,
        resolved: disc.resolved,
        replies: disc.replies,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      writeCount += 1;
    }
  }

  for (const pub of INITIAL_STUDENT_PUBLICATIONS) {
    const ref = doc(db, 'student_publications', sanitizeId(pub.id));
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      batch.set(ref, {
        title: pub.title,
        slug: pub.slug,
        publishedDate: pub.publishedDate,
        urlSlug: pub.urlSlug,
        authorUsername: pub.authorUsername,
        authorName: pub.authorName,
        authorUid: pub.authorUid,
        classGroup: pub.classGroup,
        category: pub.category,
        excerpt: pub.excerpt,
        content: pub.content,
        format: pub.format,
        coverImage: pub.coverImage || '',
        targetPlacement: pub.targetPlacement,
        status: pub.status,
        reviewerName: pub.reviewerName || '',
        reviewerNote: pub.reviewerNote || '',
        readMinutes: pub.readMinutes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      writeCount += 1;
    }
  }

  for (const dir of INITIAL_DIRECTORY_ENTRIES) {
    const ref = doc(db, 'directory_entries', sanitizeId(dir.id));
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      batch.set(ref, {
        title: dir.title,
        category: dir.category,
        summary: dir.summary,
        authorOrUnit: dir.authorOrUnit,
        resourceUrl: dir.resourceUrl || '',
        visibility: dir.visibility,
        published: dir.published,
        createdBy: dir.createdBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      writeCount += 1;
    }
  }

  for (const book of INITIAL_OPAC_BOOKS) {
    const ref = doc(db, 'opac_books', sanitizeId(book.id));
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      batch.set(ref, {
        title: book.title,
        author: book.author,
        isbn: book.isbn,
        ddcCode: book.ddcCode,
        category: book.category,
        publisher: book.publisher,
        publishYear: book.publishYear,
        shelfLocation: book.shelfLocation,
        format: book.format,
        ebookUrl: book.ebookUrl || '',
        coverUrl: book.coverUrl || '',
        totalCopies: book.totalCopies,
        availableCopies: book.availableCopies,
        synopsis: book.synopsis,
        published: book.published,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      writeCount += 1;
    }
  }

  for (const repo of INITIAL_ACADEMIC_REPOS) {
    const ref = doc(db, 'academic_repositories', sanitizeId(repo.id));
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      batch.set(ref, {
        repoType: repo.repoType,
        title: repo.title,
        subtitleOrJournal: repo.subtitleOrJournal,
        authors: repo.authors,
        year: repo.year,
        facultyOrUnit: repo.facultyOrUnit,
        abstract: repo.abstract,
        externalUrl: repo.externalUrl,
        issnOrIdentifier: repo.issnOrIdentifier,
        isDummyShowcase: repo.isDummyShowcase,
        published: repo.published,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      writeCount += 1;
    }
  }

  if (writeCount === 0) return;

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
  }
}
