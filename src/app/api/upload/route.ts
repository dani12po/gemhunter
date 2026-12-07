import { NextResponse } from 'next/server';

// ---------------------------------------------------------------------------
// In-memory rate limiter — max 10 requests per 60-second window per IP.
// ---------------------------------------------------------------------------
const ipRequests = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ipRequests.get(ip);
  if (!entry || now > entry.resetAt) {
    ipRequests.set(ip, { count: 1, resetAt: now + 60_000 });
    return true; // allowed
  }
  if (entry.count >= 10) {
    return false; // exceeded
  }
  entry.count += 1;
  return true;
}

function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  return 'unknown';
}

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const MAX_FILE_SIZE = 500 * 1024; // 500 KB

export async function POST(request: Request) {
  // Rate limit check
  const ip = getClientIp(request);
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { success: false, error: 'Rate limit exceeded' },
      { status: 429 }
    );
  }

  try {
    const apiKey = process.env.PINATA_API_KEY;
    const secretKey = process.env.PINATA_SECRET_KEY;

    if (!apiKey || !secretKey) {
      return NextResponse.json({ 
        success: false, 
        error: 'Pinata API keys are missing in .env.local' 
      }, { status: 500 });
    }

    const formData = await request.formData();
    const file = formData.get('logo') as File;
    const name = formData.get('name') as string;
    const symbol = formData.get('symbol') as string;
    const description = formData.get('description') as string;

    if (!file) {
      return NextResponse.json({ success: false, error: 'No file uploaded' }, { status: 400 });
    }

    // MIME type validation
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return NextResponse.json(
        { success: false, error: 'Invalid file type. Allowed: jpeg, png, gif, webp' },
        { status: 400 }
      );
    }

    // File size validation
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, error: 'File too large. Max 500KB' },
        { status: 400 }
      );
    }

    // 1. Upload Image to Pinata using fetch (more stable than SDK streams)
    const imageFormData = new FormData();
    imageFormData.append('file', file);
    
    const metadata = JSON.stringify({
      name: `${name}-logo-${Date.now()}`,
    });
    imageFormData.append('pinataMetadata', metadata);

    let imageData: { IpfsHash: string };
    {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);
      try {
        const imageRes = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
          method: 'POST',
          headers: {
            'pinata_api_key': apiKey,
            'pinata_secret_api_key': secretKey,
          },
          body: imageFormData,
          signal: controller.signal,
        });

        if (!imageRes.ok) {
          const errorData = await imageRes.json();
          throw new Error(`Pinata Image Upload Error: ${errorData.error || imageRes.statusText}`);
        }

        imageData = await imageRes.json();
      } finally {
        clearTimeout(timeout);
      }
    }

    const imageUrl = `https://gateway.pinata.cloud/ipfs/${imageData.IpfsHash}`;

    // 2. Create Metaplex standard Metadata JSON
    const metadataJson = {
      name: name,
      symbol: symbol,
      description: description,
      image: imageUrl,
      external_url: "",
      attributes: [],
      properties: {
        files: [{ uri: imageUrl, type: file.type }],
        category: "image"
      }
    };

    // 3. Upload JSON to Pinata
    let jsonData: { IpfsHash: string };
    {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);
      try {
        const jsonRes = await fetch('https://api.pinata.cloud/pinning/pinJSONToIPFS', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'pinata_api_key': apiKey,
            'pinata_secret_api_key': secretKey,
          },
          body: JSON.stringify({
            pinataContent: metadataJson,
            pinataMetadata: { name: `${name}-metadata.json` }
          }),
          signal: controller.signal,
        });

        if (!jsonRes.ok) {
          const errorData = await jsonRes.json();
          throw new Error(`Pinata JSON Upload Error: ${errorData.error || jsonRes.statusText}`);
        }

        jsonData = await jsonRes.json();
      } finally {
        clearTimeout(timeout);
      }
    }

    const metadataUrl = `https://gateway.pinata.cloud/ipfs/${jsonData.IpfsHash}`;

    return NextResponse.json({ success: true, metadataUrl });
    
  } catch (error: unknown) {
    console.error('Upload error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
