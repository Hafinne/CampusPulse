import { NextResponse } from 'next/server';
import { getCounselorSession } from '../../../../lib/server/session';
import { getPilotAnalytics } from '../../../../lib/server/repository';
import type { PilotAnalyticsData } from '../../../../lib/types';

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  // Mitigate CSV spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildAnonymizedCsv(data: PilotAnalyticsData): string {
  const lines: string[] = [];

  // Section 1: Anonymized Pilot KPI Summary
  lines.push('SECTION,METRIC,VALUE,TARGET,NOTES');
  const k = data.kpis;
  lines.push(
    [
      'KPI_SUMMARY',
      'Cohort',
      data.cohort,
      '',
      'Strictly anonymized GLB300 pilot export (no student UUIDs, hashes, or PII)',
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  lines.push(
    [
      'KPI_SUMMARY',
      'Exported At',
      data.generatedAt,
      '',
      `Storage mode: ${data.storageMode}`,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  lines.push(
    [
      'KPI_SUMMARY',
      'Weekly Cohort Engagement Rate (%)',
      k.weeklyEngagementRatePct,
      `>= ${k.weeklyEngagementTargetPct}%`,
      `${k.weeklyEngagedStudents} of ${k.totalCohortStudents} cohort students logged >=3 check-ins in last 7d`,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  lines.push(
    [
      'KPI_SUMMARY',
      'Average Check-In Completion Time (s)',
      k.avgCompletionSeconds ?? 'N/A',
      `< ${k.completionTargetSeconds}s`,
      `${k.under15sCount}/${k.timedCheckInsCount} timed check-ins under 15s (${k.under15sPct ?? 0}%)`,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  lines.push(
    [
      'KPI_SUMMARY',
      'Tier-1 Soft-Nudge Conversion Rate (%)',
      k.tier1ConversionRatePct ?? 'N/A',
      `>= ${k.tier1ConversionTargetPct}%`,
      `${k.tier1ConvertedStudents} converted of ${k.tier1EligibleStudents} eligible students`,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  lines.push(
    [
      'KPI_SUMMARY',
      'Peer Signals (SDG 16) Total',
      k.peerSignalsTotal,
      '',
      `${k.peerSignalsReviewed} reviewed / ${k.peerSignalsUnreviewed} unreviewed`,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  lines.push(
    [
      'KPI_SUMMARY',
      'Support Referral Clicks',
      k.supportReferralClicks,
      '',
      'Voluntary referral CTA clicks',
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  lines.push(
    [
      'KPI_SUMMARY',
      'Support Referral Submissions',
      k.supportReferralSubmissions,
      '',
      `Tier-1: ${k.tier1ReferralSubmissions}, Voluntary: ${k.voluntaryReferralSubmissions}`,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  lines.push(
    [
      'KPI_SUMMARY',
      'Pilot Usability Feedback Avg Score (1-5)',
      k.pilotFeedbackAvgScore ?? 'N/A',
      '',
      `${k.pilotFeedbackCount} anonymous responses`,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  lines.push('');

  // Section 2: Anonymized Check-In Records
  lines.push(
    [
      'RECORD_TYPE',
      'RECORD_REF',
      'PARTICIPANT_REF',
      'DATE',
      'TIMESTAMP',
      'MOOD_SCORE',
      'MOOD_LABEL',
      'CAMPUS_FEELING',
      'PEER_OBSERVATION',
      'DURATION_SECONDS',
      'TRIAGE_SCORE',
      'TRIAGE_TIER',
      'CRISIS_TRIGGERED',
    ].join(',')
  );

  for (const row of data.checkIns) {
    lines.push(
      [
        'CHECK_IN',
        row.recordRef,
        row.participantRef,
        row.checkInDate,
        row.timestamp,
        row.moodScore,
        row.moodLabel,
        row.campusFeeling,
        row.peerObservation,
        row.durationSeconds,
        row.triageScore,
        row.triageBand,
        row.crisisTriggered,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  lines.push('');

  // Section 3: Optional Baseline Answers (one row per participant who answered)
  lines.push(
    [
      'RECORD_TYPE',
      'PARTICIPANT_REF',
      'AGE_RANGE',
      'SETTLEMENT_TYPE',
      'INCOME_LEVEL',
      'PARENTS_MARITAL_STATUS',
      'PARENTS_LIVING_STATUS',
    ].join(',')
  );
  for (const p of data.participants) {
    lines.push(
      [
        'BASELINE',
        p.participantRef,
        p.ageRange,
        p.settlementType,
        p.incomeLevel,
        p.parentsMaritalStatus,
        p.parentsLivingStatus,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  lines.push('');

  // Section 4: Anonymized Pilot Usability Feedback
  lines.push(['RECORD_TYPE', 'FEEDBACK_REF', 'RATING_1_TO_5', 'SOURCE', 'CREATED_AT', 'COMMENT'].join(','));
  for (const fb of data.pilotFeedback) {
    lines.push(
      [
        'PILOT_FEEDBACK',
        fb.id,
        fb.rating,
        fb.source,
        fb.createdAt,
        fb.comment ?? '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return lines.join('\r\n');
}

export async function GET(request: Request) {
  try {
    const counselor = await getCounselorSession();
    if (!counselor) {
      return NextResponse.json({ error: 'Counselor authentication required.' }, { status: 401 });
    }

    const analytics = await getPilotAnalytics();
    const { searchParams } = new URL(request.url);
    const format = searchParams.get('format');
    const dateSlug = new Date().toISOString().split('T')[0];

    if (format === 'csv') {
      const csv = buildAnonymizedCsv(analytics);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="campuspulse-glb300-anonymized-report-${dateSlug}.csv"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    if (format === 'json') {
      const exportPayload = {
        privacyNotice:
          'Strictly anonymized GLB300 pilot export. Student UUIDs, salted tokens, pseudonyms, and free-text check-in reflections are stripped. participantRef (P-001...) is an export-only label linking check-ins to optional baseline answers.',
        exportedAt: analytics.generatedAt,
        cohort: analytics.cohort,
        storageMode: analytics.storageMode,
        kpis: analytics.kpis,
        triageDistribution: analytics.triageDistribution,
        checkIns: analytics.checkIns,
        participants: analytics.participants,
        pilotFeedback: analytics.pilotFeedback,
      };

      return new NextResponse(JSON.stringify(exportPayload, null, 2), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="campuspulse-glb300-anonymized-report-${dateSlug}.json"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    return NextResponse.json(analytics, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    console.error('[GET /api/counselor/analytics]', err);
    return NextResponse.json({ error: 'Failed to load pilot analytics.' }, { status: 500 });
  }
}
