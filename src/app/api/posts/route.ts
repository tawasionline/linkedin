import { NextRequest, NextResponse } from 'next/server';
import { db, fromObjectId } from '@/lib/db-mongo';

// GET - Get all posts with comments
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = parseInt(searchParams.get('offset') || '0');

    const posts = await db.posts.findMany({
      orderBy: { postedAt: 'desc' },
      limit,
      skip: offset
    });

    const total = await db.posts.count();

    // Enrich posts with author and comments
    const enrichedPosts = await Promise.all(
      posts.map(async (post) => {
        const author = await db.account.findById(post.authorId);
        const comments = await db.comments.findMany({
          where: { postId: post._id.toString() },
          orderBy: { commentedAt: 'desc' }
        });

        // Enrich comments with replies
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

        return {
          ...post,
          id: fromObjectId(post._id),
          author: author ? { name: author.name, profileImageUrl: author.profileImageUrl, headline: author.headline } : null,
          comments: enrichedComments,
          _count: { comments: comments.length }
        };
      })
    );

    return NextResponse.json({
      success: true,
      posts: enrichedPosts,
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + limit < total
      }
    });
  } catch (error) {
    console.error('Error fetching posts:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch posts' },
      { status: 500 }
    );
  }
}

// POST - Create a new post (for demo/testing)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { content, postUrl, mediaUrl } = body;

    const account = await db.account.findFirst({ isActive: true });

    if (!account) {
      return NextResponse.json(
        { success: false, error: 'No active account found. Please connect LinkedIn first.' },
        { status: 400 }
      );
    }

    const post = await db.posts.create({
      linkedinPostId: `post_${Date.now()}`,
      authorId: account._id.toString(),
      content,
      postUrl,
      mediaUrl,
      likesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      postedAt: new Date()
    });

    const author = await db.account.findById(account._id.toString());

    return NextResponse.json({ 
      success: true, 
      post: { 
        ...post, 
        id: fromObjectId(post._id),
        author: author ? { name: author.name, profileImageUrl: author.profileImageUrl } : null
      }
    });
  } catch (error) {
    console.error('Error creating post:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create post' },
      { status: 500 }
    );
  }
}

// DELETE - Delete a post
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Post ID is required' },
        { status: 400 }
      );
    }

    await db.posts.delete(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting post:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete post' },
      { status: 500 }
    );
  }
}
