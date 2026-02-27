import { NextRequest, NextResponse } from 'next/server';
import { db, fromObjectId } from '@/lib/db-mongo';
import { analyzeWritingStyle } from '@/lib/ai-service';

// GET - Get style samples
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '20');

    const account = await db.account.findFirst({ isActive: true });

    if (!account) {
      return NextResponse.json({ success: true, samples: [], analysis: null });
    }

    const samples = await db.styleSamples.findMany({
      where: { accountId: account._id.toString(), isActive: true },
      orderBy: { createdAt: 'desc' },
      limit
    });

    // Get style analysis
    const analysis = await analyzeWritingStyle(samples.map(s => s.originalText));

    return NextResponse.json({ 
      success: true, 
      samples: samples.map(s => ({ ...s, id: fromObjectId(s._id) })),
      analysis 
    });
  } catch (error) {
    console.error('Error fetching style samples:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch style samples' },
      { status: 500 }
    );
  }
}

// POST - Add a style sample
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { originalText, category, context, source } = body;

    if (!originalText) {
      return NextResponse.json(
        { success: false, error: 'Text is required' },
        { status: 400 }
      );
    }

    const account = await db.account.findFirst({ isActive: true });

    if (!account) {
      return NextResponse.json(
        { success: false, error: 'No active account found. Please connect LinkedIn first.' },
        { status: 400 }
      );
    }

    const sample = await db.styleSamples.create({
      accountId: account._id.toString(),
      originalText,
      category: category || 'general',
      context,
      source: source || 'manual',
      isActive: true
    });

    return NextResponse.json({ 
      success: true, 
      sample: { ...sample, id: fromObjectId(sample._id) }
    });
  } catch (error) {
    console.error('Error creating style sample:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create style sample' },
      { status: 500 }
    );
  }
}

// DELETE - Delete a style sample
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Sample ID is required' },
        { status: 400 }
      );
    }

    await db.styleSamples.delete(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting style sample:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete style sample' },
      { status: 500 }
    );
  }
}
