import { getUser } from '@/lib/auth';
import { db } from '@/lib/db';

const MAX_BYTES = 8 * 1024 * 1024;

/** Goes by file contents, not the browser's claim. SVG is left out because it can carry scripts. */
function imageType(bytes: Buffer) {
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.toString('latin1', 0, 4) === 'GIF8') return 'image/gif';
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  if (bytes.toString('latin1', 4, 12) === 'ftypavif') return 'image/avif';
  return null;
}

export async function POST(request: Request) {
  const user = await getUser();
  if (!user || user.role === 'CUSTOMER') return Response.json({ error: 'Not allowed' }, { status: 403 });
  if (Number(request.headers.get('content-length')) > MAX_BYTES + 10_000) return Response.json({ error: 'Images can be up to 8 MB.' }, { status: 413 });

  const file = (await request.formData()).get('file');
  if (!(file instanceof File)) return Response.json({ error: 'No file received.' }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: 'Images can be up to 8 MB.' }, { status: 413 });
  const data = Buffer.from(await file.arrayBuffer());
  const mimeType = imageType(data);
  if (!mimeType) return Response.json({ error: 'Use a JPG, PNG, WebP, GIF or AVIF image.' }, { status: 415 });

  const media = await db.media.create({ data: { data, mimeType } });
  return Response.json({ url: `/media/${media.id}` });
}
