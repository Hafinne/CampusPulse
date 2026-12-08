import { NextResponse } from 'next/server';
import { getCounselorSession } from '../../../../lib/server/session';
import {
  getCampusAggregateMetrics,
  getStorageMode,
  listAllCounselorRequests,
  listCrisisAlerts,
  listPeerSignals,
} from '../../../../lib/server/repository';
import { computeQueueCapacityMetrics } from '../../../../lib/triage';

export async function GET() {
  try {
    const counselor = await getCounselorSession();
    if (!counselor) {
      return NextResponse.json({ error: 'Counselor authentication required.' }, { status: 401 });
    }

    const [requests, crisisAlerts, peerSignals, metrics] = await Promise.all([
      listAllCounselorRequests(),
      listCrisisAlerts(),
      listPeerSignals(),
      getCampusAggregateMetrics(),
    ]);

    const openCrisisCount = crisisAlerts.filter((a) => a.status === 'Open').length;
    const unreviewedPeerSignals = peerSignals.filter((s) => !s.reviewed).length;
    const queueCapacity = computeQueueCapacityMetrics({
      requests,
      openCrisisCount,
      unreviewedPeerSignals,
    });

    return NextResponse.json({
      requests,
      crisisAlerts,
      peerSignals,
      metrics,
      queueCapacity,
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
