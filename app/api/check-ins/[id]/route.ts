import { NextResponse } from 'next/server';
import { getStudentSession } from '../../../../lib/server/session';
import { deleteStudentCheckIn } from '../../../../lib/server/repository';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getStudentSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: 'Missing check-in id.' }, { status: 400 });
    }

    await deleteStudentCheckIn(session.studentId, id);
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    console.error('[DELETE /api/check-ins/[id]]', err);
    return NextResponse.json({ error: 'Failed to delete check-in.' }, { status: 500 });
  }
}
