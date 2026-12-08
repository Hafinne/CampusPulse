import { NextResponse } from 'next/server';
import { CrisisAlertStatus } from '../../../../../lib/types';
import { getCounselorSession } from '../../../../../lib/server/session';
import { updateCrisisAlertStatusById } from '../../../../../lib/server/repository';

const VALID_STATUSES: CrisisAlertStatus[] = ['Open', 'Acknowledged', 'Resolved'];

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
    const body = (await request.json().catch(() => ({}))) as { status?: CrisisAlertStatus };

    if (!body.status || !VALID_STATUSES.includes(body.status)) {
      return NextResponse.json({ error: 'Invalid crisis alert status.' }, { status: 400 });
    }

    const updated = await updateCrisisAlertStatusById({ id, status: body.status });
    if (!updated) {
      return NextResponse.json({ error: 'Crisis alert not found.' }, { status: 404 });
    }

    return NextResponse.json({ alert: updated });
  } catch (err) {
    console.error('[PATCH /api/counselor/crisis-alerts/[id]]', err);
    return NextResponse.json({ error: 'Failed to update crisis alert.' }, { status: 500 });
  }
}
