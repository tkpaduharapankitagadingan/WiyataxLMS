import type { HelpArticle, Post, RouteView, SiteSettings } from '../types.ts';
import { SCHOOL_ASSETS } from '../data/seedData.ts';

function setMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonicalLink(href: string): void {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function setJsonLd(graph: unknown): void {
  let script = document.getElementById('dynamic-jsonld') as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'dynamic-jsonld';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(graph);
}

export interface ParsedRouteContext {
  view: RouteView;
  postSlug?: string;
  courseId?: string;
  creatorUsername?: string;
  creatorArticleSlug?: string;
}

export function getRoutePath(
  view: RouteView,
  post?: Post | null,
  extra?: { courseId?: string; creatorUsername?: string; creatorArticleSlug?: string }
): string {
  switch (view) {
    case 'home':
      return '/';
    case 'profile':
      return '/profil';
    case 'news':
      return post?.slug ? `/berita/${encodeURIComponent(post.slug)}` : '/berita';
    case 'help':
      return '/bantuan';
    case 'ppdb':
      return '/ppdb';
    case 'calendar':
      return '/kalender';
    case 'portal':
      return '/portal';
    case 'docs':
      return '/docs';
    case 'admin':
      return '/admin';
    case 'class':
      return extra?.courseId ? `/class/${encodeURIComponent(extra.courseId)}` : '/class';
    case 'chat':
      return '/chat';
    case 'creator':
      if (extra?.creatorUsername && extra?.creatorArticleSlug) {
        return `/u/${encodeURIComponent(extra.creatorUsername)}/${encodeURIComponent(extra.creatorArticleSlug)}`;
      }
      if (extra?.creatorUsername) {
        return `/u/${encodeURIComponent(extra.creatorUsername)}`;
      }
      return '/u';
    case 'directory':
      return '/direktori';
    case 'opac':
      return '/opac';
    case 'journal':
      return '/jurnal';
  }
}

export function parseRouteFromLocation(pathname: string): ParsedRouteContext {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/' || clean === '/beranda') return { view: 'home' };
  if (clean === '/profil' || clean === '/about') return { view: 'profile' };
  if (clean === '/bantuan' || clean === '/help') return { view: 'help' };
  if (clean === '/ppdb' || clean === '/admissions') return { view: 'ppdb' };
  if (clean === '/kalender' || clean === '/calendar') return { view: 'calendar' };
  if (clean === '/portal') return { view: 'portal' };
  if (clean === '/docs' || clean === '/dev') return { view: 'docs' };
  if (clean === '/admin' || clean === '/wp-admin') return { view: 'admin' };
  if (clean === '/class' || clean === '/kelas') return { view: 'class' };
  if (clean.startsWith('/class/')) {
    const courseId = decodeURIComponent(clean.slice('/class/'.length));
    return { view: 'class', courseId: courseId || undefined };
  }
  if (clean === '/chat') return { view: 'chat' };
  if (clean === '/direktori' || clean === '/directory') return { view: 'directory' };
  if (clean === '/opac' || clean === '/library' || clean === '/perpustakaan') return { view: 'opac' };
  if (clean === '/jurnal' || clean === '/repository') return { view: 'journal' };
  if (clean === '/u') return { view: 'creator' };
  if (clean.startsWith('/u/')) {
    const rest = clean.slice('/u/'.length).split('/').filter(Boolean);
    const creatorUsername = rest[0] ? decodeURIComponent(rest[0]) : undefined;
    const creatorArticleSlug = rest[1] ? decodeURIComponent(rest[1]) : undefined;
    return { view: 'creator', creatorUsername, creatorArticleSlug };
  }
  if (clean === '/berita' || clean === '/news') return { view: 'news' };
  if (clean.startsWith('/berita/')) {
    const slug = decodeURIComponent(clean.slice('/berita/'.length));
    return { view: 'news', postSlug: slug || undefined };
  }
  return { view: 'home' };
}

export function applyPageSeo(params: {
  view: RouteView;
  selectedPost: Post | null;
  settings: SiteSettings;
  helpArticles: HelpArticle[];
  lang?: 'id' | 'en';
  extraPath?: { courseId?: string; creatorUsername?: string; creatorArticleSlug?: string };
}): void {
  const { view, selectedPost, settings, helpArticles, lang = 'id', extraPath } = params;
  const origin = window.location.origin;
  const routePath = getRoutePath(view, selectedPost, extraPath);
  const canonicalUrl = `${origin}${routePath}`;
  const isEn = lang === 'en';

  let title = `${settings.schoolName} — WiyataxLMS Academic Portal`;
  let description = isEn
    ? `White-label academic portal for ${settings.schoolName} (ID ${settings.npsn}): virtual classroom, OPAC, admissions, student blog, and Open REST API.`
    : `Portal akademik resmi ${settings.schoolName} (ID ${settings.npsn}): kelas virtual, OPAC perpustakaan, PPDB online, blog siswa, dan Open REST API.`;
  let ogType: 'website' | 'article' = 'website';
  let imagePath: string = SCHOOL_ASSETS.hero;
  let robots = 'index, follow';

  if (view === 'profile') {
    title = isEn
      ? `Profile, Faculty & Campus Gallery — ${settings.schoolName}`
      : `Profil, Pendidik & Galeri — ${settings.schoolName}`;
    description = isEn
      ? `Explore institutional vision, curriculum framework, faculty directory, and campus facilities at ${settings.schoolName}.`
      : `Mengenal visi misi, kerangka kurikulum, daftar pendidik, dan dokumentasi lingkungan belajar di ${settings.schoolName}.`;
  } else if (view === 'news' && selectedPost) {
    title = `${selectedPost.title.slice(0, 52)} — ${settings.schoolName}`;
    description = selectedPost.excerpt.slice(0, 158);
    ogType = 'article';
    imagePath = selectedPost.coverImage || SCHOOL_ASSETS.hero;
  } else if (view === 'news') {
    title = isEn
      ? `Campus News & Insights — ${settings.schoolName}`
      : `Berita Akademik & Blog — ${settings.schoolName}`;
    description = isEn
      ? `Latest institutional announcements, student articles, and academic updates from ${settings.schoolName}.`
      : `Pengumuman akademik, berita kegiatan, serta karya tulis siswa & guru di ${settings.schoolName}.`;
  } else if (view === 'class') {
    title = isEn
      ? `Virtual Class (/class) — ${settings.schoolName}`
      : `Kelas Virtual (/class) — ${settings.schoolName}`;
    description = isEn
      ? `Hybrid Virtual Classroom for assignments, auto-graded CBT quizzes, attendance, Q&A discussions, and certificates.`
      : `Kelas virtual hibrida untuk pengumpulan tugas, kuis CBT otomatis, presensi sesi, forum diskusi Q&A, dan e-sertifikat.`;
    robots = 'noindex, nofollow';
  } else if (view === 'chat') {
    title = isEn
      ? `Multi-Role Real-Time Chat — ${settings.schoolName}`
      : `Komunikasi & Chat Lintas Peran — ${settings.schoolName}`;
    description = `Direct and channel communication connecting Faculty, Guardians, Students, Principal, and Staff.`;
    robots = 'noindex, nofollow';
  } else if (view === 'creator') {
    title = extraPath?.creatorUsername
      ? `@${extraPath.creatorUsername} — ${tLabel(isEn, 'Creator Space', 'Ruang Karya Siswa')} · ${settings.schoolName}`
      : `${tLabel(isEn, 'Student Creator Publications', 'Ruang Publikasi Karya Siswa')} — ${settings.schoolName}`;
    description = isEn
      ? `Verified student publications, STEM notes, and creative writing on ${settings.schoolName}.`
      : `Karya tulis, blog riset, dan artikel terkurasi siswa di ${settings.schoolName}.`;
    ogType = extraPath?.creatorArticleSlug ? 'article' : 'website';
  } else if (view === 'directory') {
    title = isEn
      ? `Open Institutional Directory — ${settings.schoolName}`
      : `Direktori Terbuka — ${settings.schoolName}`;
    description = isEn
      ? `Structured academic units, faculty, and verified campus contacts directory.`
      : `Direktori terstruktur unit layanan, pimpinan, pendidik, dan kreator terverifikasi ${settings.schoolName}.`;
  } else if (view === 'opac') {
    title = isEn
      ? `Integrated OPAC Library Catalog — ${settings.schoolName}`
      : `Katalog OPAC Perpustakaan — ${settings.schoolName}`;
    description = isEn
      ? `Search physical & digital books by ISBN, DDC call number, and reserve campus library loans.`
      : `Telusuri koleksi buku fisik dan e-book berdasarkan ISBN, nomor klasifikasi DDC, serta reservasi pinjaman perpustakaan.`;
  } else if (view === 'journal') {
    title = isEn
      ? `Academic Journals & Open Repository — ${settings.schoolName}`
      : `Home Jurnal OJS & Open Repository Skripsi — ${settings.schoolName}`;
    description = isEn
      ? `Portal linking to peer-reviewed Open Journal Systems (OJS) and student thesis repository.`
      : `Akses Home Jurnal Ilmiah (OJS) dan Open Repository Skripsi/Karya Akhir di ${settings.schoolName}.`;
  } else if (view === 'help') {
    title = isEn
      ? `Help Center, AI FAQ & Support Desk — ${settings.schoolName}`
      : `Pusat Bantuan, Asisten AI FAQ & Tiket — ${settings.schoolName}`;
    description = isEn
      ? `Ask the AI FAQ assistant, browse step-by-step guides, or track academic support tickets at ${settings.schoolName}.`
      : `Tanya asisten AI sekolah, panduan pendaftaran, portal siswa, serta layanan tiket bantuan ${settings.schoolName}.`;
  } else if (view === 'ppdb') {
    title = isEn
      ? `Online Admissions ${settings.academicYear} — ${settings.schoolName}`
      : `Pendaftaran Online ${settings.academicYear} — ${settings.schoolName}`;
    description = isEn
      ? `Online admission & student cohort registration for Academic Year ${settings.academicYear} at ${settings.schoolName}.`
      : `Formulir pendaftaran peserta didik baru Tahun Akademik ${settings.academicYear} di ${settings.schoolName}.`;
  } else if (view === 'calendar') {
    title = isEn
      ? `Academic Calendar & Document Center — ${settings.schoolName}`
      : `Kalender Akademik & Pusat Unduhan — ${settings.schoolName}`;
    description = isEn
      ? `Upcoming academic events, exam schedules, and verified downloadable guides from ${settings.schoolName}.`
      : `Agenda kegiatan akademik dan pusat unduhan dokumen resmi dari ${settings.schoolName}.`;
  } else if (view === 'docs') {
    title = isEn
      ? `Open Public API & Developer Docs — ${settings.schoolName}`
      : `Dokumentasi Public API & Developer — ${settings.schoolName}`;
    description = isEn
      ? `Public REST API v1, webhooks, CDN gateway, live playground, and AI Dev Assistant for ${settings.schoolName}.`
      : `Panduan Public REST API v1, webhook, CDN Gateway, playground uji langsung, dan Asisten AI Dev ${settings.schoolName}.`;
    ogType = 'article';
  } else if (view === 'portal') {
    title = isEn
      ? `Student & Guardian Portal — ${settings.schoolName}`
      : `Portal Wali Murid & Siswa — ${settings.schoolName}`;
    description = isEn
      ? `Secure access to attendance records, formative evaluations, and academic schedules for ${settings.schoolName}.`
      : `Akses rapor perkembangan belajar, kehadiran, dan agenda kelas ${settings.schoolName}.`;
    robots = 'noindex, nofollow';
  } else if (view === 'admin') {
    title = `Admin CMS Studio — ${settings.schoolName}`;
    description = `Multi-role CMS, theme studio, Universal LMS switches, and developer console for ${settings.schoolName}.`;
    robots = 'noindex, nofollow';
  }

  const absoluteImage = imagePath.startsWith('http') ? imagePath : `${origin}${imagePath}`;

  document.documentElement.lang = lang;
  document.title = title;
  setMetaTag('name', 'description', description);
  setMetaTag('name', 'robots', robots);
  setCanonicalLink(canonicalUrl);

  setMetaTag('property', 'og:type', ogType);
  setMetaTag('property', 'og:url', canonicalUrl);
  setMetaTag('property', 'og:title', title);
  setMetaTag('property', 'og:description', description);
  setMetaTag('property', 'og:image', absoluteImage);
  setMetaTag('property', 'og:site_name', settings.schoolName);

  setMetaTag('name', 'twitter:card', 'summary_large_image');
  setMetaTag('name', 'twitter:title', title);
  setMetaTag('name', 'twitter:description', description);
  setMetaTag('name', 'twitter:image', absoluteImage);

  const schoolNode = {
    '@type': ['EducationalOrganization', 'School'],
    '@id': `${origin}/#organization`,
    name: settings.schoolName,
    url: origin,
    email: settings.email,
    description: settings.vision,
    logo: `${origin}/wiyatax-logo.svg`,
    image: `${origin}${SCHOOL_ASSETS.hero}`,
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: settings.email,
      availableLanguage: ['Indonesian', 'English'],
    },
    address: {
      '@type': 'PostalAddress',
      streetAddress: settings.address,
      addressCountry: 'ID',
    },
    sameAs: settings.mapsUrl ? [settings.mapsUrl] : undefined,
  };

  const breadcrumbItems: Array<{ '@type': string; position: number; name: string; item: string }> = [
    { '@type': 'ListItem', position: 1, name: isEn ? 'Home' : 'Beranda', item: `${origin}/` },
  ];

  if (view === 'profile') {
    breadcrumbItems.push({ '@type': 'ListItem', position: 2, name: isEn ? 'Profile' : 'Profil', item: `${origin}/profil` });
  } else if (view === 'news') {
    breadcrumbItems.push({ '@type': 'ListItem', position: 2, name: isEn ? 'News & Blog' : 'Berita & Blog', item: `${origin}/berita` });
    if (selectedPost) {
      breadcrumbItems.push({ '@type': 'ListItem', position: 3, name: selectedPost.title, item: canonicalUrl });
    }
  } else if (view === 'opac') {
    breadcrumbItems.push({ '@type': 'ListItem', position: 2, name: 'OPAC', item: `${origin}/opac` });
  } else if (view === 'journal') {
    breadcrumbItems.push({ '@type': 'ListItem', position: 2, name: 'Jurnal & Repository', item: `${origin}/jurnal` });
  } else if (view === 'directory') {
    breadcrumbItems.push({ '@type': 'ListItem', position: 2, name: 'Direktori', item: `${origin}/direktori` });
  } else if (view === 'help') {
    breadcrumbItems.push({ '@type': 'ListItem', position: 2, name: isEn ? 'Help & AI FAQ' : 'Pusat Bantuan & AI FAQ', item: `${origin}/bantuan` });
  } else if (view === 'ppdb') {
    breadcrumbItems.push({ '@type': 'ListItem', position: 2, name: isEn ? 'Admissions' : 'Pendaftaran', item: `${origin}/ppdb` });
  } else if (view === 'calendar') {
    breadcrumbItems.push({ '@type': 'ListItem', position: 2, name: isEn ? 'Calendar & Downloads' : 'Kalender & Unduhan', item: `${origin}/kalender` });
  } else if (view === 'docs') {
    breadcrumbItems.push({ '@type': 'ListItem', position: 2, name: 'API Docs', item: `${origin}/docs` });
  }

  const graph: Array<Record<string, unknown>> = [
    schoolNode,
    {
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbItems,
    },
  ];

  if (view === 'docs') {
    graph.push({
      '@type': 'TechArticle',
      headline: `Public REST API & Developer Guide — ${settings.schoolName}`,
      description,
      url: canonicalUrl,
      author: { '@id': `${origin}/#organization` },
      publisher: { '@id': `${origin}/#organization` },
      about: {
        '@type': 'WebAPI',
        name: `${settings.schoolName} Public REST API v1`,
        documentation: canonicalUrl,
        provider: { '@id': `${origin}/#organization` },
      },
    });
  }

  if ((view === 'help' || view === 'home') && helpArticles.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: helpArticles.map((art) => ({
        '@type': 'Question',
        name: art.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `${art.answer}${art.steps.length > 0 ? ` Steps: ${art.steps.join('; ')}` : ''}`,
        },
      })),
    });
  }

  if (view === 'news' && selectedPost) {
    graph.push({
      '@type': selectedPost.type === 'blog' ? 'BlogPosting' : 'NewsArticle',
      headline: selectedPost.title,
      description: selectedPost.excerpt,
      image: [absoluteImage],
      datePublished: selectedPost.createdAt.toISOString(),
      dateModified: selectedPost.updatedAt.toISOString(),
      author: {
        '@type': 'Person',
        name: selectedPost.authorName,
      },
      publisher: { '@id': `${origin}/#organization` },
      mainEntityOfPage: canonicalUrl,
    });
  }

  setJsonLd({
    '@context': 'https://schema.org',
    '@graph': graph,
  });
}

function tLabel(isEn: boolean, en: string, id: string): string {
  return isEn ? en : id;
}
