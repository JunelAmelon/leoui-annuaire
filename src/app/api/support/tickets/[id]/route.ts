import { NextRequest } from 'next/server';
import { actorFrom, getSupportService, handle, optionalAuth } from '@/features/support/server';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  return handle(async () => {
    const decoded = await optionalAuth(req);
    const token = req.nextUrl.searchParams.get('token');
    return getSupportService().getThread(params.id, actorFrom(decoded, token));
  });
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  return handle(async () => {
    const decoded = await optionalAuth(req);
    const { body, token } = await req.json().catch(() => ({}));
    const message = await getSupportService().reply(params.id, actorFrom(decoded, token ?? null), body);
    return { message };
  }, 201);
}
