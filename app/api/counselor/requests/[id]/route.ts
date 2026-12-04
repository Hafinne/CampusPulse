import { NextResponse } from 'next/server';
import { RequestStatus } from '../../../../../lib/types';
import { getCounselorSession } from '../../../../../lib/server/session';
import { updateCounselorRequestById } from '../../../../../lib/server/repository';

const VALID_STATUSES: RequestStatus[] = ['Pending Review', 'Scheduled', 'Completed'];

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const counselor = await getCounselorSession();
    if (!counselor) {
      return NextResponse.json({ error: 'Counselor authentication required.' }, { status: 401 });
    }

    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      status?: RequestStatus;
      scheduledSlot?: string;
    };

    if (!body.status || !VALID_STATUSES.includes(body.status)) {
      return NextResponse.json({ error: 'Invalid status value.' }, { status: 400 });
    }

    const updated = await updateCounselorRequestById({
      id,
      status: body.status,
      scheduledSlot: body.scheduledSlot,
    });

    if (!updated) {
      return NextResponse.json({ error: 'Counselor request not found.' }, { status: 404 });
    }

    return NextResponse.json({ request: updated });
  } catch (err) {
    console.error('[PATCH /api/counselor/requests/[id]]', err);
    return NextResponse.json({ error: 'Failed to update counselor request.' }, { status: 500 });
  }
}
