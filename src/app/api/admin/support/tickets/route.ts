import { NextRequest } from 'next/server';
import { getSupportService, handle, requireAdmin } from '@/features/support/server';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return handle(async () => {
    await requireAdmin(req);
    const sp = req.nextUrl.searchParams;
    return { tickets: await getSupportService().listAll({ status: sp.get('status') ?? undefined, category: sp.get('category') ?? undefined }) };
  });
}
