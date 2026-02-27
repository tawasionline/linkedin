import { NextRequest, NextResponse } from 'next/server';
import { db, fromObjectId, toObjectId } from '@/lib/db-mongo';

// GET - Get current account
export async function GET() {
  try {
    const account = await db.account.findFirst({ isActive: true });
    
    if (!account) {
      return NextResponse.json({ 
        success: true, 
        account: null,
        needsConnection: true
      });
    }

    // Get counts
    const postsCount = await db.posts.count({ authorId: account._id.toString() });
    const styleSamplesCount = await db.styleSamples.count({ 
      accountId: account._id.toString(),
      isActive: true 
    });

    // Get style samples
    const styleSamples = await db.styleSamples.findMany({
      where: { accountId: account._id.toString(), isActive: true },
      orderBy: { createdAt: 'desc' },
      limit: 10
    });

    return NextResponse.json({ 
      success: true, 
      account: {
        ...account,
        id: fromObjectId(account._id),
        styleSamples: styleSamples.map(s => ({ ...s, id: fromObjectId(s._id) })),
        _count: { posts: postsCount, styleSamples: styleSamplesCount }
      }
    });
  } catch (error) {
    console.error('Error fetching account:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch account' },
      { status: 500 }
    );
  }
}

// PUT - Update account
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, email, profileUrl, headline } = body;

    const account = await db.account.findFirst({ isActive: true });

    if (!account) {
      return NextResponse.json(
        { success: false, error: 'No active account found. Please connect LinkedIn first.' },
        { status: 400 }
      );
    }

    const updatedAccount = await db.account.update(account._id.toString(), {
      name,
      email,
      profileUrl,
      headline
    });

    return NextResponse.json({ 
      success: true, 
      account: { ...updatedAccount, id: fromObjectId(updatedAccount!._id) }
    });
  } catch (error) {
    console.error('Error updating account:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update account' },
      { status: 500 }
    );
  }
}
