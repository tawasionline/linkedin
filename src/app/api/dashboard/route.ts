import { NextResponse } from 'next/server';
import { db, fromObjectId } from '@/lib/db-mongo';

// GET - Get dashboard stats
export async function GET() {
  try {
    // Get counts
    const [
      totalPosts,
      totalComments,
      pendingReplies,
      approvedReplies,
      rejectedReplies,
      publishedReplies,
      autoPublishedReplies,
      negativeComments
    ] = await Promise.all([
      db.posts.count(),
      db.comments.count(),
      db.replies.count({ status: 'pending' }),
      db.replies.count({ status: 'approved' }),
      db.replies.count({ status: 'rejected' }),
      db.replies.count({ status: 'published' }),
      db.replies.count({ status: 'auto_published' }),
      db.comments.count({ sentiment: 'negative' })
    ]);

    // Get recent comments with post info
    const recentComments = await db.comments.findMany({
      orderBy: { createdAt: 'desc' },
      limit: 5
    });

    // Enrich comments with post info
    const enrichedComments = await Promise.all(
      recentComments.map(async (comment) => {
        const post = await db.posts.findById(comment.postId);
        const reply = await db.replies.findMany({ 
          where: { commentId: comment._id.toString() },
          limit: 1 
        });
        return {
          ...comment,
          id: fromObjectId(comment._id),
          post: post ? { content: post.content } : null,
          aiReply: reply[0] ? { ...reply[0], id: fromObjectId(reply[0]._id) } : null
        };
      })
    );

    // Get recent replies with comment and post info
    const recentReplies = await db.replies.findMany({
      orderBy: { createdAt: 'desc' },
      limit: 5
    });

    const enrichedReplies = await Promise.all(
      recentReplies.map(async (reply) => {
        const comment = await db.comments.findById(reply.commentId);
        const post = comment ? await db.posts.findById(comment.postId) : null;
        return {
          ...reply,
          id: fromObjectId(reply._id),
          comment: comment ? {
            ...comment,
            id: fromObjectId(comment._id),
            post: post ? { content: post.content } : null
          } : null
        };
      })
    );

    // Get sentiment distribution
    const sentimentGroups = await db.comments.groupBy('sentiment');
    const sentimentDistribution = sentimentGroups.reduce((acc, item) => {
      acc[item._id || 'unknown'] = item.count;
      return acc;
    }, {} as Record<string, number>);

    // Get negative comments that need attention
    const negativeReplies = await db.replies.findMany({
      where: { isNegative: true, status: 'pending' },
      orderBy: { createdAt: 'desc' },
      limit: 10
    });

    const negativeNeedsAttention = await Promise.all(
      negativeReplies.map(async (reply) => {
        const comment = await db.comments.findById(reply.commentId);
        const post = comment ? await db.posts.findById(comment.postId) : null;
        return {
          ...reply,
          id: fromObjectId(reply._id),
          comment: comment ? {
            ...comment,
            id: fromObjectId(comment._id),
            post: post ? { content: post.content } : null
          } : null
        };
      })
    );

    return NextResponse.json({
      success: true,
      stats: {
        totalPosts,
        totalComments,
        pendingReplies,
        approvedReplies,
        rejectedReplies,
        publishedReplies,
        autoPublishedReplies,
        negativeComments,
        autoPublishRate: totalComments > 0 
          ? Math.round((autoPublishedReplies / totalComments) * 100) 
          : 0
      },
      sentimentDistribution,
      recentComments: enrichedComments,
      recentReplies: enrichedReplies,
      negativeNeedsAttention
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch dashboard stats' },
      { status: 500 }
    );
  }
}
