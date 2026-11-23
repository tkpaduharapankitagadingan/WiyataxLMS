import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Bold,
  Code2,
  Eye,
  FileText,
  Heading2,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  UploadCloud,
} from 'lucide-react';
import type { CdnConfig, MediaAsset, PostFormat } from '../types.ts';
import { sanitizeHtmlContent } from '../utils/themeEngine.ts';
import { uploadSchoolMediaFile } from '../services/driveAndMediaService.ts';
import { saveMediaAssetRecord } from '../services/ecosystemService.ts';

interface RichTextEditorProps {
  value: string;
  format: PostFormat;
  onChange: (nextValue: string, nextFormat: PostFormat) => void;
  cdnConfig: CdnConfig;
  mediaAssets: MediaAsset[];
  driveAccessToken: string | null;
  driveAccountEmail: string | null;
  uploaderEmail: string;
}

export function RichTextEditor({
  value,
  format,
  onChange,
  cdnConfig,
  mediaAssets,
  driveAccessToken,
  driveAccountEmail,
  uploaderEmail,
}: RichTextEditorProps) {
  const [showSource, setShowSource] = useState(false);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const editorRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Convert plain text paragraphs to HTML when switching into WYSIWYG if needed
  const normalizedHtml =
    format === 'html'
      ? sanitizeHtmlContent(value)
      : value
          .split(/\n{2,}/)
          .filter(Boolean)
          .map((p) => `<p>${p.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`)
          .join('');

  useEffect(() => {
    if (!showSource && editorRef.current && editorRef.current.innerHTML !== normalizedHtml) {
      editorRef.current.innerHTML = normalizedHtml;
    }
  }, [showSource, normalizedHtml]);

  const syncFromVisual = () => {
    if (!editorRef.current) return;
    const clean = sanitizeHtmlContent(editorRef.current.innerHTML);
    onChange(clean, 'html');
  };

  const execCmd = (command: string, commandVal?: string) => {
    if (showSource) return;
    editorRef.current?.focus();
    document.execCommand(command, false, commandVal);
    syncFromVisual();
  };

  const insertHtmlSnippet = (snippet: string) => {
    if (showSource) {
      onChange(`${value}\n${snippet}`, 'html');
      return;
    }
    editorRef.current?.focus();
    document.execCommand('insertHTML', false, snippet);
    syncFromVisual();
  };

  const handleInsertAsset = (asset: {
    title: string;
    fileName: string;
    mimeType: string;
    url: string;
  }) => {
    const safeTitle = asset.title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    if (asset.mimeType.startsWith('image/')) {
      insertHtmlSnippet(
        `<figure class="my-4"><img src="${asset.url}" alt="${safeTitle}" style="max-width:100%;border-radius:8px;" /><figcaption style="font-size:12px;color:#57534E;">${safeTitle}</figcaption></figure>`
      );
    } else if (asset.mimeType.startsWith('video/')) {
      insertHtmlSnippet(
        `<div class="my-4"><video controls src="${asset.url}" style="max-width:100%;border-radius:8px;"></video><p style="font-size:12px;color:#57534E;">Video: ${safeTitle}</p></div>`
      );
    } else if (asset.mimeType.startsWith('audio/')) {
      insertHtmlSnippet(
        `<div class="my-4"><audio controls src="${asset.url}" style="width:100%;"></audio><p style="font-size:12px;color:#57534E;">Audio: ${safeTitle}</p></div>`
      );
    } else {
      insertHtmlSnippet(
        `<p><a href="${asset.url}" target="_blank" rel="noopener noreferrer">Unduh Dokumen: ${safeTitle} (${asset.fileName})</a></p>`
      );
    }
    setShowMediaPicker(false);
  };

  const handleDirectUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const res = await uploadSchoolMediaFile({
        file,
        category: 'Lampiran Artikel',
        cdnConfig,
        driveAccessToken,
        driveAccountEmail,
      });
      const finalUrl = res.cdnUrl || res.url;
      await saveMediaAssetRecord({
        title: file.name.replace(/\.[^.]+$/, ''),
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        provider: res.provider,
        url: res.url,
        cdnUrl: res.cdnUrl,
        driveFileId: res.driveFileId,
        workspaceAccountEmail: res.workspaceAccountEmail,
        category: 'Lampiran Artikel',
        isPublicDownload: true,
        uploadedBy: uploaderEmail,
      });
      handleInsertAsset({
        title: file.name,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        url: finalUrl,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal mengunggah berkas.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="border border-[#D6CEBE] rounded-lg bg-white overflow-hidden">
      {/* Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#F2EFE9] border-b border-[#E2DDD3]">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            disabled={showSource}
            onClick={() => execCmd('formatBlock', 'h2')}
            title="Subjudul (H2)"
            className="p-1.5 rounded hover:bg-white text-[#1C1917] disabled:opacity-40 cursor-pointer"
          >
            <Heading2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={showSource}
            onClick={() => execCmd('bold')}
            title="Tebal"
            className="p-1.5 rounded hover:bg-white text-[#1C1917] disabled:opacity-40 cursor-pointer"
          >
            <Bold className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={showSource}
            onClick={() => execCmd('italic')}
            title="Miring"
            className="p-1.5 rounded hover:bg-white text-[#1C1917] disabled:opacity-40 cursor-pointer"
          >
            <Italic className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={showSource}
            onClick={() => execCmd('insertUnorderedList')}
            title="Daftar Poin"
            className="p-1.5 rounded hover:bg-white text-[#1C1917] disabled:opacity-40 cursor-pointer"
          >
            <List className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={showSource}
            onClick={() => execCmd('insertOrderedList')}
            title="Daftar Nomor"
            className="p-1.5 rounded hover:bg-white text-[#1C1917] disabled:opacity-40 cursor-pointer"
          >
            <ListOrdered className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={showSource}
            onClick={() => execCmd('formatBlock', 'blockquote')}
            title="Kutipan"
            className="p-1.5 rounded hover:bg-white text-[#1C1917] disabled:opacity-40 cursor-pointer"
          >
            <Quote className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={showSource}
            onClick={() => {
              const url = window.prompt('Masukkan URL tautan (https://...):');
              if (url && /^https?:\/\//i.test(url.trim())) {
                execCmd('createLink', url.trim());
              }
            }}
            title="Sisipkan Tautan"
            className="p-1.5 rounded hover:bg-white text-[#1C1917] disabled:opacity-40 cursor-pointer"
          >
            <Link2 className="w-4 h-4" />
          </button>

          <span className="w-px h-5 bg-[#D6CEBE] mx-1" aria-hidden="true" />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-white border border-[#D6CEBE] rounded text-[#1C1917] hover:border-[#1E3A8A] cursor-pointer"
          >
            <UploadCloud className="w-3.5 h-3.5 text-[#1E3A8A]" />
            {uploading ? 'Mengunggah...' : 'Unggah Media/Dokumen'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="*/*"
            onChange={handleDirectUpload}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setShowMediaPicker((p) => !p)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-white border border-[#D6CEBE] rounded text-[#1C1917] hover:border-[#1E3A8A] cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5 text-[#926318]" />
            Pustaka ({mediaAssets.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowSource((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono font-semibold rounded border cursor-pointer ${
            showSource
              ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
              : 'bg-white text-[#1C1917] border-[#D6CEBE] hover:border-[#1E3A8A]'
          }`}
        >
          {showSource ? (
            <>
              <Eye className="w-3.5 h-3.5" />
              Mode Visual
            </>
          ) : (
            <>
              <Code2 className="w-3.5 h-3.5" />
              Show Source
            </>
          )}
        </button>
      </div>

      {uploadError && (
        <div className="px-3 py-2 bg-red-50 border-b border-red-200 text-xs text-red-800">
          {uploadError}
        </div>
      )}

      {showMediaPicker && (
        <div className="p-3 bg-[#FAF8F4] border-b border-[#E2DDD3] space-y-2 max-h-48 overflow-y-auto">
          <p className="text-xs font-semibold text-[#57534E]">
            Pilih berkas multimedia atau dokumen untuk disisipkan:
          </p>
          {mediaAssets.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {mediaAssets.slice(0, 12).map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() =>
                    handleInsertAsset({
                      title: asset.title,
                      fileName: asset.fileName,
                      mimeType: asset.mimeType,
                      url: asset.cdnUrl || asset.url,
                    })
                  }
                  className="flex items-center gap-2 p-2 text-left bg-white border border-[#E2DDD3] rounded hover:border-[#1E3A8A] text-xs cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-[#1E3A8A] shrink-0" />
                  <div className="min-w-0">
                    <p className="font-semibold text-[#1C1917] truncate">{asset.title}</p>
                    <p className="text-[11px] text-[#57534E] font-mono truncate">{asset.mimeType}</p>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#57534E]">
              Belum ada berkas tersimpan. Gunakan tombol "Unggah Media/Dokumen" di atas.
            </p>
          )}
        </div>
      )}

      {/* Editor Body */}
      {showSource ? (
        <textarea
          rows={11}
          value={format === 'html' ? value : normalizedHtml}
          onChange={(e) => onChange(e.target.value, 'html')}
          placeholder="<p>Tulis atau sunting kode HTML konten di sini...</p>"
          className="w-full p-3.5 text-xs font-mono leading-relaxed text-[#1C1917] bg-[#FAF8F4] focus:outline-none"
        />
      ) : (
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={syncFromVisual}
          className="min-h-[240px] max-h-[460px] overflow-y-auto p-4 text-sm text-[#1C1917] leading-relaxed focus:outline-none [&_h2]:font-serif [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-[#926318] [&_blockquote]:pl-3 [&_blockquote]:italic [&_a]:text-[#1E3A8A] [&_a]:underline"
        />
      )}
    </div>
  );
}
