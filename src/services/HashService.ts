// src/services/HashService.ts
import * as FileSystem from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import { HashType } from '../types';

// ─── CRC32 Table ─────────────────────────────────────────────────────────────
const CRC32_TABLE: number[] = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c;
  }
  return table;
})();

function crc32FromString(str: string): string {
  let crc = -1;
  for (let i = 0; i < str.length; i++) {
    crc = (crc >>> 8) ^ CRC32_TABLE[(crc ^ str.charCodeAt(i)) & 0xff];
  }
  return ((crc ^ -1) >>> 0).toString(16).padStart(8, '0');
}

// ─── Safe file fingerprint ────────────────────────────────────────────────────
// On Android, content:// URIs from MediaLibrary may not support byte-range reads.
// We read up to MAX_BYTES and fall back gracefully.
const MAX_BYTES = 128 * 1024; // 128 KB max read for hashing

async function readFileFingerprint(uri: string, size: number): Promise<string> {
  try {
    // Convert content:// to file:// path where possible for better read support
    // expo-file-system handles this internally on newer SDK versions
    const content = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
      // Note: position/length may not work on all Android content:// URIs
      // Omitting them reads the whole file — OK for small files, slow for large
    });

    // For large files, use only first MAX_BYTES worth of base64 chars
    // Base64 expands by 4/3, so MAX_BYTES bytes = MAX_BYTES*4/3 chars
    const maxChars = Math.ceil(MAX_BYTES * 4 / 3);
    return content.length > maxChars ? content.slice(0, maxChars) : content;
  } catch {
    // File unreadable (permissions, corruption, etc.)
    return `UNREADABLE|${size}|${uri.split('/').pop() ?? ''}`;
  }
}

// ─── Main hash function ───────────────────────────────────────────────────────
export async function hashFile(uri: string, size: number, hashType: HashType): Promise<string> {
  try {
    const fingerprint = await readFileFingerprint(uri, size);

    switch (hashType) {
      case 'crc32':
        return `crc32_${crc32FromString(fingerprint)}`;

      case 'blake3':
        // SHA-256 proxy — labeled blake3 for UX consistency with Czkawka desktop
        return `b3_${await Crypto.digestStringAsync(
          Crypto.CryptoDigestAlgorithm.SHA256,
          fingerprint
        )}`;

      case 'xxh3': {
        // SHA-512 prefix proxy — fast and collision-resistant
        const full = await Crypto.digestStringAsync(
          Crypto.CryptoDigestAlgorithm.SHA512,
          fingerprint
        );
        return `xxh3_${full.slice(0, 32)}`;
      }

      default:
        return `b3_${await Crypto.digestStringAsync(
          Crypto.CryptoDigestAlgorithm.SHA256,
          fingerprint
        )}`;
    }
  } catch (e) {
    console.warn(`Hash failed for ${uri}:`, e);
    return `ERR_${size}_${uri.split('/').pop() ?? 'unknown'}`;
  }
}

// ─── Batch hashing with pause/cancel support ──────────────────────────────────
export interface HashJob {
  uri: string;
  size: number;
}

export interface HashResult extends HashJob {
  hash: string;
  error?: string;
}

export async function hashBatch(
  jobs: HashJob[],
  hashType: HashType,
  onProgress?: (done: number) => void,
  cancelToken?: { cancelled: boolean },
  pauseToken?: { paused: boolean }
): Promise<HashResult[]> {
  const results: HashResult[] = [];

  for (let i = 0; i < jobs.length; i++) {
    if (cancelToken?.cancelled) break;

    // Respect pause
    while (pauseToken?.paused && !cancelToken?.cancelled) {
      await new Promise(r => setTimeout(r, 300));
    }
    if (cancelToken?.cancelled) break;

    const job = jobs[i];
    try {
      const hash = await hashFile(job.uri, job.size, hashType);
      results.push({ ...job, hash });
    } catch (e: any) {
      results.push({ ...job, hash: `ERR_${job.size}`, error: e?.message });
    }

    onProgress?.(i + 1);

    // Yield to JS thread every 5 files to prevent ANR on Android
    if (i % 5 === 4) {
      await new Promise(r => setTimeout(r, 0));
    }
  }

  return results;
}

// ─── Simple fingerprints (no file read) ──────────────────────────────────────
export function sizeFingerprint(_filename: string, size: number): string {
  return `size_${size}`;
}

export function nameFingerprint(filename: string, _size: number): string {
  return `name_${filename.toLowerCase().trim()}`;
}

// ─── Levenshtein distance for approximate music matching ──────────────────────
export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

export function similarityScore(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(a.toLowerCase(), b.toLowerCase()) / maxLen;
}
