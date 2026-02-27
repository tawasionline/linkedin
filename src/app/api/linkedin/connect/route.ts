import { NextResponse } from 'next/server';
import { generateAuthUrl, isLinkedInConfigured } from '@/lib/linkedin-service';
import { randomBytes } from 'crypto';

export async function GET() {
  // Check if LinkedIn is configured
  if (!isLinkedInConfigured()) {
    return NextResponse.json({
      success: false,
      error: 'LinkedIn integration not configured',
      message: 'Please add LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET to your environment variables. Create a LinkedIn App at https://www.linkedin.com/developers/apps',
      setupRequired: true
    }, { status: 400 });
  }

  try {
    // Generate a random state for CSRF protection
    const state = randomBytes(16).toString('hex');
    
    // Generate the authorization URL
    const authUrl = await generateAuthUrl(state);
    
    if (!authUrl) {
      return NextResponse.json({
        success: false,
        error: 'Failed to generate authorization URL'
      }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      authUrl
    });
  } catch (error) {
    console.error('Error initiating LinkedIn connection:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to initiate LinkedIn connection'
    }, { status: 500 });
  }
}
