export type RouteView =
  | 'home'
  | 'profile'
  | 'news'
  | 'help'
  | 'ppdb'
  | 'portal'
  | 'calendar'
  | 'docs'
  | 'admin';

export type UserRole = 'admin' | 'teacher' | 'staff' | 'parent' | 'student';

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
