import { NextRequest, NextResponse } from 'next/server';
import { verifyState, exchangeCodeForToken, getProfile, getEmail } from '@/lib/linkedin-service';
import { db, fromObjectId } from '@/lib/db-mongo';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');
  const errorDescription = searchParams.get('error_description');

  // Handle OAuth errors
  if (error) {
    const redirectUrl = new URL('/', request.url);
    redirectUrl.searchParams.set('linkedin_error', errorDescription || error);
    return NextResponse.redirect(redirectUrl);
  }

  // Validate required parameters
  if (!code || !state) {
    const redirectUrl = new URL('/', request.url);
    redirectUrl.searchParams.set('linkedin_error', 'Missing authorization code or state');
    return NextResponse.redirect(redirectUrl);
  }

  // Verify state for CSRF protection
  const isValidState = await verifyState(state);
  if (!isValidState) {
    const redirectUrl = new URL('/', request.url);
    redirectUrl.searchParams.set('linkedin_error', 'Invalid or expired state. Please try again.');
    return NextResponse.redirect(redirectUrl);
  }

  try {
    // Exchange code for token
    const tokenData = await exchangeCodeForToken(code);
    if (!tokenData) {
      throw new Error('Failed to exchange authorization code for token');
    }

    const { access_token, refresh_token, expires_in } = tokenData;

    // Get user profile
    const profile = await getProfile(access_token);
    if (!profile) {
      throw new Error('Failed to fetch LinkedIn profile');
    }

    // Get user email
    const email = await getEmail(access_token);

    // Calculate token expiration
    const tokenExpiresAt = new Date(Date.now() + expires_in * 1000);

    const accountName = `${profile.firstName} ${profile.lastName}`;
    const accountData = {
      name: accountName,
      email: email,
      profileImageUrl: profile.profilePicture,
      headline: profile.headline,
      accessToken: access_token,
      refreshToken: refresh_token,
      tokenExpiresAt,
      isActive: true
    };

    // Try to find existing account first
    const existingAccount = await db.account.findFirst({ linkedinId: profile.id });

    if (existingAccount) {
      // Update existing account
      await db.account.update(existingAccount._id.toString(), accountData);
    } else {
      // Create new account
      await db.account.create({
        linkedinId: profile.id,
        ...accountData
      });
    }

    // Redirect to dashboard with success message
    const redirectUrl = new URL('/', request.url);
    redirectUrl.searchParams.set('linkedin_connected', 'true');
    redirectUrl.searchParams.set('account_name', accountName);
    
    return NextResponse.redirect(redirectUrl);
  } catch (error) {
    console.error('LinkedIn OAuth callback error:', error);
    const redirectUrl = new URL('/', request.url);
    redirectUrl.searchParams.set('linkedin_error', error instanceof Error ? error.message : 'Failed to connect LinkedIn account');
    return NextResponse.redirect(redirectUrl);
  }
}
