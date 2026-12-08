/**
 * /api/upload — IPFS image + metadata upload (GH-S05).
 *
 * Security requirements:
 * - Auth: Authorization: Bearer <proof> required; proof verified via verifyProof().
 * - Magic-bytes validation: PNG, JPEG, GIF, WEBP only. Client file.type is ignored.
 * - Field validation: zod schema (name 1–32, symbol 1–10 [A-Za-z0-9], description ≤ 500).
 * - Control characters stripped from text fields.
 * - Rate-limit per proof.sub + per IP.
 * - Generic error responses: Pinata details never sent to client.
 * - File name sanitised to [a-z0-9-], truncated to 60 chars.
 * - PINATA_GATEWAY_URL validated to start with https:.
 */

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit } from '@/lib/security/rateLimit';
import { verifyProof } from '@/lib/subscription/verifier';
import { log } from '@/lib/log';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const MAX_FILE_SIZE = 500 * 1024; // 500 KB

function getPinataGateway(): string {
  const url = process.env.PINATA_GATEWAY_URL ?? 'https://gateway.pinata.cloud';
  if (!url.startsWith('https:')) {
    throw new Error('PINATA_GATEWAY_URL must start with https:');
  }
  return url;
}

// ---------------------------------------------------------------------------
// Zod schema for form text fields
// ---------------------------------------------------------------------------

/** Strip control characters (\x00-\x1F and \x7F) from a string. */
function stripControlChars(s: string): string {
  // eslint-disable-next-line no-control-regex
  return s.replace(/[\x00-\x1F\x7F]/g, '');
}

const fieldSchema = z.object({
  name: z
    .string()
    .min(1, 'name is required')
    .max(32, 'name must be 32 characters or fewer')
    .transform(stripControlChars),
  symbol: z
    .string()
    .min(1, 'symbol is required')
    .max(10, 'symbol must be 10 characters or fewer')
    .regex(/^[A-Za-z0-9]+$/, 'symbol must contain only letters and digits')
    .transform(stripControlChars),
  description: z
    .string()
    .max(500, 'description must be 500 characters or fewer')
    .optional()
    .default('')
    .transform(stripControlChars),
});

// ---------------------------------------------------------------------------
// Magic-bytes validation
// ---------------------------------------------------------------------------

/** Returns true if the buffer starts with the magic bytes for an allowed image format. */
function isAllowedImageMagic(buf: Uint8Array): boolean {
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  )
    return true;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;

  // GIF: 47 49 46 38 (GIF8)
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return true;

  // WEBP: bytes 0-3 = RIFF (52 49 46 46) AND bytes 8-11 = WEBP (57 45 42 50)
  if (
    buf.length >= 12 &&
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  )
    return true;

  return false;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  return 'unknown';
}

/** Sanitise a filename to [a-z0-9-], truncated to 60 chars. */
function sanitizeFilename(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60);
}

// ---------------------------------------------------------------------------
// Route handler
// ---------------------------------------------------------------------------

export async function POST(request: Request) {
  const ip = getClientIp(request);

  // --- Auth ---
  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  const proofStr = authHeader.slice(7);
  const proof = verifyProof(proofStr);
  if (!proof?.sub) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  const sub = proof.sub;

  // --- Rate limit per sub + per IP ---
  const rlSub = checkRateLimit('upload-sub', sub, 10, 60_000);
  if (!rlSub.allowed) {
    return NextResponse.json({ success: false, error: 'Rate limit exceeded' }, { status: 429 });
  }
  const rlIp = checkRateLimit('upload-ip', ip, 10, 60_000);
  if (!rlIp.allowed) {
    return NextResponse.json({ success: false, error: 'Rate limit exceeded' }, { status: 429 });
  }

  try {
    const apiKey = process.env.PINATA_API_KEY;
    const secretKey = process.env.PINATA_SECRET_KEY;

    if (!apiKey || !secretKey) {
      log.error('upload: Pinata credentials missing');
      return NextResponse.json({ success: false, error: 'Upload failed' }, { status: 500 });
    }

    let gatewayUrl: string;
    try {
      gatewayUrl = getPinataGateway();
    } catch (err) {
      log.error('upload: invalid PINATA_GATEWAY_URL', err);
      return NextResponse.json({ success: false, error: 'Upload failed' }, { status: 500 });
    }

    const formData = await request.formData();
    const file = formData.get('logo') as File | null;
    const rawName = formData.get('name') as string | null;
    const rawSymbol = formData.get('symbol') as string | null;
    const rawDescription = formData.get('description') as string | null;

    if (!file) {
      return NextResponse.json({ success: false, error: 'No file uploaded' }, { status: 400 });
    }

    // --- Zod field validation ---
    const fieldParse = fieldSchema.safeParse({
      name: rawName ?? '',
      symbol: rawSymbol ?? '',
      description: rawDescription ?? '',
    });
    if (!fieldParse.success) {
      const issue = fieldParse.error.issues[0];
      return NextResponse.json({ success: false, error: issue.message }, { status: 400 });
    }
    const { name, symbol, description } = fieldParse.data;

    // --- File size ---
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, error: 'File too large. Max 500KB' },
        { status: 400 },
      );
    }

    // --- Magic-bytes validation (ignore client file.type) ---
    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    if (!isAllowedImageMagic(bytes)) {
      return NextResponse.json(
        { success: false, error: 'Invalid file type. Allowed: PNG, JPEG, GIF, WEBP' },
        { status: 400 },
      );
    }

    // --- Sanitise filename ---
    const safeBaseName = sanitizeFilename(name);
    const sanitizedFileName = `${safeBaseName}-logo-${Date.now()}`;

    // --- Upload image to Pinata ---
    const imageFormData = new FormData();
    imageFormData.append(
      'file',
      new Blob([bytes], { type: 'application/octet-stream' }),
      `${sanitizedFileName}.bin`,
    );
    const imageMetadata = JSON.stringify({ name: sanitizedFileName });
    imageFormData.append('pinataMetadata', imageMetadata);

    let imageHash: string;
    {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);
      try {
        const imageRes = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
          method: 'POST',
          headers: {
            pinata_api_key: apiKey,
            pinata_secret_api_key: secretKey,
          },
          body: imageFormData,
          signal: controller.signal,
        });

        if (!imageRes.ok) {
          log.error('upload: Pinata image upload failed');
          return NextResponse.json({ success: false, error: 'Upload failed' }, { status: 500 });
        }

        const imageData = (await imageRes.json()) as { IpfsHash: string };
        imageHash = imageData.IpfsHash;
      } catch (err) {
        log.error('upload: Pinata image request error', err);
        return NextResponse.json({ success: false, error: 'Upload failed' }, { status: 500 });
      } finally {
        clearTimeout(timeout);
      }
    }

    const imageUrl = `${gatewayUrl}/ipfs/${imageHash}`;

    // --- Create Metaplex standard Metadata JSON ---
    const metadataJson = {
      name,
      symbol,
      description,
      image: imageUrl,
      external_url: '',
      attributes: [],
      properties: {
        files: [{ uri: imageUrl, type: 'image' }],
        category: 'image',
      },
    };

    // --- Upload JSON to Pinata ---
    const jsonMetaName = `${safeBaseName}-metadata`;
    let jsonHash: string;
    {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);
      try {
        const jsonRes = await fetch('https://api.pinata.cloud/pinning/pinJSONToIPFS', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            pinata_api_key: apiKey,
            pinata_secret_api_key: secretKey,
          },
          body: JSON.stringify({
            pinataContent: metadataJson,
            pinataMetadata: { name: jsonMetaName },
          }),
          signal: controller.signal,
        });

        if (!jsonRes.ok) {
          log.error('upload: Pinata JSON upload failed');
          return NextResponse.json({ success: false, error: 'Upload failed' }, { status: 500 });
        }

        const jsonData = (await jsonRes.json()) as { IpfsHash: string };
        jsonHash = jsonData.IpfsHash;
      } catch (err) {
        log.error('upload: Pinata JSON request error', err);
        return NextResponse.json({ success: false, error: 'Upload failed' }, { status: 500 });
      } finally {
        clearTimeout(timeout);
      }
    }

    const metadataUrl = `${gatewayUrl}/ipfs/${jsonHash}`;
    log.info('upload: completed successfully');
    return NextResponse.json({ success: true, metadataUrl });
  } catch (error: unknown) {
    log.error('upload: unexpected error', error);
    return NextResponse.json({ success: false, error: 'Upload failed' }, { status: 500 });
  }
}
