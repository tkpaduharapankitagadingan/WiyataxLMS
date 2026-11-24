export type RouteView =
  | 'home'
  | 'profile'
  | 'news'
  | 'help'
  | 'ppdb'
  | 'portal'
  | 'calendar'
  | 'docs'
  | 'admin'
  | 'class'
  | 'chat'
  | 'creator'
  | 'directory'
  | 'opac'
  | 'journal';

export type UserRole = 'admin' | 'teacher' | 'staff' | 'parent' | 'student' | 'public';

export type PostType = 'news' | 'blog';
export type PostFormat = 'text' | 'html';

export interface Post {
  id: string;
  type: PostType;
  format?: PostFormat;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  content: string;
  coverImage?: string;
  attachments?: string[];
  authorName: string;
  readMinutes: number;
  featured: boolean;
  published: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type HelpCategory =
  | 'Pendaftaran PPDB'
  | 'Jadwal & Seragam'
  | 'Administrasi & Biaya'
  | 'Kegiatan & Keamanan Anak';

export interface HelpArticle {
  id: string;
  category: HelpCategory;
  question: string;
  summary: string;
  answer: string;
  steps: string[];
  order: number;
  published: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Teacher {
  id: string;
  name: string;
  role: string;
  qualification: string;
  bio: string;
  photoUrl?: string;
  order: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type GalleryCategory =
  | 'Kegiatan Belajar'
  | 'Lomba & Prestasi'
  | 'Pentas Seni'
  | 'Lingkungan Sekolah';

export interface GalleryItem {
  id: string;
  title: string;
  caption: string;
  category: GalleryCategory;
  imageUrl: string;
  eventDate: string;
  order: number;
  published: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type PpdbProgramGroup =
  | 'Kelompok A (4-5 Tahun)'
  | 'Kelompok B (5-6 Tahun)';

export type PpdbStatus =
  | 'Menunggu Verifikasi'
  | 'Terverifikasi'
  | 'Diterima';

export interface PpdbRegistration {
  id: string;
  registrationCode: string;
  childName: string;
  nickname: string;
  birthPlace: string;
  birthDate: string;
  gender: 'Laki-laki' | 'Perempuan';
  programGroup: PpdbProgramGroup;
  parentName: string;
  phoneWhatsApp: string;
  address: string;
  notes?: string;
  status: PpdbStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface SiteSettings {
  schoolName: string;
  npsn: string;
  accreditation: string;
  curriculum: string;
  address: string;
  academicYear: string;
  ppdbOpen: boolean;
  operatingHours: string;
  whatsappNumber: string;
  email: string;
  mapsUrl: string;
  principalName: string;
  principalWelcome: string;
  vision: string;
  mission: string[];
  updatedAt: Date;
}

export interface ParsedWordPressItem {
  id: string;
  title: string;
  slug: string;
  type: PostType;
  category: string;
  excerpt: string;
  content: string;
  authorName: string;
  status: string;
  pubDate: string;
  selected: boolean;
}

export interface UserRoleAssignment {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: 'active' | 'suspended';
  classGroup?: string;
  linkedStudentName?: string;
  notes?: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AccessCode {
  id: string;
  code: string;
  role: 'parent' | 'student';
  studentName: string;
  classGroup: 'Kelompok A' | 'Kelompok B';
  reportId?: string;
  active: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export type CdnProvider = 'firebase' | 'r2' | 'cloudinary' | 's3' | 'google_drive' | 'external';
export type BackupMode = 'full' | 'partial' | 'incremental' | 'text_code' | 'media';

export interface CdnConfig {
  activeProvider: CdnProvider;
  customCdnBaseUrl: string;
  cloudinaryCloudName: string;
  cloudinaryUploadPreset: string;
  s3Endpoint: string;
  s3Bucket: string;
  s3PublicBaseUrl: string;
  driveFolderId: string;
  workspaceDomainOnly: boolean;
  allowedWorkspaceDomain: string;
  gatewayEnabled: boolean;
}

export interface BackupConfig {
  enabled: boolean;
  schedule: 'manual' | 'daily' | 'weekly';
  mode: BackupMode;
  targetDriveFolderId: string;
  workspaceAccountHint: string;
  lastRunAt?: string;
  lastIncrementalCursor?: string;
}

export type HomeSectionId =
  | 'hero'
  | 'programs'
  | 'news'
  | 'gallery'
  | 'events'
  | 'downloads'
  | 'map';

export interface ThemeConfig {
  heroBadge: string;
  heroHeadline: string;
  heroSubtitle: string;
  heroCtaLabel: string;
  heroBannerUrl: string;
  heroBannerCaption: string;
  primaryColor: string;
  accentColor: string;
  bgColor: string;
  surfaceColor: string;
  fontDisplay: string;
  fontBody: string;
  layoutOrder: HomeSectionId[];
  customCss: string;
  themeXml: string;
  cdnConfig: CdnConfig;
  backupConfig: BackupConfig;
  updatedBy: string;
  updatedAt: Date;
}

export interface MediaAsset {
  id: string;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  provider: CdnProvider;
  url: string;
  cdnUrl?: string;
  driveFileId?: string;
  r2ObjectKey?: string;
  workspaceAccountEmail?: string;
  category: string;
  isPublicDownload: boolean;
  uploadedBy: string;
  createdAt: Date;
}

export type SchoolEventCategory = 'Akademik' | 'Kegiatan Anak' | 'Parenting' | 'Libur Sekolah';
export type SchoolEventAudience = 'Semua' | 'Kelompok A' | 'Kelompok B' | 'Wali Murid';

export interface SchoolEvent {
  id: string;
  title: string;
  eventDate: string;
  endDate?: string;
  category: SchoolEventCategory;
  location: string;
  description: string;
  audience: SchoolEventAudience;
  published: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface StudentAttendanceSummary {
  hadir: number;
  izin: number;
  sakit: number;
  alpha: number;
}

export interface StudentAssessments {
  nilaiAgamaBudiPekerti: string;
  jatiDiri: string;
  dasarLiterasiSteam: string;
}

export interface StudentReport {
  id: string;
  studentName: string;
  classGroup: 'Kelompok A' | 'Kelompok B';
  semester: string;
  academicYear: string;
  parentEmails: string[];
  studentEmail?: string;
  accessCode?: string;
  attendance: StudentAttendanceSummary;
  assessments: StudentAssessments;
  teacherNotes: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PortalPass {
  accessCode: string;
  role: 'parent' | 'student';
  studentName: string;
  classGroup: 'Kelompok A' | 'Kelompok B';
  semester: string;
  academicYear: string;
  attendance: StudentAttendanceSummary;
  assessments: StudentAssessments;
  teacherNotes: string;
  active: boolean;
  updatedAt: Date;
}

export type TicketCategory =
  | 'PPDB & Pendaftaran'
  | 'Akademik & Rapor'
  | 'Teknis Akun & Portal'
  | 'Administrasi & Umum';

export type TicketStatus = 'open' | 'in_progress' | 'resolved';

export interface TicketMessage {
  sender: string;
  role: 'visitor' | 'parent' | 'student' | 'staff' | 'teacher' | 'admin';
  text: string;
  sentAt: string;
}

export interface SupportTicket {
  id: string;
  ticketCode: string;
  requesterName: string;
  requesterContact: string;
  requesterEmail?: string;
  category: TicketCategory;
  subject: string;
  status: TicketStatus;
  messages: TicketMessage[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ApiKeyRecord {
  id: string;
  label: string;
  keyPrefix: string;
  keyHash: string;
  permissions: string[];
  rateLimitPerMin: number;
  active: boolean;
  usageCount: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface WebhookConfig {
  id: string;
  name: string;
  targetUrl: string;
  events: string[];
  active: boolean;
  deliveryCount: number;
  lastStatus?: string;
  lastTriggeredAt?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SiteStats {
  totalVisits: number;
  todayVisits: number;
  lastDate: string;
  updatedAt: Date;
}

export interface UptimeCheck {
  id: string;
  endpoint: string;
  status: 'up' | 'degraded' | 'down';
  statusCode: number;
  latencyMs: number;
  checkedBy: string;
  createdAt: Date;
}

export interface AuditLog {
  id: string;
  actorEmail: string;
  actorRole: 'admin' | 'teacher' | 'staff';
  action: string;
  targetCollection: string;
  targetId: string;
  summary: string;
  createdAt: Date;
}

export interface BackupJob {
  id: string;
  mode: BackupMode;
  destination: 'google_drive' | 'cloudflare_r2' | 'json_download';
  driveFileId?: string;
  driveAccountEmail?: string;
  r2ObjectKey?: string;
  fileName: string;
  itemCount: number;
  byteSize: number;
  status: 'completed' | 'failed' | 'scheduled';
  triggeredBy: string;
  createdAt: Date;
}

export type DomainRoutingType = 'system_subdomain' | 'custom_domain';

export interface TenantDomainRecord {
  id: string;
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
  createdAt: Date;
  updatedAt: Date;
}

export interface TenantResolutionPayload {
  platform: string;
  platformRootDomains: string[];
  saasTargetCname: string;
  hostname: string;
  resolutionSource: 'kv_cache' | 'firestore' | 'preview_demo' | 'unregistered';
  isDemoHost: boolean;
  kvCacheEnabled: boolean;
  tenantDomain: {
    hostname: string;
    domainType: DomainRoutingType;
    rootDomain?: string;
    subdomainLabel?: string;
    tenantSlug: string;
    presetId: 'k12' | 'university' | 'preschool';
    institutionName: string;
    deployMode: 'saas' | 'self_hosted';
    verificationStatus: 'pending_dns' | 'active';
  } | null;
}

// --- Universal LMS Expansion Types ---

export type DirectoryVisibility = 'public' | 'logged_in_only' | 'internal_only';

export interface FeatureFlagsConfig {
  virtualClass: boolean;
  multiRoleChat: boolean;
  studentBlog: boolean;
  creatorPages: boolean;
  openDirectory: boolean;
  opacLibrary: boolean;
  journalRepo: boolean;
  publicComments: boolean;
  emailNotifications: boolean;
  directoryAccessMode: DirectoryVisibility;
  emailWebhookUrl?: string;
  emailSenderLabel?: string;
  updatedBy: string;
  updatedAt: Date;
}

export interface CreatorProfile {
  username: string;
  ownerUid: string;
  displayName: string;
  headline: string;
  bio: string;
  role: UserRole;
  classOrDept?: string;
  updatedAt: Date;
}

export interface LmsCourseModule {
  id: string;
  title: string;
  summary: string;
  resourceUrl?: string;
  weekLabel: string;
}

export interface LmsCourse {
  id: string;
  code: string;
  title: string;
  subject: string;
  description: string;
  instructorName: string;
  instructorEmail: string;
  cohortLabel: string;
  published: boolean;
  allowSelfEnroll: boolean;
  certificateEnabled: boolean;
  modules: LmsCourseModule[];
  createdAt: Date;
  updatedAt: Date;
}

export interface LmsEnrollment {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  userEmail: string;
  userUid: string;
  displayName: string;
  role: 'instructor' | 'student' | 'observer';
  status: 'active' | 'completed';
  joinedAt: Date;
}

export interface LmsAssignment {
  id: string;
  courseId: string;
  title: string;
  instructions: string;
  dueDate: string;
  maxScore: number;
  attachmentUrl?: string;
  rubricSummary?: string;
  published: boolean;
  createdByEmail: string;
  createdAt: Date;
  updatedAt: Date;
}

export type LmsSubmissionStatus = 'submitted' | 'graded' | 'needs_revision';

export interface LmsSubmission {
  id: string;
  courseId: string;
  assignmentId: string;
  assignmentTitle: string;
  studentUid: string;
  studentEmail: string;
  studentName: string;
  textAnswer?: string;
  submissionUrl?: string;
  fileName?: string;
  storageProvider: 'r2' | 'firebase' | 'google_drive' | 'external_link' | 'text_only';
  score?: number;
  feedback?: string;
  gradedBy?: string;
  status: LmsSubmissionStatus;
  submittedAt: Date;
  updatedAt: Date;
}

export interface LmsQuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  points: number;
}

export interface LmsQuiz {
  id: string;
  courseId: string;
  title: string;
  description: string;
  durationMinutes: number;
  passingScore: number;
  published: boolean;
  questions: LmsQuizQuestion[];
  createdByEmail: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface LmsQuizAttempt {
  id: string;
  courseId: string;
  quizId: string;
  quizTitle: string;
  studentUid: string;
  studentEmail: string;
  studentName: string;
  answers: number[];
  scorePercent: number;
  earnedPoints: number;
  totalPoints: number;
  passed: boolean;
  submittedAt: Date;
}

export type AttendanceMark = 'hadir' | 'izin' | 'sakit' | 'alpha';

export interface LmsAttendanceEntry {
  studentEmail: string;
  studentName: string;
  mark: AttendanceMark;
  note?: string;
}

export interface LmsAttendanceSession {
  id: string;
  courseId: string;
  sessionTitle: string;
  sessionDate: string;
  meetingNumber: number;
  records: LmsAttendanceEntry[];
  recordedByEmail: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface LmsDiscussionReply {
  id: string;
  authorUid: string;
  authorName: string;
  authorRole: UserRole;
  body: string;
  isVerifiedAnswer: boolean;
  createdAt: string;
}

export interface LmsDiscussionThread {
  id: string;
  courseId: string;
  title: string;
  body: string;
  authorUid: string;
  authorName: string;
  authorRole: UserRole;
  pinned: boolean;
  resolved: boolean;
  replies: LmsDiscussionReply[];
  createdAt: Date;
  updatedAt: Date;
}

export type ChatChannelType = 'direct' | 'course' | 'role_channel';

export interface ChatThread {
  id: string;
  title: string;
  channelType: ChatChannelType;
  courseId?: string;
  participantEmails: string[];
  participantLabels: string[];
  allowedRoles?: UserRole[];
  lastMessageText: string;
  lastSenderEmail: string;
  lastSenderName: string;
  lastSenderRole: UserRole;
  createdByEmail: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  senderUid: string;
  senderEmail: string;
  senderName: string;
  senderRole: UserRole;
  body: string;
  attachmentUrl?: string;
  createdAt: Date;
}

export type NotificationType =
  | 'assignment_new'
  | 'assignment_graded'
  | 'quiz_published'
  | 'blog_review'
  | 'chat_message'
  | 'opac_loan';

export type EmailDeliveryStatus = 'not_sent' | 'sent' | 'queued_webhook' | 'skipped' | 'failed';

export interface AppNotification {
  id: string;
  recipientEmail: string;
  recipientUid?: string;
  type: NotificationType;
  title: string;
  body: string;
  targetRoute: string;
  read: boolean;
  emailStatus: EmailDeliveryStatus;
  createdByEmail: string;
  createdAt: Date;
}

export type StudentPubStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'needs_revision'
  | 'rejected';

export type StudentPubPlacement = 'creator_page' | 'main_blog' | 'both';

export interface StudentPublication {
  id: string;
  title: string;
  slug: string;
  publishedDate: string;
  urlSlug: string;
  authorUsername: string;
  authorName: string;
  authorUid: string;
  authorEmail?: string;
  classGroup: string;
  category: string;
  excerpt: string;
  content: string;
  format: PostFormat;
  coverImage?: string;
  targetPlacement: StudentPubPlacement;
  status: StudentPubStatus;
  reviewerName?: string;
  reviewerNote?: string;
  readMinutes: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PostComment {
  id: string;
  targetType: 'post' | 'student_publication';
  targetId: string;
  authorUid: string;
  authorName: string;
  authorRole: UserRole;
  authorUsername?: string;
  body: string;
  status: 'published' | 'hidden';
  createdAt: Date;
}

export type DirectoryCategory =
  | 'Silabus & Kurikulum'
  | 'Karya Siswa'
  | 'Unit & Pengajar'
  | 'Sumber Belajar Terbuka';

export interface DirectoryEntry {
  id: string;
  title: string;
  category: DirectoryCategory;
  summary: string;
  authorOrUnit: string;
  resourceUrl?: string;
  visibility: DirectoryVisibility;
  published: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export type OpacFormat = 'Fisik' | 'E-Book' | 'Hybrid';

export interface OpacBook {
  id: string;
  title: string;
  author: string;
  isbn: string;
  ddcCode: string;
  category: string;
  publisher: string;
  publishYear: string;
  shelfLocation: string;
  format: OpacFormat;
  ebookUrl?: string;
  coverUrl?: string;
  totalCopies: number;
  availableCopies: number;
  synopsis: string;
  published: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type OpacLoanStatus = 'Menunggu' | 'Dipinjam' | 'Dikembalikan' | 'Ditolak';

export interface OpacLoanRequest {
  id: string;
  bookId: string;
  bookTitle: string;
  requesterUid: string;
  requesterEmail: string;
  requesterName: string;
  requesterRole: UserRole;
  status: OpacLoanStatus;
  notes?: string;
  dueDate?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type AcademicRepoType = 'journal_ojs' | 'thesis_repository';

export interface AcademicRepositoryItem {
  id: string;
  repoType: AcademicRepoType;
  title: string;
  subtitleOrJournal: string;
  authors: string;
  year: string;
  facultyOrUnit: string;
  abstract: string;
  externalUrl: string;
  issnOrIdentifier: string;
  isDummyShowcase: boolean;
  published: boolean;
  createdAt: Date;
  updatedAt: Date;
}

