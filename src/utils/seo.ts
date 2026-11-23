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

export function getRoutePath(view: RouteView, post?: Post | null): string {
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
  }
}

export function parseRouteFromLocation(pathname: string): {
  view: RouteView;
  postSlug?: string;
} {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/' || clean === '/beranda') return { view: 'home' };
  if (clean === '/profil' || clean === '/about') return { view: 'profile' };
  if (clean === '/bantuan' || clean === '/help') return { view: 'help' };
  if (clean === '/ppdb' || clean === '/admissions') return { view: 'ppdb' };
  if (clean === '/kalender' || clean === '/calendar') return { view: 'calendar' };
  if (clean === '/portal') return { view: 'portal' };
  if (clean === '/docs' || clean === '/dev') return { view: 'docs' };
  if (clean === '/admin' || clean === '/wp-admin') return { view: 'admin' };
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
}): void {
  const { view, selectedPost, settings, helpArticles, lang = 'id' } = params;
  const origin = window.location.origin;
  const routePath = getRoutePath(view, selectedPost);
  const canonicalUrl = `${origin}${routePath}`;
  const isEn = lang === 'en';

  let title = `${settings.schoolName} — WiyataxLMS Academic Portal`;
  let description = isEn
    ? `White-label academic portal for ${settings.schoolName} (ID ${settings.npsn}): online admissions, academic calendar, student progress reports, AI FAQ, and Open REST API.`
    : `Portal akademik resmi ${settings.schoolName} (ID ${settings.npsn}): pendaftaran online, kalender akademik, portal rapor, asisten AI FAQ, dan Open REST API.`;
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
      ? `Latest institutional announcements, EdTech stories, and academic updates from ${settings.schoolName}.`
      : `Pengumuman akademik, berita kegiatan, dan artikel edukasi terbaru dari ${settings.schoolName}.`;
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
    description = `Multi-role CMS, theme studio, tenant settings, and developer operations console for ${settings.schoolName}.`;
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
