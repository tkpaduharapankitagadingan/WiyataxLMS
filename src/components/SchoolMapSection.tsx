import { useEffect, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, MessageCircle, Navigation } from 'lucide-react';
import type { SiteSettings } from '../types.ts';
import { useDemo } from '../contexts/DemoContext.tsx';

interface SchoolMapSectionProps {
  settings: SiteSettings;
}

interface ResolvedPlace {
  position: { lat: number; lng: number };
  displayName: string;
  formattedAddress: string;
  googleMapsURI?: string;
}

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const PLACE_COOLDOWN_KEY = 'wiyataxlms_gmp_cooldown_v1';
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const COOLDOWN_TTL_MS = 6 * 60 * 60 * 1000;

function cacheKeyForTenant(npsn: string): string {
  return `wiyataxlms_gmp_place_${npsn.replace(/[^a-zA-Z0-9]/g, '_')}`;
}

function readCachedCoords(settings: SiteSettings): ResolvedPlace | null {
  try {
    const key = cacheKeyForTenant(settings.npsn);
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      position?: { lat?: number; lng?: number };
      cachedAt?: number;
    };
    if (
      !parsed?.position ||
      typeof parsed.position.lat !== 'number' ||
      typeof parsed.position.lng !== 'number' ||
      typeof parsed.cachedAt !== 'number' ||
      Date.now() - parsed.cachedAt > CACHE_TTL_MS
    ) {
      window.localStorage.removeItem(key);
      return null;
    }
    return {
      position: { lat: parsed.position.lat, lng: parsed.position.lng },
      displayName: settings.schoolName,
      formattedAddress: settings.address,
      googleMapsURI: settings.mapsUrl,
    };
  } catch {
    return null;
  }
}

function isPlaceCooldownActive(): boolean {
  try {
    const raw = window.localStorage.getItem(PLACE_COOLDOWN_KEY);
    if (!raw) return false;
    const until = Number(raw);
    if (!Number.isFinite(until) || Date.now() > until) {
      window.localStorage.removeItem(PLACE_COOLDOWN_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function isQuotaError(err: unknown): boolean {
  const errObj = err as { status?: string; code?: number; message?: string; name?: string } | null;
  const errMsg = err instanceof Error ? `${err.name} ${err.message}` : String(err ?? '');
  return (
    errObj?.code === 429 ||
    errObj?.status === 'RESOURCE_EXHAUSTED' ||
    errObj?.status === 'OVER_QUERY_LIMIT' ||
    /OverQuotaMapError|QuotaExceededError|RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|quota/i.test(errMsg)
  );
}

function SchoolMapCanvas({
  settings,
  onFallbackRequested,
}: {
  settings: SiteSettings;
  onFallbackRequested: () => void;
}) {
  const { lang, t } = useDemo();
  const status = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(true);
  const [resolvedPlace, setResolvedPlace] = useState<ResolvedPlace | null>(() =>
    readCachedCoords(settings)
  );
  const [searching, setSearching] = useState(() => !readCachedCoords(settings));

  useEffect(() => {
    if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
      if (status === APILoadingStatus.AUTH_FAILURE) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      onFallbackRequested();
    }
  }, [status, onFallbackRequested]);

  useEffect(() => {
    const cached = readCachedCoords(settings);
    if (cached) {
      setResolvedPlace(cached);
      setSearching(false);
      return;
    }

    if (isPlaceCooldownActive()) {
      setSearching(false);
      onFallbackRequested();
      return;
    }

    if (!placesLib) return;
    let cancelled = false;

    async function lookupSchoolLocation() {
      setSearching(true);
      try {
        const primaryResponse = await placesLib!.Place.searchByText({
          textQuery: `${settings.schoolName} ${settings.address}`,
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'googleMapsURI'],
          region: 'id',
          language: lang,
          maxResultCount: 1,
        });

        const place = primaryResponse.places?.[0];

        if (!cancelled && place?.location) {
          const position = {
            lat: place.location.lat(),
            lng: place.location.lng(),
          };
          const nextPlace: ResolvedPlace = {
            position,
            displayName: settings.schoolName,
            formattedAddress: settings.address,
            googleMapsURI: place.googleMapsURI || settings.mapsUrl,
          };
          setResolvedPlace(nextPlace);
          try {
            window.localStorage.setItem(
              cacheKeyForTenant(settings.npsn),
              JSON.stringify({ position, placeId: place.id, cachedAt: Date.now() })
            );
          } catch {
            // ignore
          }
        } else if (!cancelled) {
          onFallbackRequested();
        }
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        try {
          window.localStorage.setItem(PLACE_COOLDOWN_KEY, String(Date.now() + COOLDOWN_TTL_MS));
        } catch {
          // ignore
        }
        if (!cancelled) {
          onFallbackRequested();
        }
      } finally {
        if (!cancelled) {
          setSearching(false);
        }
      }
    }

    void lookupSchoolLocation();
    return () => {
      cancelled = true;
    };
  }, [placesLib, settings, lang, onFallbackRequested]);

  if (searching || !resolvedPlace) {
    return (
      <div className="w-full h-[380px] lg:h-[430px] bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl flex flex-col items-center justify-center p-6 text-center">
        <MapPin className="w-7 h-7 text-[var(--school-primary,#4F46E5)] mb-2" aria-hidden="true" />
        <p className="font-display text-base font-medium text-slate-900 dark:text-white">
          {t('Memuat Peta Lokasi Kampus...', 'Loading Campus Location Map...')}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{settings.address}</p>
      </div>
    );
  }

  return (
    <div className="w-full h-[380px] lg:h-[430px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={resolvedPlace.position}
        defaultZoom={14}
        gestureHandling="cooperative"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <AdvancedMarker
          ref={markerRef}
          position={resolvedPlace.position}
          onClick={() => setInfoOpen(true)}
          title={resolvedPlace.displayName}
        >
          <Pin background="#4F46E5" borderColor="#312E81" glyphColor="#FFFFFF" scale={1.15} />
        </AdvancedMarker>

        {infoOpen && marker && (
          <InfoWindow anchor={marker} maxWidth={260} onCloseClick={() => setInfoOpen(false)}>
            <div className="p-1 text-slate-900">
              <p className="font-display text-sm font-bold leading-snug">
                {resolvedPlace.displayName}
              </p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {resolvedPlace.formattedAddress}
              </p>
              <a
                href={settings.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline mt-2"
              >
                {t('Buka Google Maps', 'Open Google Maps')}
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
    </div>
  );
}

export function SchoolMapSection({ settings }: SchoolMapSectionProps) {
  const { lang, t } = useDemo();
  const [useFallbackCard, setUseFallbackCard] = useState(!MAPS_API_KEY);
  const [waTopic, setWaTopic] = useState('Admissions & Registration Info');
  const [parentName, setParentName] = useState('');

  const cleanWa = settings.whatsappNumber.replace(/[^0-9]/g, '');
  const composedWaText = encodeURIComponent(
    lang === 'en'
      ? `Hello ${settings.schoolName} Admissions Desk. My name is ${parentName.trim() || 'Prospective Family'}, and I would like to inquire about: ${waTopic}.`
      : `Halo Sekretariat ${settings.schoolName}. Saya ${parentName.trim() || 'Calon Wali / Siswa'} ingin menanyakan perihal: ${waTopic}.`
  );

  return (
    <section
      id="lokasi-kontak"
      className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 border-t border-slate-200 dark:border-slate-800"
    >
      <div className="mb-8">
        <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold mb-2">
          {t('Lokasi & Layanan Sekretariat', 'Campus Location & Inquiry Desk')}
        </p>
        <h2 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 dark:text-white">
          {t('Kunjungi Kampus & Hubungi Admisi', 'Visit Campus & Connect with Admissions')}
        </h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: Google Maps Platform Interactive Map */}
        <div className="lg:col-span-7 flex flex-col">
          {!useFallbackCard && MAPS_API_KEY ? (
            <APIProvider
              apiKey={MAPS_API_KEY}
              libraries={['places', 'marker']}
              language={lang}
              region="ID"
            >
              <SchoolMapCanvas
                settings={settings}
                onFallbackRequested={() => setUseFallbackCard(true)}
              />
            </APIProvider>
          ) : (
            <div className="w-full h-[380px] lg:h-[430px] bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-[var(--school-primary,#4F46E5)] dark:text-indigo-400 flex items-center justify-center">
                  <MapPin className="w-6 h-6" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs uppercase tracking-widest text-slate-500 dark:text-slate-400 font-medium">
                    {t('Alamat Resmi Institusi', 'Official Campus Address')}
                  </p>
                  <h3 className="font-display text-2xl font-semibold text-slate-900 dark:text-white mt-1">
                    {settings.schoolName}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed max-w-md">
                    {settings.address}
                  </p>
                </div>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">
                      {t('ID Institusi', 'Institution ID')}
                    </dt>
                    <dd className="font-mono font-medium text-slate-900 dark:text-white tabular-nums">
                      {settings.npsn}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">
                      {t('Jam Layanan', 'Office Hours')}
                    </dt>
                    <dd className="font-medium text-slate-900 dark:text-white tabular-nums">
                      {settings.operatingHours}
                    </dd>
                  </div>
                </dl>
              </div>
              <div>
                <a
                  href={settings.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg hover:opacity-95 transition-opacity"
                >
                  <Navigation className="w-4 h-4" aria-hidden="true" />
                  {t('Buka Titik di Google Maps', 'Open Pin in Google Maps')}
                </a>
              </div>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span>{settings.address}</span>
            <a
              href={settings.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[var(--school-primary,#4F46E5)] dark:text-indigo-400 hover:underline"
            >
              {t('Lihat Google Maps', 'View Google Maps')}
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Right: Direct WhatsApp & Inquiry Card */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
          <div className="space-y-5">
            <div>
              <p className="text-xs uppercase tracking-widest text-[var(--school-accent,#0284C7)] font-semibold">
                {t('Layanan Konsultasi', 'Admissions Consultation')}
              </p>
              <h3 className="font-display text-2xl font-semibold text-slate-900 dark:text-white mt-1">
                {t('Kirim Pesan WhatsApp', 'Send Quick WhatsApp')}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                {t(
                  'Hubungi tim administrasi untuk tur kampus, konfirmasi pendaftaran, atau informasi akun portal siswa.',
                  'Connect directly with our registrar for campus tours, admissions status, or student portal support.'
                )}
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="wa-parent-name"
                  className="block text-xs font-semibold text-slate-900 dark:text-slate-200 mb-1.5"
                >
                  {t('Nama Lengkap / Wali', 'Your Name / Guardian')}
                </label>
                <input
                  id="wa-parent-name"
                  type="text"
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                  placeholder={t('Contoh: Nadia Kusuma', 'Example: Nadia Kusuma')}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-[var(--school-primary,#4F46E5)]"
                />
              </div>

              <div>
                <label
                  htmlFor="wa-topic-select"
                  className="block text-xs font-semibold text-slate-900 dark:text-slate-200 mb-1.5"
                >
                  {t('Topik Pertanyaan', 'Inquiry Topic')}
                </label>
                <select
                  id="wa-topic-select"
                  value={waTopic}
                  onChange={(e) => setWaTopic(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-[var(--school-primary,#4F46E5)]"
                >
                  <option value="Admissions & Registration Info">
                    {t('Informasi Pendaftaran / Admissions', 'Admissions & Registration Info')}
                  </option>
                  <option value="Campus Tour & Program Schedule">
                    {t('Jadwal Kunjungan & Program Belajar', 'Campus Tour & Program Schedule')}
                  </option>
                  <option value="Tuition & Billing Administration">
                    {t('Rincian Administrasi & Beasiswa', 'Tuition & Billing Administration')}
                  </option>
                  <option value="Student Portal & LMS Technical Help">
                    {t('Bantuan Akses Portal Siswa & LMS', 'Student Portal & LMS Technical Help')}
                  </option>
                </select>
              </div>
            </div>
          </div>

          <div className="pt-6 mt-6 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <a
              href={`https://wa.me/${cleanWa}?text=${composedWaText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[var(--school-primary,#4F46E5)] text-white text-sm font-semibold rounded-lg hover:opacity-95 transition-opacity"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              {t('Lanjutkan ke WhatsApp', 'Continue to WhatsApp')}
            </a>
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
              {t('Atau kirim email ke', 'Or send an email to')}{' '}
              <a
                href={`mailto:${settings.email}`}
                className="font-medium text-[var(--school-primary,#4F46E5)] dark:text-indigo-400 hover:underline break-all"
              >
                {settings.email}
              </a>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
