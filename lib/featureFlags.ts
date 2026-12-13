/**
 * Test tools ("Test Tier 1 Rule", 24/7 modal preview, seeded demo data) are on
 * for local development and OFF in production builds, so the live pilot data
 * is never polluted. Set NEXT_PUBLIC_ENABLE_TEST_TOOLS=true at build time only
 * for an isolated demo deployment. Inlined at build time (safe on the client).
 */
export const TEST_TOOLS_ENABLED =
  process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_ENABLE_TEST_TOOLS === 'true';
