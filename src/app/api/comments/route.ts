import { NextRequest, NextResponse } from 'next/server';
import { db, fromObjectId } from '@/lib/db-mongo';

// GET - Get comments
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const postId = searchParams.get('postId');
    const limit = parseInt(searchParams.get('limit') || '50');

    const where: Record<string, unknown> = {};
    if (postId) where.postId = postId;

    const comments = await db.comments.findMany({
      where,
      orderBy: { commentedAt: 'desc' },
      limit
    });

    // Enrich with replies
    const enrichedComments = await Promise.all(
      comments.map(async (comment) => {
        const replies = await db.replies.findMany({
          where: { commentId: comment._id.toString() },
          limit: 1
        });
        return {
          ...comment,
          id: fromObjectId(comment._id),
          aiReply: replies[0] ? { ...replies[0], id: fromObjectId(replies[0]._id) } : null
        };
      })
    );

    return NextResponse.json({ success: true, comments: enrichedComments });
  } catch (error) {
    console.error('Error fetching comments:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch comments' },
      { status: 500 }
    );
  }
}
