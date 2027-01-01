import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { ADMIN_SESSION_COOKIE, isValidAdminSession } from '@/lib/admin-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export async function POST(request: NextRequest) {
  if (!isValidAdminSession(request.cookies.get(ADMIN_SESSION_COOKIE)?.value)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  try {
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return NextResponse.json({ error: 'Invalid file.' }, { status: 400 });
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return NextResponse.json({ error: 'Unsupported image type.' }, { status: 400 });
    const maxBytes = 5 * 1024 * 1024;
    if (file.size <= 0 || file.size > maxBytes) return NextResponse.json({ error: 'Image must be between 1 byte and 5 MB.' }, { status: 400 });
    const bytes = Buffer.from(await file.arrayBuffer());
    const isJpeg = file.type === 'image/jpeg' && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const isPng = file.type === 'image/png' && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const isWebp = file.type === 'image/webp' && bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP';
    if (!isJpeg && !isPng && !isWebp) return NextResponse.json({ error: 'The file contents do not match its image type.' }, { status: 400 });
    const extension = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/png' ? 'png' : 'webp';
    const path = `${Date.now()}-${crypto.randomUUID()}.${extension}`;
    const supabase = getSupabaseAdmin();
    const upload = await supabase.storage.from('products').upload(path, bytes, { cacheControl: '3600', contentType: file.type, upsert: false });
    if (upload.error) throw upload.error;
    return NextResponse.json({ url: supabase.storage.from('products').getPublicUrl(path).data.publicUrl });
  } catch (reason) {
    const message = reason instanceof Error
      ? reason.message
      : reason && typeof reason === 'object' && 'message' in reason
        ? String(reason.message)
        : 'Image upload failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
