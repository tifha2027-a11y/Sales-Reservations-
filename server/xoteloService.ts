import type { HotelRateItem } from '../src/types/system.ts';
import { calculateNights } from '../src/utils/calculations.ts';

const USD_TO_SAR = 3.75;
const CACHE_TTL_MS = 5 * 60 * 1000;

interface CacheEntry {
  expiresAt: number;
  rates: HotelRateItem[];
  fetchedAt: string;
}

const rateCache = new Map<string, CacheEntry>();

const TAIF_HOTELS: Array<{ name: string; key: string; isOwnHotel?: boolean }> = [
  { name: 'Our Property (Taif Benchmark)', key: 'g298553-d299193', isOwnHotel: true },
  { name: 'Awaliv International Hotel', key: 'g298553-d1432209' },
  { name: 'Warwick Taif Hotel', key: 'g298553-d28191910' },
  { name: 'Swiss International Taif', key: 'g298553-d28103394' },
  { name: 'Le Reve Hotel', key: 'g298553-d26628142' },
  { name: "Seven Garden's Hotel", key: 'g298553-d21510816' },
  { name: 'Meral Oasis Resort Taif', key: 'g298553-d6976871' },
];

interface XoteloRateEntry {
  code?: string;
  name?: string;
  rate?: number;
  tax?: number | null;
}

interface XoteloResponse {
  error: unknown;
  result?: {
    rates?: XoteloRateEntry[];
  } | null;
}

export async function fetchTaifHotelRates(params: {
  chkIn: string;
  chkOut: string;
  adults: number;
  forceRefresh?: boolean;
}): Promise<{
  chkIn: string;
  chkOut: string;
  nights: number;
  adults: number;
  cached: boolean;
  fetchedAt: string;
  rates: HotelRateItem[];
}> {
  const { chkIn, chkOut, adults, forceRefresh } = params;
  const nights = calculateNights(chkIn, chkOut);
  const cacheKey = `${chkIn}|${chkOut}|${adults}`;

  const existing = rateCache.get(cacheKey);
  if (!forceRefresh && existing && existing.expiresAt > Date.now()) {
    return {
      chkIn,
      chkOut,
      nights,
      adults,
      cached: true,
      fetchedAt: existing.fetchedAt,
      rates: existing.rates,
    };
  }

  const results = await Promise.all(
    TAIF_HOTELS.map(async (hotel): Promise<HotelRateItem | null> => {
      try {
        const url = new URL('https://data.xotelo.com/api/rates');
        url.searchParams.set('hotel_key', hotel.key);
        url.searchParams.set('chk_in', chkIn);
        url.searchParams.set('chk_out', chkOut);
        url.searchParams.set('adults', String(adults));
        url.searchParams.set('currency', 'USD');

        const resp = await fetch(url.toString(), {
          signal: AbortSignal.timeout(7000),
          headers: { Accept: 'application/json' },
        });
        if (!resp.ok) return null;

        const data = (await resp.json()) as XoteloResponse;
        const rateList = data?.result?.rates || [];
        const validRates = rateList.filter(
          (r) => typeof r.rate === 'number' && r.rate > 0
        );
        if (validRates.length === 0) return null;

        // Pick lowest available OTA rate for comparison
        const best = validRates.reduce((min, cur) =>
          (cur.rate || Infinity) < (min.rate || Infinity) ? cur : min
        );

        const nightlyUsd = Number(best.rate || 0);
        const nightlySar = Math.round(nightlyUsd * USD_TO_SAR);
        const taxSar =
          typeof best.tax === 'number' && best.tax > 0
            ? Math.round(best.tax * USD_TO_SAR)
            : Math.round(nightlySar * 0.175); // 15% VAT + 2.5% municipality estimate when OTA omits tax
        const totalStay = (nightlySar + taxSar) * nights;

        return {
          hotelName: hotel.name,
          hotelKey: hotel.key,
          isOwnHotel: hotel.isOwnHotel,
          nightlyRate: nightlySar,
          taxesAndFees: taxSar,
          totalStay,
          currency: 'SAR',
          provider: best.name || best.code || 'OTA',
          priceRank: 0,
        };
      } catch {
        return null;
      }
    })
  );

  const available = results
    .filter((item): item is HotelRateItem => item !== null)
    .sort((a, b) => a.nightlyRate - b.nightlyRate)
    .map((item, idx) => ({ ...item, priceRank: idx + 1 }));

  const fetchedAt = new Date().toISOString();
  if (available.length > 0) {
    rateCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      rates: available,
      fetchedAt,
    });
  }

  return {
    chkIn,
    chkOut,
    nights,
    adults,
    cached: false,
    fetchedAt,
    rates: available,
  };
}
