import { NextResponse } from 'next/server';
import { getCounselorSession } from '../../../../../lib/server/session';
import { updatePeerSignalReviewedById } from '../../../../../lib/server/repository';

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
    const body = (await request.json().catch(() => ({}))) as { reviewed?: boolean };

    if (typeof body.reviewed !== 'boolean') {
      return NextResponse.json({ error: 'Boolean reviewed field is required.' }, { status: 400 });
    }

    const updated = await updatePeerSignalReviewedById({ id, reviewed: body.reviewed });
    if (!updated) {
      return NextResponse.json({ error: 'Peer signal not found.' }, { status: 404 });
    }

    return NextResponse.json({ signal: updated });
  } catch (err) {
    console.error('[PATCH /api/counselor/peer-signals/[id]]', err);
    return NextResponse.json({ error: 'Failed to update peer signal.' }, { status: 500 });
  }
}
