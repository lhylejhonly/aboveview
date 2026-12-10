import { NextRequest, NextResponse } from 'next/server';

const base = 'https://psgc.gitlab.io/api';

export async function GET(request: NextRequest) {
  const level = request.nextUrl.searchParams.get('level');
  const parent = request.nextUrl.searchParams.get('parent');
  let path = '';
  if (level === 'regions') path = '/regions/';
  else if (level === 'provinces' && parent) path = `/regions/${encodeURIComponent(parent)}/provinces/`;
  else if (level === 'cities' && parent) path = `/provinces/${encodeURIComponent(parent)}/cities-municipalities/`;
  else if (level === 'cities-by-region' && parent) path = `/regions/${encodeURIComponent(parent)}/cities-municipalities/`;
  else if (level === 'barangays' && parent) path = `/cities-municipalities/${encodeURIComponent(parent)}/barangays/`;
  else if (level === 'postal' && parent) {
    try {
      const response = await fetch('https://psgc.cloud/api/cities-municipalities', { next: { revalidate: 86400 } });
      if (!response.ok) return NextResponse.json({ error: 'Unable to load postal codes.' }, { status: 502 });
      const data = await response.json() as Array<{ code?: string; zip_code?: string }>;
      const match = data.find((item) => item.code === parent && item.zip_code);
      return NextResponse.json(match?.zip_code ? [{ code: match.zip_code, name: match.zip_code }] : []);
    } catch { return NextResponse.json({ error: 'Postal code service is temporarily unavailable.' }, { status: 503 }); }
  }
  else return NextResponse.json({ error: 'Invalid location request.' }, { status: 400 });

  try {
    const response = await fetch(`${base}${path}`, { next: { revalidate: 86400 } });
    if (!response.ok) return NextResponse.json({ error: 'Unable to load Philippine locations.' }, { status: 502 });
    const data = await response.json() as Array<{ code?: string; name?: string }>;
    return NextResponse.json(data.map((item) => ({ code: item.code ?? '', name: item.name ?? '' })).filter((item) => item.code && item.name));
  } catch {
    return NextResponse.json({ error: 'Location service is temporarily unavailable.' }, { status: 503 });
  }
}
