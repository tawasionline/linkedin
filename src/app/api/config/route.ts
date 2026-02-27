import { NextResponse } from 'next/server';

/**
 * Check if required environment variables are configured
 */
export async function GET() {
  const config = {
    database: !!process.env.DATABASE_URL,
    openai: !!process.env.OPENAI_API_KEY,
    linkedin: !!(process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET)
  };

  const missing = Object.entries(config)
    .filter(([, configured]) => !configured)
    .map(([name]) => name);

  return NextResponse.json({
    success: true,
    configured: config,
    missing,
    ready: missing.length === 0,
    message: missing.length === 0 
      ? 'All environment variables are configured!' 
      : `Missing configuration: ${missing.join(', ')}`
  });
}
