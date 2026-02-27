import { NextRequest, NextResponse } from 'next/server';
import { db, fromObjectId } from '@/lib/db-mongo';
import { getRecentPosts, getPostComments } from '@/lib/linkedin-service';
import { analyzeSentiment, generateStyleMatchingReply } from '@/lib/ai-service';

/**
 * Sync posts and comments from LinkedIn
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { syncType } = body; // 'posts', 'comments', or 'all'

    // Get connected LinkedIn account (has access token)
    const account = await db.account.findFirst({ 
      isActive: true,
      accessToken: { $ne: null } as unknown as { not: null }
    });

    if (!account || !account.accessToken) {
      return NextResponse.json({
        success: false,
        error: 'No connected LinkedIn account found'
      }, { status: 400 });
    }

    // Get style samples for AI
    const styleSamples = (await db.styleSamples.findMany({
      where: { accountId: account._id.toString(), isActive: true },
      limit: 10
    })).map(s => s.originalText);

    const results = {
      postsSynced: 0,
      commentsSynced: 0,
      repliesGenerated: 0
    };

    // Sync posts
    if (syncType === 'posts' || syncType === 'all') {
      const personUrn = `urn:li:person:${account.linkedinId}`;
      const posts = await getRecentPosts(account.accessToken, personUrn);

      for (const post of posts) {
        // Check if post already exists
        const existingPost = await db.posts.findByLinkedinId(post.id);

        if (!existingPost) {
          await db.posts.create({
            linkedinPostId: post.id,
            urn: post.urn,
            authorId: account._id.toString(),
            content: post.content,
            postUrl: post.postUrl,
            mediaUrl: post.mediaUrl,
            likesCount: post.likesCount,
            commentsCount: post.commentsCount,
            sharesCount: post.sharesCount,
            postedAt: new Date(post.postedAt)
          });
          results.postsSynced++;
        } else {
          // Update counts and URN
          await db.posts.update(existingPost._id.toString(), {
            urn: post.urn,
            likesCount: post.likesCount,
            commentsCount: post.commentsCount,
            sharesCount: post.sharesCount
          });
        }
      }
    }

    // Sync comments
    if (syncType === 'comments' || syncType === 'all') {
      const posts = await db.posts.findMany({
        where: { authorId: account._id.toString() }
      });

      for (const post of posts) {
        // Get post URN
        const postUrn = post.urn || `urn:li:share:${post.linkedinPostId}`;
        const comments = await getPostComments(account.accessToken, postUrn);

        for (const comment of comments) {
          // Check if comment already exists
          const existingComment = await db.comments.findByLinkedinId(comment.id);

          if (!existingComment) {
            // Analyze sentiment
            const sentiment = await analyzeSentiment(comment.content);

            // Create comment
            const newComment = await db.comments.create({
              linkedinCommentId: comment.id,
              postId: post._id.toString(),
              commenterName: comment.commenterName,
              commenterProfileUrl: comment.commenterProfileUrl,
              commenterImageUrl: comment.commenterImageUrl,
              content: comment.content,
              sentiment: sentiment.sentiment,
              sentimentScore: sentiment.score,
              isProcessed: false,
              commentedAt: new Date(comment.commentedAt)
            });

            // Generate AI reply
            const reply = await generateStyleMatchingReply(
              post.content,
              comment.content,
              comment.commenterName,
              styleSamples,
              sentiment.sentiment === 'negative'
            );

            // Create AI reply
            await db.replies.create({
              commentId: newComment._id.toString(),
              generatedContent: reply.content,
              status: 'pending',
              isNegative: sentiment.sentiment === 'negative',
              confidenceScore: reply.confidenceScore,
              styleMatchScore: reply.styleMatchScore
            });

            results.commentsSynced++;
            results.repliesGenerated++;
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      results
    });
  } catch (error) {
    console.error('Error syncing LinkedIn data:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to sync LinkedIn data'
    }, { status: 500 });
  }
}

/**
 * Get sync status
 */
export async function GET() {
  try {
    // Get connected LinkedIn account (has access token)
    const account = await db.account.findFirst({ 
      isActive: true,
      accessToken: { $ne: null } as unknown as { not: null }
    });

    if (!account) {
      return NextResponse.json({
        success: true,
        connected: false
      });
    }

    const postsCount = await db.posts.count({ authorId: account._id.toString() });
    const styleSamplesCount = await db.styleSamples.count({ 
      accountId: account._id.toString() 
    });
    
    const totalComments = await db.comments.count({
      postId: { $in: (await db.posts.findMany({ where: { authorId: account._id.toString() } })).map(p => p._id.toString()) }
    });

    const pendingReplies = await db.replies.count({
      isNegative: true,
      status: 'pending'
    });

    return NextResponse.json({
      success: true,
      connected: true,
      account: {
        name: account.name,
        headline: account.headline,
        profileImageUrl: account.profileImageUrl
      },
      stats: {
        posts: postsCount,
        comments: totalComments,
        styleSamples: styleSamplesCount,
        pendingReplies
      },
      tokenExpiresAt: account.tokenExpiresAt
    });
  } catch (error) {
    console.error('Error getting sync status:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to get sync status'
    }, { status: 500 });
  }
}
