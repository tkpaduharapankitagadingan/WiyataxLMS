import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase.ts';
import type {
  AcademicRepoType,
  AcademicRepositoryItem,
  AppNotification,
  ChatChannelType,
  ChatMessage,
  ChatThread,
  CreatorProfile,
  DirectoryCategory,
  DirectoryEntry,
  DirectoryVisibility,
  FeatureFlagsConfig,
  LmsAssignment,
  LmsAttendanceEntry,
  LmsAttendanceSession,
  LmsCourse,
  LmsCourseModule,
  LmsDiscussionReply,
  LmsDiscussionThread,
  LmsEnrollment,
  LmsQuiz,
  LmsQuizAttempt,
  LmsSubmission,
  NotificationType,
  OpacBook,
  OpacFormat,
  OpacLoanRequest,
  OpacLoanStatus,
  PostComment,
  StudentPubPlacement,
  StudentPubStatus,
  StudentPublication,
  UserRole,
} from '../types.ts';
import { DEFAULT_FEATURE_FLAGS } from '../data/seedData.ts';
import { sanitizeId, slugify } from './firestoreService.ts';

function toDate(val: unknown): Date {
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  if (typeof val === 'string' || typeof val === 'number') {
    const parsed = new Date(val);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 32);
}

// --- 1. Admin Feature Flags (On / Off per Universal LMS module) ---

export function subscribeFeatureFlags(
  onData: (flags: FeatureFlagsConfig) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'feature_flags/main';
  return onSnapshot(
    doc(db, 'feature_flags', 'main'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_FEATURE_FLAGS);
        return;
      }
      const d = snap.data();
      onData({
        virtualClass: d.virtualClass !== false,
        multiRoleChat: d.multiRoleChat !== false,
        studentBlog: d.studentBlog !== false,
        creatorPages: d.creatorPages !== false,
        openDirectory: d.openDirectory !== false,
        opacLibrary: d.opacLibrary !== false,
        journalRepo: d.journalRepo !== false,
        publicComments: d.publicComments !== false,
        emailNotifications: d.emailNotifications !== false,
        directoryAccessMode:
          d.directoryAccessMode === 'logged_in_only' || d.directoryAccessMode === 'internal_only'
            ? d.directoryAccessMode
            : 'public',
        emailWebhookUrl: d.emailWebhookUrl ? String(d.emailWebhookUrl) : '',
        emailSenderLabel: d.emailSenderLabel
          ? String(d.emailSenderLabel)
          : DEFAULT_FEATURE_FLAGS.emailSenderLabel,
        updatedBy: String(d.updatedBy || 'system@wiyataxlms.dev'),
        updatedAt: toDate(d.updatedAt),
      });
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveFeatureFlags(
  input: Omit<FeatureFlagsConfig, 'updatedAt'>
): Promise<void> {
  const path = 'feature_flags/main';
  try {
    await setDoc(doc(db, 'feature_flags', 'main'), {
      virtualClass: Boolean(input.virtualClass),
      multiRoleChat: Boolean(input.multiRoleChat),
      studentBlog: Boolean(input.studentBlog),
      creatorPages: Boolean(input.creatorPages),
      openDirectory: Boolean(input.openDirectory),
      opacLibrary: Boolean(input.opacLibrary),
      journalRepo: Boolean(input.journalRepo),
      publicComments: Boolean(input.publicComments),
      emailNotifications: Boolean(input.emailNotifications),
      directoryAccessMode: input.directoryAccessMode,
      emailWebhookUrl: (input.emailWebhookUrl || '').trim().slice(0, 500),
      emailSenderLabel: (input.emailSenderLabel || 'WiyataxLMS Academic Notification')
        .trim()
        .slice(0, 120),
      updatedBy: input.updatedBy.trim().toLowerCase().slice(0, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- 2. Creator Profiles (/u/$user) ---

export function subscribeCreatorProfiles(
  onData: (rows: CreatorProfile[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'creator_profiles';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const items: CreatorProfile[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          username: String(data.username || d.id),
          ownerUid: String(data.ownerUid || ''),
          displayName: String(data.displayName || d.id),
          headline: String(data.headline || 'Kontributor Akademik'),
          bio: data.bio ? String(data.bio) : '',
          role: (data.role || 'student') as UserRole,
          classOrDept: data.classOrDept ? String(data.classOrDept) : undefined,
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

export async function saveCreatorProfile(input: {
  username: string;
  ownerUid: string;
  displayName: string;
  headline?: string;
  bio?: string;
  role: UserRole;
  classOrDept?: string;
}): Promise<string> {
  const cleanUsername = normalizeUsername(input.username);
  if (cleanUsername.length < 3 || !/^[a-z0-9_-]{3,32}$/.test(cleanUsername)) {
    throw new Error('Username harus 3–32 karakter (huruf kecil, angka, tanda hubung atau underscore).');
  }
  const ref = doc(db, 'creator_profiles', cleanUsername);
  const existing = await getDoc(ref);
  if (existing.exists() && existing.data()?.ownerUid && existing.data()?.ownerUid !== input.ownerUid) {
    const currentEmail = auth.currentUser?.email?.toLowerCase();
    if (!currentEmail) {
      throw new Error(`Username @${cleanUsername} sudah digunakan oleh pengguna lain.`);
    }
  }

  try {
    await setDoc(ref, {
      username: cleanUsername,
      ownerUid: input.ownerUid,
      displayName: input.displayName.trim().slice(0, 120),
      headline: (input.headline || input.classOrDept || 'Kontributor Publikasi Akademik')
        .trim()
        .slice(0, 180),
      bio: (input.bio || '').trim().slice(0, 600),
      role: input.role,
      classOrDept: (input.classOrDept || '').trim().slice(0, 80),
      updatedAt: serverTimestamp(),
    });
    return cleanUsername;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `creator_profiles/${cleanUsername}`);
    return cleanUsername;
  }
}

// --- 3. Virtual Class (/class) ---

export function subscribeLmsCourses(
  onData: (rows: LmsCourse[]) => void,
  onError?: (err: unknown) => void,
  includeUnpublished = false
): () => void {
  const path = 'lms_courses';
  const q = includeUnpublished
    ? collection(db, path)
    : query(collection(db, path), where('published', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const items: LmsCourse[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          code: String(data.code || ''),
          title: String(data.title || ''),
          subject: String(data.subject || ''),
          description: String(data.description || ''),
          instructorName: String(data.instructorName || ''),
          instructorEmail: String(data.instructorEmail || ''),
          cohortLabel: String(data.cohortLabel || 'Kelas Reguler'),
          published: data.published !== false,
          allowSelfEnroll: data.allowSelfEnroll !== false,
          certificateEnabled: data.certificateEnabled !== false,
          modules: Array.isArray(data.modules)
            ? data.modules.map((m, idx): LmsCourseModule => {
                const mod = m as Record<string, unknown>;
                return {
                  id: String(mod.id || `mod-${idx + 1}`),
                  title: String(mod.title || ''),
                  summary: String(mod.summary || ''),
                  resourceUrl: mod.resourceUrl ? String(mod.resourceUrl) : undefined,
                  weekLabel: String(mod.weekLabel || `Pekan ${idx + 1}`),
                };
              })
            : [],
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      items.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveLmsCourse(
  input: Omit<LmsCourse, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const id = input.id
    ? sanitizeId(input.id)
    : sanitizeId(`course-${slugify(input.code || input.title)}-${Date.now().toString(36)}`);
  const ref = doc(db, 'lms_courses', id);
  const existing = await getDoc(ref);
  const cleanCode = input.code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '-')
    .slice(0, 24);
  try {
    const payload = {
      code: cleanCode.length >= 4 ? cleanCode : `CLS-${Date.now().toString(36).toUpperCase()}`,
      title: input.title.trim().slice(0, 160),
      subject: input.subject.trim().slice(0, 80),
      description: input.description.trim().slice(0, 1500),
      instructorName: input.instructorName.trim().slice(0, 120),
      instructorEmail: input.instructorEmail.trim().toLowerCase().slice(0, 160),
      cohortLabel: (input.cohortLabel || 'Kelas Hibrida').trim().slice(0, 80),
      published: Boolean(input.published),
      allowSelfEnroll: Boolean(input.allowSelfEnroll),
      certificateEnabled: Boolean(input.certificateEnabled),
      modules: input.modules.slice(0, 40),
      updatedAt: serverTimestamp(),
      ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
    };
    await setDoc(ref, payload, { merge: true });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `lms_courses/${id}`);
    return id;
  }
}

export async function deleteLmsCourse(courseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'lms_courses', courseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `lms_courses/${courseId}`);
  }
}

export function subscribeUserEnrollments(
  userEmail: string,
  onData: (rows: LmsEnrollment[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const cleanEmail = userEmail.trim().toLowerCase();
  const q = query(collection(db, 'lms_enrollments'), where('userEmail', '==', cleanEmail));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            courseId: String(data.courseId || ''),
            courseCode: String(data.courseCode || ''),
            courseTitle: String(data.courseTitle || ''),
            userEmail: String(data.userEmail || ''),
            userUid: String(data.userUid || ''),
            displayName: String(data.displayName || ''),
            role: (data.role === 'instructor'
              ? 'instructor'
              : data.role === 'observer'
                ? 'observer'
                : 'student') as LmsEnrollment['role'],
            status: (data.status === 'completed' ? 'completed' : 'active') as LmsEnrollment['status'],
            joinedAt: toDate(data.joinedAt),
          };
        })
      );
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'lms_enrollments');
    }
  );
}

export async function joinCourseByCode(params: {
  joinCode: string;
  uid: string;
  email: string;
  displayName: string;
  role?: LmsEnrollment['role'];
}): Promise<LmsCourse> {
  const codeUpper = params.joinCode.trim().toUpperCase();
  const cleanEmail = params.email.trim().toLowerCase();
  if (!codeUpper || !cleanEmail || !params.uid) {
    throw new Error('Kode kelas dan sesi Google aktif diperlukan untuk bergabung.');
  }

  const courseQuery = query(
    collection(db, 'lms_courses'),
    where('code', '==', codeUpper),
    where('published', '==', true),
    limit(1)
  );
  const matched = await getDocs(courseQuery);
  if (matched.empty) {
    throw new Error(`Kode kelas "${codeUpper}" tidak ditemukan atau kelas sedang tidak aktif.`);
  }

  const courseDoc = matched.docs[0];
  const d = courseDoc.data();
  const course: LmsCourse = {
    id: courseDoc.id,
    code: String(d.code || ''),
    title: String(d.title || ''),
    subject: String(d.subject || ''),
    description: String(d.description || ''),
    instructorName: String(d.instructorName || ''),
    instructorEmail: String(d.instructorEmail || ''),
    cohortLabel: String(d.cohortLabel || 'Kelas Reguler'),
    published: d.published !== false,
    allowSelfEnroll: d.allowSelfEnroll !== false,
    certificateEnabled: d.certificateEnabled !== false,
    modules: Array.isArray(d.modules) ? (d.modules as LmsCourseModule[]) : [],
    createdAt: toDate(d.createdAt),
    updatedAt: toDate(d.updatedAt),
  };

  // Atomic batch: create Master Gate doc in lms_courses/{id}/members/{email} + index lms_enrollments
  const batch = writeBatch(db);
  const memberRef = doc(db, 'lms_courses', course.id, 'members', cleanEmail);
  const enrollRef = doc(db, 'lms_enrollments', `${course.id}_${params.uid}`);
  const roleVal: LmsEnrollment['role'] =
    params.role === 'instructor' ? 'instructor' : params.role === 'observer' ? 'observer' : 'student';

  const enrollmentDoc = {
    courseId: course.id,
    courseCode: course.code,
    courseTitle: course.title,
    userEmail: cleanEmail,
    userUid: params.uid,
    displayName: params.displayName.trim().slice(0, 120),
    role: roleVal,
    status: 'active',
    joinedAt: serverTimestamp(),
  };

  batch.set(memberRef, enrollmentDoc);
  batch.set(enrollRef, enrollmentDoc);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `lms_courses/${course.id}/members/${cleanEmail}`);
  }
  return course;
}

export function subscribeCourseAssignments(
  courseId: string,
  onData: (rows: LmsAssignment[]) => void,
  onError?: (err: unknown) => void,
  includeUnpublished = false
): () => void {
  const path = `lms_courses/${courseId}/assignments`;
  const colRef = collection(db, 'lms_courses', courseId, 'assignments');
  const q = includeUnpublished ? colRef : query(colRef, where('published', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const items: LmsAssignment[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          courseId,
          title: String(data.title || ''),
          instructions: String(data.instructions || ''),
          dueDate: String(data.dueDate || ''),
          maxScore: Number(data.maxScore || 100),
          attachmentUrl: data.attachmentUrl ? String(data.attachmentUrl) : undefined,
          rubricSummary: data.rubricSummary ? String(data.rubricSummary) : undefined,
          published: data.published !== false,
          createdByEmail: String(data.createdByEmail || ''),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      items.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveCourseAssignment(
  courseId: string,
  input: Omit<LmsAssignment, 'id' | 'courseId' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<void> {
  const id = input.id ? sanitizeId(input.id) : sanitizeId(`asg-${Date.now().toString(36)}`);
  const ref = doc(db, 'lms_courses', courseId, 'assignments', id);
  const existing = await getDoc(ref);
  try {
    await setDoc(
      ref,
      {
        courseId,
        title: input.title.trim().slice(0, 180),
        instructions: input.instructions.trim().slice(0, 5000),
        dueDate: input.dueDate.trim().slice(0, 32),
        maxScore: Math.max(1, Math.min(1000, Number(input.maxScore) || 100)),
        attachmentUrl: (input.attachmentUrl || '').trim().slice(0, 1500),
        rubricSummary: (input.rubricSummary || '').trim().slice(0, 800),
        published: Boolean(input.published),
        createdByEmail: input.createdByEmail.trim().toLowerCase().slice(0, 160),
        updatedAt: serverTimestamp(),
        ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `lms_courses/${courseId}/assignments/${id}`);
  }
}

export function subscribeCourseSubmissions(
  courseId: string,
  isTeacherOrAdmin: boolean,
  studentEmail: string | undefined,
  onData: (rows: LmsSubmission[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const colRef = collection(db, 'lms_courses', courseId, 'submissions');
  const q = isTeacherOrAdmin
    ? colRef
    : query(colRef, where('studentEmail', '==', (studentEmail || '__none__').toLowerCase()));

  return onSnapshot(
    q,
    (snap) => {
      const items: LmsSubmission[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          courseId,
          assignmentId: String(data.assignmentId || ''),
          assignmentTitle: String(data.assignmentTitle || ''),
          studentUid: String(data.studentUid || ''),
          studentEmail: String(data.studentEmail || ''),
          studentName: String(data.studentName || ''),
          textAnswer: data.textAnswer ? String(data.textAnswer) : undefined,
          submissionUrl: data.submissionUrl ? String(data.submissionUrl) : undefined,
          fileName: data.fileName ? String(data.fileName) : undefined,
          storageProvider: (data.storageProvider || 'text_only') as LmsSubmission['storageProvider'],
          score: typeof data.score === 'number' ? data.score : undefined,
          feedback: data.feedback ? String(data.feedback) : undefined,
          gradedBy: data.gradedBy ? String(data.gradedBy) : undefined,
          status: (data.status === 'graded'
            ? 'graded'
            : data.status === 'needs_revision'
              ? 'needs_revision'
              : 'submitted') as LmsSubmission['status'],
          submittedAt: toDate(data.submittedAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      items.sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime());
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, `lms_courses/${courseId}/submissions`);
    }
  );
}

export async function submitAssignmentWork(input: {
  courseId: string;
  assignmentId: string;
  assignmentTitle: string;
  studentUid: string;
  studentEmail: string;
  studentName: string;
  textAnswer?: string;
  submissionUrl?: string;
  fileName?: string;
  storageProvider?: LmsSubmission['storageProvider'];
}): Promise<void> {
  const subId = `${sanitizeId(input.assignmentId)}_${sanitizeId(input.studentUid)}`;
  const ref = doc(db, 'lms_courses', input.courseId, 'submissions', subId);
  const existing = await getDoc(ref);
  const urlClean = (input.submissionUrl || '').trim().slice(0, 1500);
  const provider: LmsSubmission['storageProvider'] =
    input.storageProvider || (urlClean.includes('/api/r2-storage') ? 'r2' : urlClean ? 'external_link' : 'text_only');

  try {
    if (existing.exists()) {
      await updateDoc(ref, {
        textAnswer: (input.textAnswer || '').trim().slice(0, 8000),
        submissionUrl: urlClean,
        fileName: (input.fileName || '').trim().slice(0, 220),
        storageProvider: provider,
        status: 'submitted',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        courseId: input.courseId,
        assignmentId: input.assignmentId,
        assignmentTitle: input.assignmentTitle.trim().slice(0, 180),
        studentUid: input.studentUid,
        studentEmail: input.studentEmail.trim().toLowerCase(),
        studentName: input.studentName.trim().slice(0, 120),
        textAnswer: (input.textAnswer || '').trim().slice(0, 8000),
        submissionUrl: urlClean,
        fileName: (input.fileName || '').trim().slice(0, 220),
        storageProvider: provider,
        status: 'submitted',
        submittedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `lms_courses/${input.courseId}/submissions/${subId}`
    );
  }
}

export async function gradeAssignmentSubmission(input: {
  courseId: string;
  submissionId: string;
  score: number;
  feedback: string;
  gradedBy: string;
}): Promise<void> {
  const ref = doc(db, 'lms_courses', input.courseId, 'submissions', input.submissionId);
  try {
    await updateDoc(ref, {
      status: 'graded',
      score: Math.max(0, Math.min(1000, Number(input.score) || 0)),
      feedback: input.feedback.trim().slice(0, 1200),
      gradedBy: input.gradedBy.trim().toLowerCase().slice(0, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `lms_courses/${input.courseId}/submissions/${input.submissionId}`
    );
  }
}

export function subscribeCourseQuizzes(
  courseId: string,
  onData: (rows: LmsQuiz[]) => void,
  onError?: (err: unknown) => void,
  includeUnpublished = false
): () => void {
  const colRef = collection(db, 'lms_courses', courseId, 'quizzes');
  const q = includeUnpublished ? colRef : query(colRef, where('published', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            courseId,
            title: String(data.title || ''),
            description: String(data.description || ''),
            passingScore: Number(data.passingScore || 70),
            durationMinutes: Number(data.durationMinutes || 15),
            published: data.published !== false,
            questions: Array.isArray(data.questions)
              ? (data.questions as LmsQuiz['questions'])
              : [],
            createdByEmail: String(data.createdByEmail || ''),
            createdAt: toDate(data.createdAt),
            updatedAt: toDate(data.updatedAt),
          };
        })
      );
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, `lms_courses/${courseId}/quizzes`);
    }
  );
}

export async function saveCourseQuiz(
  courseId: string,
  input: Omit<LmsQuiz, 'id' | 'courseId' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<void> {
  const id = input.id ? sanitizeId(input.id) : sanitizeId(`quiz-${Date.now().toString(36)}`);
  const ref = doc(db, 'lms_courses', courseId, 'quizzes', id);
  const existing = await getDoc(ref);
  try {
    await setDoc(
      ref,
      {
        courseId,
        title: input.title.trim().slice(0, 180),
        description: (input.description || 'Evaluasi CBT Pilihan Ganda').trim().slice(0, 800),
        passingScore: Math.max(0, Math.min(100, Number(input.passingScore) || 70)),
        durationMinutes: Math.max(1, Math.min(360, Number(input.durationMinutes) || 15)),
        published: Boolean(input.published),
        questions: input.questions.slice(0, 80),
        createdByEmail: input.createdByEmail.trim().toLowerCase().slice(0, 160),
        updatedAt: serverTimestamp(),
        ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `lms_courses/${courseId}/quizzes/${id}`);
  }
}

export function subscribeCourseQuizAttempts(
  courseId: string,
  isTeacherOrAdmin: boolean,
  studentEmail: string | undefined,
  onData: (rows: LmsQuizAttempt[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const colRef = collection(db, 'lms_courses', courseId, 'quiz_attempts');
  const q = isTeacherOrAdmin
    ? colRef
    : query(colRef, where('studentEmail', '==', (studentEmail || '__none__').toLowerCase()));

  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            courseId,
            quizId: String(data.quizId || ''),
            quizTitle: String(data.quizTitle || ''),
            studentUid: String(data.studentUid || ''),
            studentEmail: String(data.studentEmail || ''),
            studentName: String(data.studentName || ''),
            answers: Array.isArray(data.answers) ? data.answers.map(Number) : [],
            scorePercent: Number(data.scorePercent || 0),
            earnedPoints: Number(data.earnedPoints || 0),
            totalPoints: Number(data.totalPoints || 1),
            passed: Boolean(data.passed),
            submittedAt: toDate(data.submittedAt),
          };
        })
      );
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, `lms_courses/${courseId}/quiz_attempts`);
    }
  );
}

export async function submitQuizAttempt(params: {
  courseId: string;
  quiz: LmsQuiz;
  studentUid: string;
  studentEmail: string;
  studentName: string;
  answers: number[];
}): Promise<{ scorePercent: number; passed: boolean }> {
  const { quiz } = params;
  const totalPoints = quiz.questions.reduce((acc, q) => acc + (Number(q.points) || 1), 0) || 1;
  const earnedPoints = quiz.questions.reduce((acc, q, idx) => {
    const selected = params.answers[idx];
    return selected === q.correctIndex ? acc + (Number(q.points) || 1) : acc;
  }, 0);
  const scorePercent = Math.round((earnedPoints / totalPoints) * 100);
  const passed = scorePercent >= quiz.passingScore;

  const attemptId = `${sanitizeId(quiz.id)}_${sanitizeId(params.studentUid)}`;
  const ref = doc(db, 'lms_courses', params.courseId, 'quiz_attempts', attemptId);
  try {
    await setDoc(ref, {
      courseId: params.courseId,
      quizId: quiz.id,
      quizTitle: quiz.title.slice(0, 180),
      studentUid: params.studentUid,
      studentEmail: params.studentEmail.trim().toLowerCase(),
      studentName: params.studentName.trim().slice(0, 120),
      answers: params.answers.map(Number),
      scorePercent,
      earnedPoints,
      totalPoints,
      passed,
      submittedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `lms_courses/${params.courseId}/quiz_attempts/${attemptId}`
    );
  }
  return { scorePercent, passed };
}

export function subscribeCourseAttendance(
  courseId: string,
  onData: (rows: LmsAttendanceSession[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'lms_courses', courseId, 'attendance'),
    where('courseId', '==', courseId)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: LmsAttendanceSession[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          courseId,
          sessionTitle: String(data.sessionTitle || ''),
          sessionDate: String(data.sessionDate || ''),
          meetingNumber: Number(data.meetingNumber || 1),
          records: Array.isArray(data.records)
            ? (data.records as LmsAttendanceEntry[])
            : [],
          recordedByEmail: String(data.recordedByEmail || ''),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      items.sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, `lms_courses/${courseId}/attendance`);
    }
  );
}

export async function saveAttendanceSession(
  courseId: string,
  input: {
    id?: string;
    sessionTitle: string;
    sessionDate: string;
    meetingNumber: number;
    records: LmsAttendanceEntry[];
    recordedByEmail: string;
  }
): Promise<void> {
  const id = input.id ? sanitizeId(input.id) : sanitizeId(`att-${Date.now().toString(36)}`);
  const ref = doc(db, 'lms_courses', courseId, 'attendance', id);
  const existing = await getDoc(ref);
  try {
    await setDoc(
      ref,
      {
        courseId,
        sessionTitle: input.sessionTitle.trim().slice(0, 160),
        sessionDate: input.sessionDate.trim().slice(0, 24),
        meetingNumber: Math.max(1, Math.min(200, Number(input.meetingNumber) || 1)),
        records: input.records.slice(0, 150),
        recordedByEmail: input.recordedByEmail.trim().toLowerCase().slice(0, 160),
        updatedAt: serverTimestamp(),
        ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `lms_courses/${courseId}/attendance/${id}`);
  }
}

export function subscribeCourseDiscussions(
  courseId: string,
  onData: (rows: LmsDiscussionThread[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'lms_courses', courseId, 'discussions'),
    where('courseId', '==', courseId)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: LmsDiscussionThread[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          courseId,
          title: String(data.title || ''),
          body: String(data.body || ''),
          authorUid: String(data.authorUid || ''),
          authorName: String(data.authorName || ''),
          authorRole: (data.authorRole || 'student') as UserRole,
          pinned: Boolean(data.pinned),
          resolved: Boolean(data.resolved),
          replies: Array.isArray(data.replies) ? (data.replies as LmsDiscussionReply[]) : [],
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      items.sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.createdAt.getTime() - a.createdAt.getTime();
      });
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, `lms_courses/${courseId}/discussions`);
    }
  );
}

export async function createDiscussionThread(
  courseId: string,
  input: {
    title: string;
    body: string;
    authorUid: string;
    authorName: string;
    authorRole: UserRole;
  }
): Promise<void> {
  const path = `lms_courses/${courseId}/discussions`;
  try {
    await addDoc(collection(db, 'lms_courses', courseId, 'discussions'), {
      courseId,
      title: input.title.trim().slice(0, 180),
      body: input.body.trim().slice(0, 4000),
      authorUid: input.authorUid,
      authorName: input.authorName.trim().slice(0, 120),
      authorRole: input.authorRole,
      pinned: false,
      resolved: false,
      replies: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function addDiscussionReply(params: {
  courseId: string;
  thread: LmsDiscussionThread;
  authorUid: string;
  authorName: string;
  authorRole: UserRole;
  body: string;
  isVerifiedAnswer?: boolean;
}): Promise<void> {
  const ref = doc(db, 'lms_courses', params.courseId, 'discussions', params.thread.id);
  const newReply: LmsDiscussionReply = {
    id: `rep-${Date.now().toString(36)}`,
    authorUid: params.authorUid,
    authorName: params.authorName.trim().slice(0, 120),
    authorRole: params.authorRole,
    body: params.body.trim().slice(0, 2000),
    isVerifiedAnswer: Boolean(params.isVerifiedAnswer),
    createdAt: new Date().toISOString(),
  };
  try {
    await updateDoc(ref, {
      replies: [...params.thread.replies, newReply],
      resolved: params.thread.resolved || Boolean(params.isVerifiedAnswer),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `lms_courses/${params.courseId}/discussions/${params.thread.id}`
    );
  }
}

export async function togglePinDiscussion(
  courseId: string,
  threadId: string,
  pinned: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'lms_courses', courseId, 'discussions', threadId), {
      pinned: !pinned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `lms_courses/${courseId}/discussions/${threadId}`
    );
  }
}

export function buildGradebookCsv(params: {
  course: LmsCourse;
  assignments: LmsAssignment[];
  submissions: LmsSubmission[];
  quizzes: LmsQuiz[];
  attempts: LmsQuizAttempt[];
  attendance: LmsAttendanceSession[];
}): string {
  const studentMap = new Map<
    string,
    { name: string; email: string }
  >();

  for (const sub of params.submissions) {
    const key = sub.studentEmail.toLowerCase();
    if (!studentMap.has(key)) {
      studentMap.set(key, { name: sub.studentName, email: sub.studentEmail });
    }
  }
  for (const att of params.attempts) {
    const key = att.studentEmail.toLowerCase();
    if (!studentMap.has(key)) {
      studentMap.set(key, { name: att.studentName, email: att.studentEmail });
    }
  }
  for (const sess of params.attendance) {
    for (const rec of sess.records) {
      const key = rec.studentEmail.toLowerCase();
      if (!studentMap.has(key)) {
        studentMap.set(key, { name: rec.studentName, email: rec.studentEmail });
      }
    }
  }

  const lines = [
    'Kode Kelas,Nama Siswa,Email,Rata-Rata Tugas,Rata-Rata Kuis (%),Jumlah Hadir,Nilai Akhir,Status Sertifikat',
  ];

  for (const [email, rec] of studentMap.entries()) {
    const subs = params.submissions.filter(
      (s) => s.studentEmail.toLowerCase() === email && typeof s.score === 'number'
    );
    const assignAvg = subs.length
      ? Math.round(subs.reduce((a, b) => a + (b.score || 0), 0) / subs.length)
      : 0;
    const atts = params.attempts.filter((a) => a.studentEmail.toLowerCase() === email);
    const quizAvg = atts.length
      ? Math.round(atts.reduce((a, b) => a + b.scorePercent, 0) / atts.length)
      : 0;
    const hadirCount = params.attendance.reduce(
      (acc, sess) =>
        acc +
        (sess.records.some(
          (r) => r.studentEmail.toLowerCase() === email && r.mark === 'hadir'
        )
          ? 1
          : 0),
      0
    );
    const finalScore =
      subs.length && atts.length
        ? Math.round(assignAvg * 0.55 + quizAvg * 0.45)
        : subs.length
          ? assignAvg
          : quizAvg;
    const eligible = finalScore >= 70 ? 'LULUS / E-SERTIFIKAT' : 'DALAM PROSES';
    const csvSafe = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    lines.push(
      [
        csvSafe(params.course.code),
        csvSafe(rec.name),
        csvSafe(rec.email),
        assignAvg,
        quizAvg,
        hadirCount,
        finalScore,
        csvSafe(eligible),
      ].join(',')
    );
  }

  return lines.join('\n');
}

// --- 4. Multi-Role Real-Time Chat (/chat) ---

export function subscribeUserChatThreads(
  email: string,
  onData: (rows: ChatThread[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const cleanEmail = email.trim().toLowerCase();
  const q = query(
    collection(db, 'chat_threads'),
    where('participantEmails', 'array-contains', cleanEmail)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: ChatThread[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title || 'Percakapan'),
          channelType: (data.channelType || 'direct') as ChatChannelType,
          courseId: data.courseId ? String(data.courseId) : undefined,
          participantEmails: Array.isArray(data.participantEmails)
            ? data.participantEmails.map(String)
            : [],
          participantLabels: Array.isArray(data.participantLabels)
            ? data.participantLabels.map(String)
            : [],
          allowedRoles: Array.isArray(data.allowedRoles)
            ? (data.allowedRoles as UserRole[])
            : undefined,
          lastMessageText: String(data.lastMessageText || ''),
          lastSenderEmail: String(data.lastSenderEmail || ''),
          lastSenderName: String(data.lastSenderName || ''),
          lastSenderRole: (data.lastSenderRole || 'student') as UserRole,
          createdByEmail: String(data.createdByEmail || ''),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      items.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'chat_threads');
    }
  );
}

export async function createOrGetChatThread(input: {
  title: string;
  channelType: ChatChannelType;
  participantEmails: string[];
  participantLabels?: string[];
  allowedRoles?: UserRole[];
  courseId?: string;
  createdByEmail: string;
  senderName: string;
  senderRole: UserRole;
  initialMessage?: string;
}): Promise<string> {
  const cleanCreator = input.createdByEmail.trim().toLowerCase();
  const uniqueEmails = Array.from(
    new Set([cleanCreator, ...input.participantEmails.map((e) => e.trim().toLowerCase())].filter(Boolean))
  ).sort();
  if (uniqueEmails.length < 1) {
    throw new Error('Minimal satu email peserta diperlukan untuk ruang obrolan.');
  }

  const threadId =
    input.channelType === 'direct' && uniqueEmails.length === 2
      ? sanitizeId(`dm-${uniqueEmails.join('--')}`)
      : sanitizeId(`chan-${slugify(input.title)}-${Date.now().toString(36)}`);

  const ref = doc(db, 'chat_threads', threadId);
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        title: input.title.trim().slice(0, 160),
        channelType: input.channelType,
        courseId: (input.courseId || '').slice(0, 128),
        participantEmails: uniqueEmails.slice(0, 20),
        participantLabels: (input.participantLabels || uniqueEmails).slice(0, 20),
        allowedRoles: input.allowedRoles || ['admin', 'teacher', 'staff', 'parent', 'student'],
        lastMessageText: (input.initialMessage || 'Ruang diskusi dibuka.').trim().slice(0, 600),
        lastSenderEmail: cleanCreator,
        lastSenderName: input.senderName.trim().slice(0, 120),
        lastSenderRole: input.senderRole,
        createdByEmail: cleanCreator,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (!existing.data()?.participantEmails?.includes(cleanCreator)) {
      await updateDoc(ref, {
        participantEmails: arrayUnion(cleanCreator),
        updatedAt: serverTimestamp(),
      });
    }
    return threadId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `chat_threads/${threadId}`);
    return threadId;
  }
}

export function subscribeChatMessages(
  threadId: string,
  onData: (rows: ChatMessage[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'chat_threads', threadId, 'messages'),
    where('threadId', '==', threadId),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: ChatMessage[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          threadId,
          senderUid: String(data.senderUid || ''),
          senderEmail: String(data.senderEmail || ''),
          senderName: String(data.senderName || ''),
          senderRole: (data.senderRole || 'student') as UserRole,
          body: String(data.body || ''),
          attachmentUrl: data.attachmentUrl ? String(data.attachmentUrl) : undefined,
          createdAt: toDate(data.createdAt),
        };
      });
      items.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, `chat_threads/${threadId}/messages`);
    }
  );
}

export async function sendChatMessage(input: {
  threadId: string;
  senderUid: string;
  senderEmail: string;
  senderName: string;
  senderRole: UserRole;
  body: string;
  attachmentUrl?: string;
}): Promise<void> {
  const cleanBody = input.body.trim().slice(0, 2500);
  const cleanEmail = input.senderEmail.trim().toLowerCase();
  const cleanName = input.senderName.trim().slice(0, 120);
  if (!cleanBody) return;
  try {
    await addDoc(collection(db, 'chat_threads', input.threadId, 'messages'), {
      threadId: input.threadId,
      senderUid: input.senderUid,
      senderEmail: cleanEmail,
      senderName: cleanName,
      senderRole: input.senderRole,
      body: cleanBody,
      attachmentUrl: (input.attachmentUrl || '').trim().slice(0, 1500),
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'chat_threads', input.threadId), {
      lastMessageText: cleanBody.slice(0, 600),
      lastSenderEmail: cleanEmail,
      lastSenderName: cleanName,
      lastSenderRole: input.senderRole,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `chat_threads/${input.threadId}/messages`);
  }
}

// --- 5. Web + Email Notifications ---

export function subscribeUserNotifications(
  email: string,
  onData: (rows: AppNotification[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'notifications'),
    where('recipientEmail', '==', email.trim().toLowerCase()),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: AppNotification[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          recipientEmail: String(data.recipientEmail || ''),
          recipientUid: data.recipientUid ? String(data.recipientUid) : undefined,
          type: (data.type || 'assignment_new') as NotificationType,
          title: String(data.title || ''),
          body: String(data.body || ''),
          targetRoute: String(data.targetRoute || '/class'),
          read: Boolean(data.read),
          emailStatus: (data.emailStatus || 'skipped') as AppNotification['emailStatus'],
          createdByEmail: String(data.createdByEmail || ''),
          createdAt: toDate(data.createdAt),
        };
      });
      items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'notifications');
    }
  );
}

export async function markNotificationRead(notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notifId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notifId}`);
  }
}

export async function dispatchNotificationAndEmail(input: {
  recipientEmail: string;
  recipientUid?: string;
  type: NotificationType;
  title: string;
  body: string;
  targetRoute: string;
  sendEmail?: boolean;
  webhookUrl?: string;
  senderLabel?: string;
}): Promise<{ emailStatus: AppNotification['emailStatus'] }> {
  const recipientEmail = input.recipientEmail.trim().toLowerCase();
  const createdByEmail = auth.currentUser?.email?.trim().toLowerCase();
  if (!recipientEmail.includes('@') || !createdByEmail) return { emailStatus: 'skipped' };

  let emailStatus: AppNotification['emailStatus'] = 'skipped';
  if (input.sendEmail !== false && auth.currentUser) {
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch('/api/notify-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          recipientEmail,
          subject: input.title,
          title: input.title,
          body: input.body,
          targetUrl: input.targetRoute,
          webhookUrl: input.webhookUrl || '',
          senderLabel: input.senderLabel || 'WiyataxLMS Academic Notification',
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        emailStatus?: AppNotification['emailStatus'];
      };
      if (json.emailStatus) emailStatus = json.emailStatus;
    } catch {
      emailStatus = 'failed';
    }
  }

  try {
    await addDoc(collection(db, 'notifications'), {
      recipientEmail,
      ...(input.recipientUid ? { recipientUid: input.recipientUid } : {}),
      type: input.type,
      title: input.title.trim().slice(0, 180),
      body: input.body.trim().slice(0, 600),
      targetRoute: input.targetRoute.trim().slice(0, 200),
      read: false,
      emailStatus,
      createdByEmail,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking fallback
  }

  return { emailStatus };
}

// --- 6. Student Blog & Creator Publications (/u/$user/$judul-tanggal) ---

export function subscribeApprovedStudentPublications(
  onData: (rows: StudentPublication[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'student_publications'),
    where('status', '==', 'approved')
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map(mapStudentPublication);
      items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'student_publications');
    }
  );
}

export function subscribeAllStudentPublications(
  onData: (rows: StudentPublication[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    collection(db, 'student_publications'),
    (snap) => {
      const items = snap.docs.map(mapStudentPublication);
      items.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'student_publications');
    }
  );
}

export function subscribeMyStudentPublications(
  authorUid: string,
  onData: (rows: StudentPublication[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'student_publications'),
    where('authorUid', '==', authorUid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map(mapStudentPublication);
      items.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'student_publications');
    }
  );
}

function mapStudentPublication(d: { id: string; data: () => Record<string, unknown> }): StudentPublication {
  const data = d.data();
  const publishedDate = String(data.publishedDate || new Date().toISOString().slice(0, 10));
  const slug = String(data.slug || d.id);
  const urlSlug = String(data.urlSlug || `${slug}-${publishedDate}`);
  return {
    id: d.id,
    title: String(data.title || ''),
    slug,
    publishedDate,
    urlSlug,
    authorUsername: String(data.authorUsername || ''),
    authorName: String(data.authorName || ''),
    authorUid: String(data.authorUid || ''),
    classGroup: String(data.classGroup || 'Siswa'),
    category: String(data.category || 'Karya Siswa'),
    excerpt: String(data.excerpt || ''),
    content: String(data.content || ''),
    format: (data.format === 'text' ? 'text' : 'html') as StudentPublication['format'],
    coverImage: data.coverImage ? String(data.coverImage) : undefined,
    targetPlacement: (data.targetPlacement || 'creator_page') as StudentPubPlacement,
    status: (data.status || 'draft') as StudentPubStatus,
    reviewerName: data.reviewerName ? String(data.reviewerName) : undefined,
    reviewerNote: data.reviewerNote ? String(data.reviewerNote) : undefined,
    readMinutes: Number(data.readMinutes || 3),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export async function saveStudentPublication(input: {
  id?: string;
  authorUid: string;
  authorName: string;
  authorUsername: string;
  classGroup?: string;
  title: string;
  category: string;
  excerpt: string;
  content: string;
  format?: StudentPublication['format'];
  coverImage?: string;
  status: 'draft' | 'pending_review';
  targetPlacement: StudentPubPlacement;
}): Promise<string> {
  const cleanUser = normalizeUsername(input.authorUsername);
  if (!cleanUser) {
    throw new Error('Atur username profil terlebih dahulu sebelum menyimpan artikel.');
  }
  const todayIso = new Date().toISOString().slice(0, 10);
  const baseSlug = slugify(input.title).slice(0, 120) || 'karya-siswa';
  const slugVal = baseSlug.length >= 3 ? baseSlug : `${baseSlug}-art`;
  const urlSlug = `${slugVal}-${todayIso}`;
  const id = input.id ? sanitizeId(input.id) : sanitizeId(`spub-${cleanUser}-${Date.now().toString(36)}`);
  const plainLen = input.content.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).length;
  const readMinutes = Math.max(1, Math.min(60, Math.ceil(plainLen / 180)));

  const ref = doc(db, 'student_publications', id);
  const existing = await getDoc(ref);
  try {
    const existingData = existing.exists() ? existing.data() : null;
    await setDoc(
      ref,
      {
        title: input.title.trim().slice(0, 180),
        slug: existingData ? String(existingData.slug || slugVal) : slugVal,
        publishedDate: existingData
          ? String(existingData.publishedDate || todayIso)
          : todayIso,
        urlSlug: existingData ? String(existingData.urlSlug || urlSlug) : urlSlug,
        authorUsername: cleanUser,
        authorName: existingData
          ? String(existingData.authorName || input.authorName.trim().slice(0, 120))
          : input.authorName.trim().slice(0, 120),
        authorUid: existingData ? String(existingData.authorUid || input.authorUid) : input.authorUid,
        classGroup: existingData
          ? String(existingData.classGroup || 'Siswa Aktif')
          : (input.classGroup || 'Siswa Aktif').trim().slice(0, 80),
        category: input.category.trim().slice(0, 60),
        excerpt: input.excerpt.trim().slice(0, 420),
        content: input.content.trim().slice(0, 45000),
        format: input.format === 'text' ? 'text' : 'html',
        coverImage: (input.coverImage || '').trim().slice(0, 1000),
        targetPlacement: input.targetPlacement,
        status: input.status,
        readMinutes,
        updatedAt: serverTimestamp(),
        ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
      },
      { merge: true }
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `student_publications/${id}`);
    return id;
  }
}

export async function reviewStudentPublication(input: {
  pubId: string;
  status: 'approved' | 'needs_revision' | 'rejected';
  targetPlacement: StudentPubPlacement;
  reviewerName: string;
  reviewerNote: string;
}): Promise<void> {
  const ref = doc(db, 'student_publications', input.pubId);
  try {
    await updateDoc(ref, {
      status: input.status,
      targetPlacement: input.targetPlacement,
      reviewerName: input.reviewerName.trim().slice(0, 120),
      reviewerNote: input.reviewerNote.trim().slice(0, 600),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `student_publications/${input.pubId}`);
  }
}

// --- 7. Authenticated Public & Internal Comments ---

export function subscribeTargetComments(
  targetType: 'post' | 'student_publication',
  targetId: string,
  onData: (rows: PostComment[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'post_comments'),
    where('targetType', '==', targetType),
    where('targetId', '==', targetId),
    where('status', '==', 'published')
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: PostComment[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          targetType: (data.targetType === 'student_publication' ? 'student_publication' : 'post') as
            | 'post'
            | 'student_publication',
          targetId: String(data.targetId || ''),
          authorUid: String(data.authorUid || ''),
          authorName: String(data.authorName || ''),
          authorRole: (data.authorRole || 'public') as UserRole,
          authorUsername: data.authorUsername ? String(data.authorUsername) : undefined,
          body: String(data.body || ''),
          status: (data.status === 'hidden' ? 'hidden' : 'published') as PostComment['status'],
          createdAt: toDate(data.createdAt),
        };
      });
      items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'post_comments');
    }
  );
}

export async function addTargetComment(input: {
  targetType: 'post' | 'student_publication';
  targetId: string;
  authorUid: string;
  authorName: string;
  authorRole: UserRole;
  authorUsername?: string;
  body: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'post_comments'), {
      targetType: input.targetType,
      targetId: input.targetId,
      authorUid: input.authorUid,
      authorName: input.authorName.trim().slice(0, 120),
      authorRole: input.authorRole,
      ...(input.authorUsername ? { authorUsername: normalizeUsername(input.authorUsername) } : {}),
      body: input.body.trim().slice(0, 1200),
      status: 'published',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'post_comments');
  }
}

export async function hideOrDeleteComment(commentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'post_comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `post_comments/${commentId}`);
  }
}

// --- 8. Open Directory (/direktori) ---

export function subscribeDirectoryEntries(
  userRole: UserRole | null,
  isSignedIn: boolean,
  onData: (rows: DirectoryEntry[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const isStaffMember =
    userRole === 'admin' || userRole === 'teacher' || userRole === 'staff';
  const isInternal =
    isStaffMember || userRole === 'student' || userRole === 'parent';

  const q = isStaffMember
    ? collection(db, 'directory_entries')
    : isInternal
      ? query(collection(db, 'directory_entries'), where('published', '==', true))
      : isSignedIn
        ? query(
            collection(db, 'directory_entries'),
            where('published', '==', true),
            where('visibility', 'in', ['public', 'logged_in_only'])
          )
        : query(
            collection(db, 'directory_entries'),
            where('published', '==', true),
            where('visibility', '==', 'public')
          );

  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || ''),
            category: String(data.category || 'Unit & Pengajar') as DirectoryCategory,
            summary: String(data.summary || ''),
            authorOrUnit: String(data.authorOrUnit || ''),
            resourceUrl: data.resourceUrl ? String(data.resourceUrl) : undefined,
            visibility: String(data.visibility || 'public') as DirectoryVisibility,
            published: data.published !== false,
            createdBy: String(data.createdBy || ''),
            createdAt: toDate(data.createdAt),
            updatedAt: toDate(data.updatedAt),
          };
        })
      );
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'directory_entries');
    }
  );
}

export async function saveDirectoryEntry(
  input: Omit<DirectoryEntry, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<void> {
  const id = input.id ? sanitizeId(input.id) : sanitizeId(`dir-${Date.now().toString(36)}`);
  const ref = doc(db, 'directory_entries', id);
  const existing = await getDoc(ref);
  try {
    await setDoc(
      ref,
      {
        title: input.title.trim().slice(0, 160),
        category: input.category,
        summary: input.summary.trim().slice(0, 600),
        authorOrUnit: input.authorOrUnit.trim().slice(0, 120),
        resourceUrl: (input.resourceUrl || '').trim().slice(0, 1000),
        visibility: input.visibility,
        published: Boolean(input.published),
        createdBy: input.createdBy.trim().toLowerCase().slice(0, 160),
        updatedAt: serverTimestamp(),
        ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `directory_entries/${id}`);
  }
}

export async function deleteDirectoryEntry(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'directory_entries', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `directory_entries/${id}`);
  }
}

// --- 9. Integrated OPAC Library (/opac) ---

export function subscribeOpacBooks(
  onData: (rows: OpacBook[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'opac_books'), where('published', '==', true)),
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || ''),
            author: String(data.author || ''),
            isbn: String(data.isbn || ''),
            ddcCode: String(data.ddcCode || ''),
            category: String(data.category || ''),
            publisher: String(data.publisher || ''),
            publishYear: String(data.publishYear || '2026'),
            shelfLocation: String(data.shelfLocation || ''),
            format: (data.format || 'Fisik') as OpacFormat,
            ebookUrl: data.ebookUrl ? String(data.ebookUrl) : undefined,
            coverUrl: data.coverUrl ? String(data.coverUrl) : undefined,
            totalCopies: Number(data.totalCopies || 1),
            availableCopies: Number(data.availableCopies ?? 1),
            synopsis: String(data.synopsis || ''),
            published: data.published !== false,
            createdAt: toDate(data.createdAt),
            updatedAt: toDate(data.updatedAt),
          };
        })
      );
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'opac_books');
    }
  );
}

export async function saveOpacBook(
  input: Omit<OpacBook, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<void> {
  const id = input.id ? sanitizeId(input.id) : sanitizeId(`opac-${Date.now().toString(36)}`);
  const ref = doc(db, 'opac_books', id);
  const existing = await getDoc(ref);
  try {
    await setDoc(
      ref,
      {
        title: input.title.trim().slice(0, 180),
        author: input.author.trim().slice(0, 140),
        isbn: input.isbn.trim().slice(0, 32),
        ddcCode: input.ddcCode.trim().slice(0, 24),
        category: input.category.trim().slice(0, 80),
        publisher: input.publisher.trim().slice(0, 120),
        publishYear: String(input.publishYear || '2026').trim().slice(0, 8),
        shelfLocation: input.shelfLocation.trim().slice(0, 80),
        format: input.format,
        ebookUrl: (input.ebookUrl || '').trim().slice(0, 1000),
        coverUrl: (input.coverUrl || '').trim().slice(0, 1000),
        totalCopies: Math.max(0, Math.min(500, Number(input.totalCopies) || 0)),
        availableCopies: Math.max(0, Math.min(500, Number(input.availableCopies) || 0)),
        synopsis: input.synopsis.trim().slice(0, 1000),
        published: Boolean(input.published),
        updatedAt: serverTimestamp(),
        ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `opac_books/${id}`);
  }
}

export async function deleteOpacBook(bookId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'opac_books', bookId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `opac_books/${bookId}`);
  }
}

export function subscribeOpacLoans(
  isStaffOrAdmin: boolean,
  requesterUid: string | undefined,
  onData: (rows: OpacLoanRequest[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = isStaffOrAdmin
    ? collection(db, 'opac_loans')
    : query(
        collection(db, 'opac_loans'),
        where('requesterUid', '==', requesterUid || '__none__')
      );
  return onSnapshot(
    q,
    (snap) => {
      const items: OpacLoanRequest[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          bookId: String(data.bookId || ''),
          bookTitle: String(data.bookTitle || ''),
          requesterUid: String(data.requesterUid || ''),
          requesterEmail: String(data.requesterEmail || ''),
          requesterName: String(data.requesterName || ''),
          requesterRole: (data.requesterRole || 'student') as UserRole,
          status: (data.status || 'Menunggu') as OpacLoanStatus,
          notes: data.notes ? String(data.notes) : undefined,
          dueDate: data.dueDate ? String(data.dueDate) : undefined,
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });
      items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'opac_loans');
    }
  );
}

export async function createOpacLoanRequest(input: {
  bookId: string;
  bookTitle: string;
  requesterUid: string;
  requesterEmail: string;
  requesterName: string;
  requesterRole: UserRole;
  notes?: string;
  dueDate?: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'opac_loans'), {
      bookId: input.bookId,
      bookTitle: input.bookTitle.trim().slice(0, 180),
      requesterUid: input.requesterUid,
      requesterEmail: input.requesterEmail.trim().toLowerCase(),
      requesterName: input.requesterName.trim().slice(0, 120),
      requesterRole: input.requesterRole,
      status: 'Menunggu',
      ...(input.notes ? { notes: input.notes.trim().slice(0, 400) } : {}),
      ...(input.dueDate ? { dueDate: input.dueDate.trim().slice(0, 24) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'opac_loans');
  }
}

export async function updateOpacLoanStatus(
  loanId: string,
  status: OpacLoanStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'opac_loans', loanId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `opac_loans/${loanId}`);
  }
}

// --- 10. Journal & Open Thesis Repository (/jurnal) ---

export function subscribeAcademicRepositories(
  onData: (rows: AcademicRepositoryItem[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'academic_repositories'), where('published', '==', true)),
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            repoType: (data.repoType === 'thesis_repository'
              ? 'thesis_repository'
              : 'journal_ojs') as AcademicRepoType,
            title: String(data.title || ''),
            subtitleOrJournal: String(data.subtitleOrJournal || ''),
            authors: String(data.authors || ''),
            year: String(data.year || '2026'),
            facultyOrUnit: String(data.facultyOrUnit || ''),
            abstract: String(data.abstract || ''),
            externalUrl: String(data.externalUrl || ''),
            issnOrIdentifier: String(data.issnOrIdentifier || ''),
            isDummyShowcase: Boolean(data.isDummyShowcase),
            published: data.published !== false,
            createdAt: toDate(data.createdAt),
            updatedAt: toDate(data.updatedAt),
          };
        })
      );
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'academic_repositories');
    }
  );
}

export async function saveAcademicRepoItem(
  input: Omit<AcademicRepositoryItem, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<void> {
  const id = input.id ? sanitizeId(input.id) : sanitizeId(`repo-${Date.now().toString(36)}`);
  const ref = doc(db, 'academic_repositories', id);
  const existing = await getDoc(ref);
  try {
    await setDoc(
      ref,
      {
        repoType: input.repoType,
        title: input.title.trim().slice(0, 200),
        subtitleOrJournal: input.subtitleOrJournal.trim().slice(0, 160),
        authors: input.authors.trim().slice(0, 180),
        year: String(input.year || '2026').trim().slice(0, 8),
        facultyOrUnit: input.facultyOrUnit.trim().slice(0, 120),
        abstract: input.abstract.trim().slice(0, 1500),
        externalUrl: input.externalUrl.trim().slice(0, 1000),
        issnOrIdentifier: input.issnOrIdentifier.trim().slice(0, 64),
        isDummyShowcase: Boolean(input.isDummyShowcase),
        published: Boolean(input.published),
        updatedAt: serverTimestamp(),
        ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `academic_repositories/${id}`);
  }
}

export async function deleteAcademicRepoItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'academic_repositories', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `academic_repositories/${id}`);
  }
}
