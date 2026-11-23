import type { ParsedWordPressItem, PostType } from '../types.ts';
import { slugify } from '../services/firestoreService.ts';

function stripHtmlAndWpBlocks(raw: string): string {
  return raw
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function getTagText(parent: Element, tagName: string): string {
  const byExact = parent.getElementsByTagName(tagName)[0];
  if (byExact?.textContent) return byExact.textContent.trim();
  const local = tagName.includes(':') ? tagName.split(':')[1] : tagName;
  const all = parent.getElementsByTagName('*');
  for (let i = 0; i < all.length; i += 1) {
    const el = all[i];
    if (el.localName === local && el.textContent) {
      return el.textContent.trim();
    }
  }
  return '';
}

export function parseWordPressBackupFile(fileName: string, fileText: string): ParsedWordPressItem[] {
  const trimmed = fileText.trim();
  if (!trimmed) return [];

  if (fileName.toLowerCase().endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed);
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.posts) ? parsed.posts : [];
    return list
      .filter((entry: Record<string, unknown>) => Boolean(entry.title || entry.post_title))
      .map((entry: Record<string, unknown>, idx: number) => {
        const title = String(entry.title || entry.post_title || `Artikel Arsip ${idx + 1}`).slice(0, 180);
        const rawContent = String(entry.content || entry.post_content || '');
        const cleanContent = stripHtmlAndWpBlocks(rawContent);
        const rawExcerpt = String(entry.excerpt || entry.post_excerpt || '');
        const excerpt = (stripHtmlAndWpBlocks(rawExcerpt) || cleanContent.slice(0, 180) || title).slice(0, 420);
        const category = String(entry.category || 'Arsip Sekolah').slice(0, 60);
        const type: PostType = String(entry.type || '').toLowerCase() === 'blog' ? 'blog' : 'news';

        return {
          id: `wp-json-${idx}-${Date.now()}`,
          title,
          slug: slugify(String(entry.slug || title)),
          type,
          category,
          excerpt: excerpt.length >= 10 ? excerpt : `${title} — Arsip resmi sekolah.`,
          content: cleanContent.length >= 20 ? cleanContent : `${title}\n\n${excerpt}`,
          authorName: String(entry.authorName || entry.author || 'Admin Sekolah').slice(0, 100),
          status: String(entry.status || 'publish'),
          pubDate: String(entry.pubDate || entry.date || ''),
          selected: true,
        };
      });
  }

  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(trimmed, 'text/xml');
  const parseError = xmlDoc.querySelector('parsererror');
  if (parseError) {
    throw new Error('Berkas XML tidak valid. Pastikan file merupakan hasil ekspor WordPress (WXR .xml).');
  }

  const itemNodes = Array.from(xmlDoc.getElementsByTagName('item'));
  const results: ParsedWordPressItem[] = [];

  itemNodes.forEach((item, idx) => {
    const postType = getTagText(item, 'wp:post_type') || 'post';
    if (postType !== 'post' && postType !== 'page') return;

    const title = (getTagText(item, 'title') || `Artikel Arsip ${idx + 1}`).slice(0, 180);
    const rawContent = getTagText(item, 'content:encoded') || getTagText(item, 'description');
    const cleanContent = stripHtmlAndWpBlocks(rawContent);
    if (!title && !cleanContent) return;

    const rawExcerpt = getTagText(item, 'excerpt:encoded');
    const excerpt = (stripHtmlAndWpBlocks(rawExcerpt) || cleanContent.slice(0, 180) || title).slice(0, 420);
    const categoryEl = item.getElementsByTagName('category')[0];
    const category = (categoryEl?.textContent?.trim() || (postType === 'page' ? 'Informasi Sekolah' : 'Berita Sekolah')).slice(0, 60);
    const author = (getTagText(item, 'dc:creator') || 'Admin Sekolah').slice(0, 100);
    const status = getTagText(item, 'wp:status') || 'publish';
    const pubDate = getTagText(item, 'pubDate') || getTagText(item, 'wp:post_date');
    const postSlug = getTagText(item, 'wp:post_name') || title;
    const isBlog = /blog|parenting|artikel|tips|edukasi/i.test(category);

    results.push({
      id: `wp-xml-${idx}-${Date.now()}`,
      title,
      slug: slugify(postSlug),
      type: isBlog ? 'blog' : 'news',
      category,
      excerpt: excerpt.length >= 10 ? excerpt : `${title} — Dipulihkan dari arsip situs sekolah.`,
      content: cleanContent.length >= 20 ? cleanContent : `${title}\n\n${excerpt}`,
      authorName: author,
      status,
      pubDate,
      selected: status === 'publish',
    });
  });

  return results;
}
