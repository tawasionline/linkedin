import { NextRequest, NextResponse } from 'next/server';
import { db, fromObjectId } from '@/lib/db-mongo';
import { suggestImprovements } from '@/lib/ai-service';

// GET - Get replies by status
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const isNegative = searchParams.get('isNegative');
    const limit = parseInt(searchParams.get('limit') || '50');

    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (isNegative === 'true') where.isNegative = true;
    if (isNegative === 'false') where.isNegative = false;

    const replies = await db.replies.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      limit
    });

    // Enrich with comment and post info
    const enrichedReplies = await Promise.all(
      replies.map(async (reply) => {
        const comment = await db.comments.findById(reply.commentId);
        const post = comment ? await db.posts.findById(comment.postId) : null;
        return {
          ...reply,
          id: fromObjectId(reply._id),
          comment: comment ? {
            ...comment,
            id: fromObjectId(comment._id),
            post: post ? { content: post.content, id: fromObjectId(post._id) } : null
          } : null
        };
      })
    );

    return NextResponse.json({ success: true, replies: enrichedReplies });
  } catch (error) {
    console.error('Error fetching replies:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch replies' },
      { status: 500 }
    );
  }
}

// PUT - Update reply (edit content or change status)
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, editedContent, status, action } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Reply ID is required' },
        { status: 400 }
      );
    }

    const updateData: Record<string, unknown> = {};

    if (editedContent !== undefined) {
      updateData.editedContent = editedContent;
      updateData.finalContent = editedContent;
    }

    if (action === 'approve') {
      updateData.status = 'approved';
      updateData.finalContent = editedContent || undefined;
    } else if (action === 'reject') {
      updateData.status = 'rejected';
    } else if (action === 'publish') {
      updateData.status = 'published';
      updateData.publishedAt = new Date();
      updateData.finalContent = editedContent || undefined;
    } else if (action === 'auto_publish') {
      updateData.status = 'auto_published';
      updateData.publishedAt = new Date();
    } else if (status) {
      updateData.status = status;
    }

    const reply = await db.replies.update(id, updateData);

    // Mark comment as processed
    if (action === 'publish' || action === 'auto_publish') {
      await db.comments.update(reply!.commentId, { isProcessed: true });
    }

    return NextResponse.json({ 
      success: true, 
      reply: { ...reply, id: fromObjectId(reply!._id) }
    });
  } catch (error) {
    console.error('Error updating reply:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update reply' },
      { status: 500 }
    );
  }
}

// POST - Get improvement suggestions
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { replyId } = body;

    if (!replyId) {
      return NextResponse.json(
        { success: false, error: 'Reply ID is required' },
        { status: 400 }
      );
    }

    const reply = await db.replies.findById(replyId);

    if (!reply) {
      return NextResponse.json(
        { success: false, error: 'Reply not found' },
        { status: 404 }
      );
    }

    const comment = await db.comments.findById(reply.commentId);
    const post = comment ? await db.posts.findById(comment.postId) : null;
    const author = post ? await db.account.findById(post.authorId) : null;
    
    const styleSamples = author 
      ? (await db.styleSamples.findMany({ 
          where: { accountId: author._id.toString(), isActive: true },
          limit: 5 
        })).map(s => s.originalText)
      : [];

    const suggestions = await suggestImprovements(
      reply.editedContent || reply.generatedContent,
      post?.content || '',
      comment?.content || '',
      styleSamples
    );

    return NextResponse.json({ success: true, suggestions });
  } catch (error) {
    console.error('Error getting suggestions:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to get suggestions' },
      { status: 500 }
    );
  }
}
