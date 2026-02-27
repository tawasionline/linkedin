import { NextResponse } from 'next/server';
import { db } from '@/lib/db-mongo';

/**
 * Disconnect LinkedIn account
 */
export async function POST() {
  try {
    const account = await db.account.findFirst({ 
      isActive: true,
      accessToken: { $ne: null } as unknown as { not: null }
    });

    if (!account) {
      return NextResponse.json({
        success: false,
        error: 'No connected LinkedIn account found'
      }, { status: 400 });
    }

    // Remove tokens
    await db.account.update(account._id.toString(), {
      accessToken: null,
      refreshToken: null,
      tokenExpiresAt: null
    });

    return NextResponse.json({
      success: true,
      message: 'LinkedIn account disconnected'
    });
  } catch (error) {
    console.error('Error disconnecting LinkedIn:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to disconnect LinkedIn account'
    }, { status: 500 });
  }
}
