import { NextResponse } from 'next/server';
import { getCounselorSession } from '../../../../lib/server/session';
import {
  getCampusAggregateMetrics,
  getStorageMode,
  listAllCounselorRequests,
} from '../../../../lib/server/repository';

export async function GET() {
  try {
    const counselor = await getCounselorSession();
    if (!counselor) {
      return NextResponse.json({ error: 'Counselor authentication required.' }, { status: 401 });
    }

    const [requests, metrics] = await Promise.all([
      listAllCounselorRequests(),
      getCampusAggregateMetrics(),
    ]);

    return NextResponse.json({
      requests,
      metrics,
      storageMode: getStorageMode(),
      counselor: {
        displayName: counselor.displayName,
        authMode: counselor.authMode,
      },
    });
  } catch (err) {
    console.error('[GET /api/counselor/requests]', err);
    return NextResponse.json({ error: 'Failed to load counselor desk data.' }, { status: 500 });
  }
}
