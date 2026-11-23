import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type {
  GalleryItem,
  HelpArticle,
  Post,
  RouteView,
  SiteSettings,
  Teacher,
  TenantResolutionPayload,
} from '../types.ts';
import {
  DEFAULT_SITE_SETTINGS,
  INITIAL_GALLERY,
  INITIAL_HELP_ARTICLES,
  INITIAL_POSTS,
  INITIAL_TEACHERS,
  SCHOOL_ASSETS,
} from '../data/seedData.ts';
import { fetchTenantResolution } from '../services/ecosystemService.ts';
import { THEME_PRESETS, type ThemePresetDefinition, type ThemePresetId } from '../utils/themeEngine.ts';

export type DemoLang = 'id' | 'en';
export type DeployMode = 'saas' | 'self_hosted';
export type TenantId = 'k12' | 'university' | 'preschool';

export interface TenantBlueprint {
  id: TenantId;
  shortLabelId: string;
  shortLabelEn: string;
  subdomain: string;
  levelLabelId: string;
  levelLabelEn: string;
  cohortALabelId: string;
  cohortALabelEn: string;
  cohortADescId: string;
  cohortADescEn: string;
  cohortBLabelId: string;
  cohortBLabelEn: string;
  cohortBDescId: string;
  cohortBDescEn: string;
  heroBadgeId: string;
  heroBadgeEn: string;
  heroHeadlineId: string;
  heroHeadlineEn: string;
  heroSubtitleId: string;
  heroSubtitleEn: string;
  heroCtaId: string;
  heroCtaEn: string;
  settings: SiteSettings;
  posts: Post[];
  helpArticles: HelpArticle[];
  teachers: Teacher[];
  gallery: GalleryItem[];
}

export const TENANT_BLUEPRINTS: Record<TenantId, TenantBlueprint> = {
  k12: {
    id: 'k12',
    shortLabelId: 'K-12 · Akademi Global',
    shortLabelEn: 'K-12 · Global Academy',
    subdomain: 'academy.wiyataxlms.cloud',
    levelLabelId: 'Sekolah Terpadu K-12 & STEM',
    levelLabelEn: 'K-12 Integrated & STEM School',
    cohortALabelId: 'Jalur Junior & Fondasi (Grade 1–6)',
    cohortALabelEn: 'Junior Foundation Track (Grade 1–6)',
    cohortADescId:
      'Penguasaan literasi dwibahasa, numerasi terapan, eksplorasi sains terpadu, dan pembentukan karakter kolaboratif.',
    cohortADescEn:
      'Bilingual literacy, applied numeracy, hands-on science discovery, and collaborative character building.',
    cohortBLabelId: 'Jalur Menengah & STEM Lab (Grade 7–12)',
    cohortBLabelEn: 'Secondary & STEM Honors Track (Grade 7–12)',
    cohortBDescId:
      'Kurikulum berbasis proyek, studio pemrograman & robotika, riset ilmiah, serta persiapan masuk perguruan tinggi.',
    cohortBDescEn:
      'Project-based curriculum, coding & robotics studios, academic research, and university readiness mentoring.',
    heroBadgeId: 'WiyataxLMS · Demo K-12 Multi-Tenant & Self-Hosted',
    heroBadgeEn: 'WiyataxLMS · Multi-Tenant SaaS & Self-Hosted Demo',
    heroHeadlineId: 'Platform Portal Akademik & LMS Modern Siap White-Label',
    heroHeadlineEn: 'Modern White-Label Academic Portal & Learning Management System',
    heroSubtitleId:
      'Satu ekosistem digital untuk sekolah, akademi, dan kampus: PPDB online, kalender akademik, portal rapor siswa & wali, Asisten AI FAQ, studio tema dinamis, dan Open REST API.',
    heroSubtitleEn:
      'One unified digital ecosystem for schools and campuses: online admissions, academic calendar, student & guardian portal, AI FAQ assistant, live theme studio, and Open REST APIs.',
    heroCtaId: 'Buka Pendaftaran Online',
    heroCtaEn: 'Open Online Admissions',
    settings: {
      ...DEFAULT_SITE_SETTINGS,
      schoolName: 'Wiyatax Global Academy',
      npsn: 'WX-8804210',
      accreditation: 'Grade A · ISO 21001 Certified',
      curriculum: 'Adaptive Blended LMS Curriculum',
      address: 'Innovation Campus Boulevard No. 88, Jakarta Selatan 12950',
      operatingHours: 'Sen – Sab · 07.30 – 16.00 WIB',
      email: 'admissions@wiyataxlms.dev',
    },
    posts: INITIAL_POSTS,
    helpArticles: INITIAL_HELP_ARTICLES,
    teachers: INITIAL_TEACHERS,
    gallery: INITIAL_GALLERY,
  },
  university: {
    id: 'university',
    shortLabelId: 'Kampus · Institut Teknologi',
    shortLabelEn: 'Higher Ed · Tech Institute',
    subdomain: 'campus.wiyataxlms.cloud',
    levelLabelId: 'Pendidikan Tinggi & Riset (SIAKADCloud)',
    levelLabelEn: 'Higher Education & Research (Campus Cloud)',
    cohortALabelId: 'Program Sarjana (S1 / Undergraduate)',
    cohortALabelEn: 'Undergraduate Programs (B.Sc. / B.Eng.)',
    cohortADescId:
      'Perkuliahan hybrid, KRS digital, laboratorium komputasi awan, magang industri, serta evaluasi capaian mata kuliah.',
    cohortADescEn:
      'Hybrid lectures, digital course enrollment, cloud computing labs, industry internships, and outcome rubrics.',
    cohortBLabelId: 'Pascasarjana & Eksekutif (S2 / Postgraduate)',
    cohortBLabelEn: 'Postgraduate & Executive Track (M.Sc. / MBA)',
    cohortBDescId:
      'Program riset terapan, seminar kolokium fleksibel, dan integrasi API riset dengan sistem akademik eksternal.',
    cohortBDescEn:
      'Applied research seminars, flexible executive modules, and open API integration for institutional analytics.',
    heroBadgeId: 'SIAKADCloud Edition · Tenant Pendidikan Tinggi',
    heroBadgeEn: 'Campus Cloud Edition · Higher Education Tenant',
    heroHeadlineId: 'Portal Akademik Kampus, PMB Online & Sistem Evaluasi Terpadu',
    heroHeadlineEn: 'Unified University Portal, Online Intake & Digital Academic Records',
    heroSubtitleId:
      'Didesain untuk perguruan tinggi, politeknik, dan lembaga pelatihan: penerimaan mahasiswa baru, portal nilai semester, pustaka dokumen digital, dan konektivitas REST API.',
    heroSubtitleEn:
      'Engineered for universities, polytechnics, and training institutes: online intake, semester grade portal, digital document commons, and REST API connectivity.',
    heroCtaId: 'Daftar Jalur PMB Online',
    heroCtaEn: 'Apply via Online Intake',
    settings: {
      ...DEFAULT_SITE_SETTINGS,
      schoolName: 'Wiyatax Institute of Technology',
      npsn: 'PT-0941028',
      accreditation: 'Unggul · International QA',
      curriculum: 'Outcome-Based Education (OBE) & Hybrid LMS',
      address: 'Tech Corridor Campus Hub Blok C-12, Bandung 40132',
      operatingHours: 'Mon – Fri · 08:00 – 17:00 WIB',
      email: 'registrar@campus.wiyataxlms.dev',
      principalName: 'Prof. Dr. Hendra Wijaya, M.T.',
      principalWelcome:
        'Selamat datang di tenant kampus WiyataxLMS — demonstrasi langsung kapabilitas multi-tenant ala SIAKADCloud. Pengelola kampus dapat menyesuaikan identitas fakultas, tema visual, kalender akademik, unduhan KRS/panduan, hingga endpoint API publik.',
      vision:
        'Menjadi institusi pendidikan tinggi digital yang mengintegrasikan riset teknologi terbuka dan tata kelola akademik transparan.',
    },
    posts: INITIAL_POSTS.map((p, idx) =>
      idx === 0
        ? {
            ...p,
            title: 'Penerimaan Mahasiswa Baru (PMB) & Jalur Beasiswa Riset 2026/2027',
            category: 'Pengumuman Kampus',
            excerpt:
              'Wiyatax Institute of Technology membuka pendaftaran Sarjana & Pascasarjana secara daring terintegrasi.',
            authorName: 'Direktorat Admisi Kampus',
          }
        : p
    ),
    helpArticles: INITIAL_HELP_ARTICLES,
    teachers: [
      {
        ...INITIAL_TEACHERS[0],
        name: 'Prof. Dr. Hendra Wijaya, M.T.',
        role: 'Rektor & Pimpinan Akademik',
        qualification: 'Professor of Distributed Systems',
      },
      INITIAL_TEACHERS[1],
      INITIAL_TEACHERS[2],
    ],
    gallery: INITIAL_GALLERY,
  },
  preschool: {
    id: 'preschool',
    shortLabelId: 'PAUD · Early Learning Center',
    shortLabelEn: 'Early Ed · Learning Center',
    subdomain: 'early.wiyataxlms.cloud',
    levelLabelId: 'Pendidikan Anak Usia Dini & Taman Bermain',
    levelLabelEn: 'Early Childhood & Montessori Studio',
    cohortALabelId: 'Kelompok A · Usia Dini Awal (4–5 Tahun)',
    cohortALabelEn: 'Early Years A · Age 4–5 Discovery',
    cohortADescId:
      'Pembiasaan kemandirian positif, stimulasi motorik halus-kasar, eksplorasi sensorik, serta cerita interaktif ramah anak.',
    cohortADescEn:
      'Positive independence habits, fine & gross motor play, sensory exploration, and interactive storytelling.',
    cohortBLabelId: 'Kelompok B · Persiapan Jenjang Dasar (5–6 Tahun)',
    cohortBLabelEn: 'Pre-Primary B · Age 5–6 Readiness',
    cohortBDescId:
      'Penguatan pra-literasi dwibahasa, logika berhitung kontekstual, kolaborasi proyek mini, dan kesiapan sosial menuju SD.',
    cohortBDescEn:
      'Bilingual pre-literacy, contextual early numeracy, mini studio projects, and social readiness for primary school.',
    heroBadgeId: 'Early Learning Tenant · Template Multi-Jenjang',
    heroBadgeEn: 'Early Learning Tenant · Multi-Level Template',
    heroHeadlineId: 'Lingkungan Belajar Hangat, Aman & Terpantau Wali Murid Secara Real-Time',
    heroHeadlineEn: 'Warm, Safe Early Learning Studio Connected Real-Time with Families',
    heroSubtitleId:
      'Contoh konfigurasi tenant PAUD/TK di atas mesin WiyataxLMS: pendaftaran mudah bagi orang tua, rapor perkembangan anak berbasis kode akses unik, dan kalender kegiatan kelas.',
    heroSubtitleEn:
      'Early childhood tenant preset running on WiyataxLMS: effortless family enrollment, unique-code developmental progress reports, and live classroom activity calendars.',
    heroCtaId: 'Formulir Pendaftaran Siswa',
    heroCtaEn: 'Student Enrollment Form',
    settings: {
      ...DEFAULT_SITE_SETTINGS,
      schoolName: 'Wiyatax Early Learning Center',
      npsn: 'EL-3301945',
      accreditation: 'Accredited A · Child-Safe Campus',
      curriculum: 'Play-Based Montessori & STEAM Early Years',
      address: 'Greenwood Garden Avenue No. 14, Yogyakarta 55281',
      operatingHours: 'Mon – Sat · 07:30 – 11:30 WIB',
      email: 'care@early.wiyataxlms.dev',
      principalName: 'Siti Rahmawati, S.Pd., M.Psi.',
      principalWelcome:
        'Selamat datang di demo tenant Early Learning WiyataxLMS. Satu basis kode yang sama dapat dikustomisasi penuh untuk PAUD/TK, SD/SMP/SMA, kursus, hingga kampus — lengkap dengan kontrol warna, tata letak, dan bahasa.',
    },
    posts: INITIAL_POSTS.map((p, idx) =>
      idx === 0
        ? {
            ...p,
            title: 'Pendaftaran Tahun Ajaran Baru Program Early Years & Montessori Play',
            category: 'Info Penerimaan',
            excerpt:
              'Registrasi daring untuk Kelompok A (4–5 Tahun) dan Kelompok B (5–6 Tahun) lengkap dengan jadwal observasi orang tua.',
            authorName: 'Tim Admissions Early Years',
          }
        : p
    ),
    helpArticles: INITIAL_HELP_ARTICLES,
    teachers: [
      {
        ...INITIAL_TEACHERS[0],
        name: 'Siti Rahmawati, S.Pd., M.Psi.',
        role: 'Direktur Program Early Years',
        qualification: 'M.Psi. Developmental Psychology',
        photoUrl: SCHOOL_ASSETS.crest,
      },
      INITIAL_TEACHERS[1],
      INITIAL_TEACHERS[2],
    ],
    gallery: INITIAL_GALLERY,
  },
};

export const DEMO_PORTAL_ACCESS_CODE = 'WX-DEMO-2026';

export interface TourStepItem {
  id: string;
  targetView: RouteView;
  titleId: string;
  titleEn: string;
  descId: string;
  descEn: string;
  ctaId: string;
  ctaEn: string;
}

export const DEMO_TOUR_STEPS: TourStepItem[] = [
  {
    id: 'tour-multi-tenant',
    targetView: 'home',
    titleId: '1. Multi-Tenant & SaaS vs Self-Hosted',
    titleEn: '1. Multi-Tenant & SaaS vs Self-Hosted',
    descId:
      'Ganti tenant (K-12, Kampus, PAUD) dan mode deployment (SaaS Cloud ala SIAKADCloud atau Self-Hosted) langsung dari bilah demo di atas.',
    descEn:
      'Switch institution tenants (K-12, Higher Ed, Early Years) and deployment modes (SaaS Cloud or Self-Hosted) right from the Demo Bar above.',
    ctaId: 'Lihat Beranda Tenant',
    ctaEn: 'Inspect Tenant Home',
  },
  {
    id: 'tour-themes',
    targetView: 'admin',
    titleId: '2. Preset Tema Instan & Studio Tampilan',
    titleEn: '2. Live Theme Presets & Theme Studio',
    descId:
      'Pilih kulit tema SaaS Crisp, Dark Slate, Editorial Academic (WP-style), Campus (Moodle-style), atau Community (WoWonder-style), lalu edit CSS/XML di Admin.',
    descEn:
      'Switch between SaaS Crisp, Dark Slate, Warm Editorial (WP-style), Campus (Moodle-style), or Community (WoWonder-style), or customize CSS/XML in Admin.',
    ctaId: 'Buka Admin & Tema',
    ctaEn: 'Open Admin & Themes',
  },
  {
    id: 'tour-admissions',
    targetView: 'ppdb',
    titleId: '3. Pendaftaran Online & Verifikasi Status',
    titleEn: '3. Online Admissions & Status Tracking',
    descId:
      'Calon siswa mengisi formulir pendaftaran otomatis dengan kode registrasi unik yang tersimpan aman di Firestore.',
    descEn:
      'Applicants submit structured admissions forms and receive instant tracking codes backed by validated Firestore writes.',
    ctaId: 'Coba Formulir Admissions',
    ctaEn: 'Try Admissions Form',
  },
  {
    id: 'tour-portal',
    targetView: 'portal',
    titleId: '4. Portal Siswa & Wali (1-Click Demo Code)',
    titleEn: '4. Student & Guardian Portal (1-Click Demo)',
    descId:
      'Masuk dengan akun Google atau gunakan tombol Demo Access Code untuk langsung melihat contoh rapor, kehadiran, dan catatan mentor.',
    descEn:
      'Sign in via Google or click the built-in Demo Access Code button to inspect attendance metrics, formative rubrics, and advisor notes.',
    ctaId: 'Buka Portal Siswa',
    ctaEn: 'Open Student Portal',
  },
  {
    id: 'tour-ai-api',
    targetView: 'docs',
    titleId: '5. Asisten AI FAQ & Open REST API (/docs)',
    titleEn: '5. Guardrailed AI FAQ & Open REST API (/docs)',
    descId:
      'Uji endpoint JSON /api/public-v1, webhook, CDN Gateway, dan Asisten AI berbasis Gemini dengan pagar pengaman bawaan.',
    descEn:
      'Test live /api/public-v1 JSON endpoints, webhooks, CDN Gateway, and our guardrailed Gemini AI assistant in the Developer Portal.',
    ctaId: 'Buka Dokumentasi API',
    ctaEn: 'Open API Docs',
  },
];

interface DemoContextValue {
  lang: DemoLang;
  setLang: (lang: DemoLang) => void;
  toggleLang: () => void;
  t: (idText: string, enText: string) => string;
  deployMode: DeployMode;
  setDeployMode: (mode: DeployMode) => void;
  tenantId: TenantId;
  setTenantId: (tenant: TenantId) => void;
  tenant: TenantBlueprint;
  themePresetId: ThemePresetId;
  setThemePresetId: (presetId: ThemePresetId) => void;
  activePreset: ThemePresetDefinition;
  isDark: boolean;
  setIsDark: (val: boolean) => void;
  toggleDark: () => void;
  tourOpen: boolean;
  setTourOpen: (open: boolean) => void;
  activeTourIndex: number;
  setActiveTourIndex: (idx: number) => void;
  hasCustomPresetOverride: boolean;
  resetPresetToCms: () => void;
  platformRootDomains: string[];
  saasTargetCname: string;
  resolvedTenantDomain: TenantResolutionPayload['tenantDomain'];
  isDemoHost: boolean;
  refreshTenantResolution: () => Promise<void>;
}

const DemoContext = createContext<DemoContextValue | null>(null);

const STORAGE_LANG_KEY = 'wiyatax_demo_lang';
const STORAGE_MODE_KEY = 'wiyatax_demo_deploy_mode';
const STORAGE_TENANT_KEY = 'wiyatax_demo_tenant';
const STORAGE_PRESET_KEY = 'wiyatax_demo_preset';
const STORAGE_DARK_KEY = 'wiyatax_demo_dark';
const STORAGE_OVERRIDE_KEY = 'wiyatax_demo_preset_override';

export function DemoProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<DemoLang>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_LANG_KEY);
      return saved === 'en' ? 'en' : 'id';
    } catch {
      return 'id';
    }
  });

  const [deployMode, setDeployModeState] = useState<DeployMode>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_MODE_KEY);
      return saved === 'self_hosted' ? 'self_hosted' : 'saas';
    } catch {
      return 'saas';
    }
  });

  const [tenantId, setTenantIdState] = useState<TenantId>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_TENANT_KEY);
      if (saved === 'university' || saved === 'preschool' || saved === 'k12') return saved;
      return 'k12';
    } catch {
      return 'k12';
    }
  });

  const [themePresetId, setThemePresetIdState] = useState<ThemePresetId>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_PRESET_KEY) as ThemePresetId | null;
      if (saved && THEME_PRESETS.some((p) => p.id === saved)) return saved;
      return 'saas-crisp';
    } catch {
      return 'saas-crisp';
    }
  });

  const [hasCustomPresetOverride, setHasCustomPresetOverride] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(STORAGE_OVERRIDE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [isDark, setIsDarkState] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_DARK_KEY);
      if (saved === '1') return true;
      if (saved === '0') return false;
      return false;
    } catch {
      return false;
    }
  });

  const [tourOpen, setTourOpen] = useState(false);
  const [activeTourIndex, setActiveTourIndex] = useState(0);
  const [platformRootDomains, setPlatformRootDomains] = useState<string[]>([
    'orgz.top',
    'wiyataxlms.cloud',
    'wiyatax.edu.id',
    'siakad-cloud.app',
  ]);
  const [saasTargetCname, setSaasTargetCname] = useState('edge.orgz.top');
  const [resolvedTenantDomain, setResolvedTenantDomain] =
    useState<TenantResolutionPayload['tenantDomain']>(null);
  const [isDemoHost, setIsDemoHost] = useState(true);

  const refreshTenantResolution = async () => {
    const payload = await fetchTenantResolution();
    if (!payload) return;
    if (Array.isArray(payload.platformRootDomains) && payload.platformRootDomains.length > 0) {
      setPlatformRootDomains(payload.platformRootDomains);
    }
    if (payload.saasTargetCname) {
      setSaasTargetCname(payload.saasTargetCname);
    }
    setIsDemoHost(payload.isDemoHost);
    setResolvedTenantDomain(payload.tenantDomain);
    if (payload.tenantDomain && !payload.isDemoHost) {
      setDeployModeState(payload.tenantDomain.deployMode);
      setTenantIdState(payload.tenantDomain.presetId);
    }
  };

  useEffect(() => {
    void refreshTenantResolution();
  }, []);

  const setLang = (next: DemoLang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_LANG_KEY, next);
    } catch {
      // ignore
    }
  };

  const toggleLang = () => setLang(lang === 'id' ? 'en' : 'id');

  const setDeployMode = (mode: DeployMode) => {
    setDeployModeState(mode);
    try {
      window.localStorage.setItem(STORAGE_MODE_KEY, mode);
    } catch {
      // ignore
    }
  };

  const setTenantId = (id: TenantId) => {
    setTenantIdState(id);
    try {
      window.localStorage.setItem(STORAGE_TENANT_KEY, id);
    } catch {
      // ignore
    }
  };

  const setThemePresetId = (presetId: ThemePresetId) => {
    const found = THEME_PRESETS.find((p) => p.id === presetId);
    setThemePresetIdState(presetId);
    setHasCustomPresetOverride(true);
    try {
      window.localStorage.setItem(STORAGE_PRESET_KEY, presetId);
      window.localStorage.setItem(STORAGE_OVERRIDE_KEY, '1');
    } catch {
      // ignore
    }
    if (found) {
      setIsDarkState(found.isDark);
      try {
        window.localStorage.setItem(STORAGE_DARK_KEY, found.isDark ? '1' : '0');
      } catch {
        // ignore
      }
    }
  };

  const resetPresetToCms = () => {
    setThemePresetIdState('saas-crisp');
    setHasCustomPresetOverride(false);
    setIsDarkState(false);
    try {
      window.localStorage.removeItem(STORAGE_OVERRIDE_KEY);
      window.localStorage.setItem(STORAGE_PRESET_KEY, 'saas-crisp');
      window.localStorage.setItem(STORAGE_DARK_KEY, '0');
    } catch {
      // ignore
    }
  };

  const setIsDark = (val: boolean) => {
    setIsDarkState(val);
    if (val && themePresetId !== 'dark-slate') {
      setThemePresetIdState('dark-slate');
      setHasCustomPresetOverride(true);
    } else if (!val && themePresetId === 'dark-slate') {
      setThemePresetIdState('saas-crisp');
      setHasCustomPresetOverride(true);
    }
    try {
      window.localStorage.setItem(STORAGE_DARK_KEY, val ? '1' : '0');
    } catch {
      // ignore
    }
  };

  const toggleDark = () => setIsDark(!isDark);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  const activePreset = useMemo(
    () => THEME_PRESETS.find((p) => p.id === themePresetId) || THEME_PRESETS[0],
    [themePresetId]
  );

  const tenant = TENANT_BLUEPRINTS[tenantId] || TENANT_BLUEPRINTS.k12;

  const t = (idText: string, enText: string) => (lang === 'en' ? enText : idText);

  return (
    <DemoContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        t,
        deployMode,
        setDeployMode,
        tenantId,
        setTenantId,
        tenant,
        themePresetId,
        setThemePresetId,
        activePreset,
        isDark,
        setIsDark,
        toggleDark,
        tourOpen,
        setTourOpen,
        activeTourIndex,
        setActiveTourIndex,
        hasCustomPresetOverride,
        resetPresetToCms,
        platformRootDomains,
        saasTargetCname,
        resolvedTenantDomain,
        isDemoHost,
        refreshTenantResolution,
      }}
    >
      {children}
    </DemoContext.Provider>
  );
}

export function useDemo(): DemoContextValue {
  const ctx = useContext(DemoContext);
  if (!ctx) {
    throw new Error('useDemo must be used inside DemoProvider');
  }
  return ctx;
}
