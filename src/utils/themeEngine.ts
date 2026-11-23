import type { HomeSectionId, ThemeConfig } from '../types.ts';
import { SCHOOL_ASSETS } from '../data/seedData.ts';

export const DEFAULT_LAYOUT_ORDER: HomeSectionId[] = [
  'hero',
  'programs',
  'news',
  'gallery',
  'events',
  'downloads',
  'map',
];

export type ThemePresetId =
  | 'saas-crisp'
  | 'dark-slate'
  | 'editorial-academic'
  | 'campus-moodle'
  | 'social-wowonder';

export interface ThemePresetDefinition {
  id: ThemePresetId;
  name: string;
  taglineId: string;
  taglineEn: string;
  styleOrigin: string;
  isDark: boolean;
  primaryColor: string;
  accentColor: string;
  bgColor: string;
  surfaceColor: string;
  textColor: string;
  mutedColor: string;
  borderColor: string;
  fontDisplay: string;
  fontBody: string;
  radiusScale: string;
  customCss: string;
}

export const THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: 'saas-crisp',
    name: 'SaaS Modern Crisp',
    taglineId: 'Bersih, cepat, terstruktur ala SIAKADCloud & dashboard modern',
    taglineEn: 'Crisp, fast SaaS academic design with Indigo & Sky highlights',
    styleOrigin: 'SaaS Cloud Default',
    isDark: false,
    primaryColor: '#4F46E5',
    accentColor: '#0284C7',
    bgColor: '#F8FAFC',
    surfaceColor: '#FFFFFF',
    textColor: '#0F172A',
    mutedColor: '#475569',
    borderColor: '#E2E8F0',
    fontDisplay: 'Outfit',
    fontBody: 'Plus Jakarta Sans',
    radiusScale: '12px',
    customCss: `/* Preset: SaaS Modern Crisp (WiyataxLMS Default) */
.school-hero-card { transition: transform 180ms ease; }`,
  },
  {
    id: 'dark-slate',
    name: 'Midnight Slate Dark',
    taglineId: 'Mode gelap kontras tinggi untuk administrator & mahasiswa',
    taglineEn: 'High-contrast dark mode engineered for focused LMS sessions',
    styleOrigin: 'SaaS Dark Mode',
    isDark: true,
    primaryColor: '#6366F1',
    accentColor: '#38BDF8',
    bgColor: '#0F172A',
    surfaceColor: '#1E293B',
    textColor: '#F8FAFC',
    mutedColor: '#94A3B8',
    borderColor: '#334155',
    fontDisplay: 'Outfit',
    fontBody: 'Plus Jakarta Sans',
    radiusScale: '12px',
    customCss: `/* Preset: Midnight Slate Dark */
.school-hero-card { transition: transform 180ms ease; }`,
  },
  {
    id: 'editorial-academic',
    name: 'Warm Editorial Academic',
    taglineId: 'Palet krem hangat, navy institusional, & tipografi klasik serif',
    taglineEn: 'Warm paper canvas with deep academic navy and editorial serif',
    styleOrigin: 'WP Academic Theme',
    isDark: false,
    primaryColor: '#1E3A8A',
    accentColor: '#926318',
    bgColor: '#FAF8F4',
    surfaceColor: '#FFFFFF',
    textColor: '#1C1917',
    mutedColor: '#57534E',
    borderColor: '#E6E1D5',
    fontDisplay: 'Playfair Display',
    fontBody: 'Plus Jakarta Sans',
    radiusScale: '12px',
    customCss: `/* Preset: Warm Editorial Academic (WordPress Institutional Style) */
.school-hero-card { transition: transform 180ms ease; }`,
  },
  {
    id: 'campus-moodle',
    name: 'Classic Campus Orange',
    taglineId: 'Nuansa kampus modular terstruktur ala portal e-learning klasik',
    taglineEn: 'Modular campus LMS look with cobalt & warm amber accents',
    styleOrigin: 'Moodle Campus Skin',
    isDark: false,
    primaryColor: '#0F4C81',
    accentColor: '#EA580C',
    bgColor: '#F1F5F9',
    surfaceColor: '#FFFFFF',
    textColor: '#0F172A',
    mutedColor: '#475569',
    borderColor: '#CBD5E1',
    fontDisplay: 'Outfit',
    fontBody: 'Plus Jakarta Sans',
    radiusScale: '8px',
    customCss: `/* Preset: Classic Campus Orange (Moodle-Inspired Modular Theme) */
.school-hero-card { border-radius: 8px; }`,
  },
  {
    id: 'social-wowonder',
    name: 'Community Social Teal',
    taglineId: 'Gaya komunitas kampus interaktif dengan aksen emerald & teal',
    taglineEn: 'Energetic community LMS skin with emerald-teal highlights',
    styleOrigin: 'WoWonder Social Skin',
    isDark: false,
    primaryColor: '#0D9488',
    accentColor: '#2563EB',
    bgColor: '#F0FDFA',
    surfaceColor: '#FFFFFF',
    textColor: '#134E4A',
    mutedColor: '#475569',
    borderColor: '#CCFBF1',
    fontDisplay: 'Outfit',
    fontBody: 'Plus Jakarta Sans',
    radiusScale: '16px',
    customCss: `/* Preset: Community Social Teal (WoWonder-Inspired Community Theme) */
.school-hero-card { border-radius: 16px; }`,
  },
];

export const DEFAULT_THEME_CONFIG: ThemeConfig = {
  heroBadge: 'WiyataxLMS · Multi-Tenant SaaS & Self-Hosted Ready',
  heroHeadline: 'Modern White-Label Academic Portal & Learning Management System',
  heroSubtitle:
    'Launch a unified digital campus in minutes—complete with Online Admissions, Live Calendar, Student & Guardian Progress Portal, Theme Studio, AI FAQ Assistant, and Open REST APIs.',
  heroCtaLabel: 'Open Admissions',
  heroBannerUrl: SCHOOL_ASSETS.hero,
  heroBannerCaption:
    'Fig. 1 — WiyataxLMS digital campus hub supporting Multi-Tenant SaaS Cloud & Self-Hosted deployments.',
  primaryColor: '#4F46E5',
  accentColor: '#0284C7',
  bgColor: '#F8FAFC',
  surfaceColor: '#FFFFFF',
  fontDisplay: 'Outfit',
  fontBody: 'Plus Jakarta Sans',
  layoutOrder: DEFAULT_LAYOUT_ORDER,
  customCss: `/* Custom Institutional CSS Rules */
.school-hero-card {
  transition: transform 180ms ease;
}`,
  themeXml: '',
  cdnConfig: {
    activeProvider: 'firebase',
    customCdnBaseUrl: '',
    cloudinaryCloudName: '',
    cloudinaryUploadPreset: '',
    s3Endpoint: '',
    s3Bucket: '',
    s3PublicBaseUrl: '',
    driveFolderId: '',
    workspaceDomainOnly: false,
    allowedWorkspaceDomain: 'wiyataxlms.dev',
    gatewayEnabled: true,
  },
  backupConfig: {
    enabled: false,
    schedule: 'weekly',
    mode: 'full',
    targetDriveFolderId: '',
    workspaceAccountHint: 'admin@wiyataxlms.dev',
  },
  updatedBy: 'system@wiyataxlms.dev',
  updatedAt: new Date(),
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function serializeThemeToXml(theme: ThemeConfig): string {
  const sectionsXml = theme.layoutOrder
    .map((id) => `    <section id="${escapeXml(id)}" />`)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<theme version="2.0" platform="WiyataxLMS">
  <colors>
    <primary>${escapeXml(theme.primaryColor)}</primary>
    <accent>${escapeXml(theme.accentColor)}</accent>
    <background>${escapeXml(theme.bgColor)}</background>
    <surface>${escapeXml(theme.surfaceColor)}</surface>
  </colors>
  <typography>
    <displayFont>${escapeXml(theme.fontDisplay)}</displayFont>
    <bodyFont>${escapeXml(theme.fontBody)}</bodyFont>
  </typography>
  <hero>
    <badge>${escapeXml(theme.heroBadge)}</badge>
    <headline>${escapeXml(theme.heroHeadline)}</headline>
    <subtitle>${escapeXml(theme.heroSubtitle)}</subtitle>
    <ctaLabel>${escapeXml(theme.heroCtaLabel)}</ctaLabel>
    <bannerUrl>${escapeXml(theme.heroBannerUrl)}</bannerUrl>
    <bannerCaption>${escapeXml(theme.heroBannerCaption)}</bannerCaption>
  </hero>
  <layout>
${sectionsXml}
  </layout>
</theme>`;
}

DEFAULT_THEME_CONFIG.themeXml = serializeThemeToXml(DEFAULT_THEME_CONFIG);

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function parseThemeXml(xmlText: string): {
  valid: boolean;
  error?: string;
  patch?: Partial<ThemeConfig>;
} {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'application/xml');
    const parseErr = doc.querySelector('parsererror');
    if (parseErr) {
      return {
        valid: false,
        error: parseErr.textContent?.trim() || 'Invalid theme XML format.',
      };
    }

    const root = doc.documentElement;
    if (!root || root.nodeName !== 'theme') {
      return {
        valid: false,
        error: 'Root XML element must be <theme>.',
      };
    }

    const readTag = (tag: string): string | undefined => {
      const el = root.querySelector(tag);
      const val = el?.textContent?.trim();
      return val ? val : undefined;
    };

    const patch: Partial<ThemeConfig> = {};

    const primary = readTag('colors > primary');
    const accent = readTag('colors > accent');
    const bg = readTag('colors > background');
    const surface = readTag('colors > surface');
    if (primary && HEX_COLOR_RE.test(primary)) patch.primaryColor = primary;
    if (accent && HEX_COLOR_RE.test(accent)) patch.accentColor = accent;
    if (bg && HEX_COLOR_RE.test(bg)) patch.bgColor = bg;
    if (surface && HEX_COLOR_RE.test(surface)) patch.surfaceColor = surface;

    const displayFont = readTag('typography > displayFont');
    const bodyFont = readTag('typography > bodyFont');
    if (displayFont) patch.fontDisplay = displayFont.slice(0, 80);
    if (bodyFont) patch.fontBody = bodyFont.slice(0, 80);

    const badge = readTag('hero > badge');
    const headline = readTag('hero > headline');
    const subtitle = readTag('hero > subtitle');
    const ctaLabel = readTag('hero > ctaLabel');
    const bannerUrl = readTag('hero > bannerUrl');
    const bannerCaption = readTag('hero > bannerCaption');
    if (badge) patch.heroBadge = badge.slice(0, 160);
    if (headline) patch.heroHeadline = headline.slice(0, 220);
    if (subtitle) patch.heroSubtitle = subtitle.slice(0, 500);
    if (ctaLabel) patch.heroCtaLabel = ctaLabel.slice(0, 60);
    if (bannerUrl) patch.heroBannerUrl = bannerUrl.slice(0, 1000);
    if (bannerCaption) patch.heroBannerCaption = bannerCaption.slice(0, 260);

    const validSections = new Set<HomeSectionId>(DEFAULT_LAYOUT_ORDER);
    const parsedSections: HomeSectionId[] = [];
    root.querySelectorAll('layout > section').forEach((node) => {
      const id = node.getAttribute('id') as HomeSectionId | null;
      if (id && validSections.has(id) && !parsedSections.includes(id)) {
        parsedSections.push(id);
      }
    });
    if (parsedSections.length > 0) {
      for (const s of DEFAULT_LAYOUT_ORDER) {
        if (!parsedSections.includes(s)) parsedSections.push(s);
      }
      patch.layoutOrder = parsedSections;
    }

    return { valid: true, patch };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Failed to parse theme XML.',
    };
  }
}

export function sanitizeCustomCss(rawCss: string): string {
  return rawCss
    .replace(/<\/?style[^>]*>/gi, '')
    .replace(/<\/?script[^>]*>/gi, '')
    .replace(/@import\s+[^;]+;?/gi, '/* @import blocked for security */')
    .replace(/expression\s*\([^)]*\)/gi, 'none')
    .replace(/javascript\s*:/gi, '')
    .replace(/-moz-binding\s*:[^;]+;?/gi, '')
    .replace(/behavior\s*:[^;]+;?/gi, '')
    .slice(0, 20000);
}

export function sanitizeHtmlContent(rawHtml: string): string {
  if (!rawHtml) return '';
  if (typeof DOMParser === 'undefined') {
    return rawHtml
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/on\w+="[^"]*"/gi, '');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');

  const blockedTags = ['script', 'iframe', 'object', 'embed', 'form', 'style', 'meta', 'link', 'base'];
  blockedTags.forEach((tag) => {
    doc.body.querySelectorAll(tag).forEach((el) => el.remove());
  });

  doc.body.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim().toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
      }
      if ((name === 'href' || name === 'src') && val.startsWith('javascript:')) {
        el.removeAttribute(attr.name);
      }
    }
  });

  return doc.body.innerHTML;
}

export function buildThemeCssVariables(
  theme: ThemeConfig,
  preset?: ThemePresetDefinition | null
): string {
  const primary = preset?.primaryColor || theme.primaryColor;
  const accent = preset?.accentColor || theme.accentColor;
  const bg = preset?.bgColor || theme.bgColor;
  const surface = preset?.surfaceColor || theme.surfaceColor;
  const text = preset?.textColor || (preset?.isDark ? '#F8FAFC' : '#0F172A');
  const muted = preset?.mutedColor || (preset?.isDark ? '#94A3B8' : '#475569');
  const border = preset?.borderColor || (preset?.isDark ? '#334155' : '#E2E8F0');
  const displayFont = (preset?.fontDisplay || theme.fontDisplay).replace(/'/g, '');
  const bodyFont = (preset?.fontBody || theme.fontBody).replace(/'/g, '');

  return `
:root {
  --school-primary: ${primary};
  --school-accent: ${accent};
  --school-bg: ${bg};
  --school-surface: ${surface};
  --school-text: ${text};
  --school-muted: ${muted};
  --school-border: ${border};
  --font-display: '${displayFont}', 'Outfit', Georgia, serif;
  --font-serif: '${displayFont}', 'Outfit', Georgia, serif;
  --font-sans: '${bodyFont}', 'Plus Jakarta Sans', system-ui, sans-serif;
}
body {
  background-color: var(--school-bg);
  color: var(--school-text);
  font-family: var(--font-sans);
}
${sanitizeCustomCss(theme.customCss || '')}
${sanitizeCustomCss(preset?.customCss || '')}
`.trim();
}
