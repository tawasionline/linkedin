// LinkedIn OAuth Configuration
// Users need to create a LinkedIn App at https://www.linkedin.com/developers/
// and add the Client ID and Client Secret

const LINKEDIN_AUTH_URL = 'https://www.linkedin.com/oauth/v2/authorization';
const LINKEDIN_TOKEN_URL = 'https://www.linkedin.com/oauth/v2/accessToken';
const LINKEDIN_API_BASE = 'https://api.linkedin.com/v2';

// Required scopes for the application
// Using OpenID Connect scopes (new LinkedIn API)
// openid - Basic authentication
// profile - Access to name and photo
// email - Access to email address
// w_member_social - Write posts and comments (for publishing replies)
// Note: r_member_social for reading posts requires Marketing Developer Platform access
const REQUIRED_SCOPES = [
  'openid',
  'profile',
  'email',
  'w_member_social'
].join(' ');

// In-memory OAuth state store (avoids MongoDB replica set requirement)
// State is short-lived (10 min) so memory store is sufficient for single-instance
const oauthStateStore = new Map<string, { expiresAt: number }>();

// Clean up expired states every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [state, data] of oauthStateStore.entries()) {
    if (data.expiresAt < now) {
      oauthStateStore.delete(state);
    }
  }
}, 5 * 60 * 1000);

export interface LinkedInProfile {
  id: string;
  firstName: string;
  lastName: string;
  profilePicture?: string;
  headline?: string;
}

export interface LinkedInPost {
  id: string;
  urn: string;
  content: string;
  mediaUrl?: string;
  postedAt: string;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  postUrl: string;
}

export interface LinkedInComment {
  id: string;
  urn: string;
  commenterName: string;
  commenterProfileUrl?: string;
  commenterImageUrl?: string;
  content: string;
  commentedAt: string;
}

export interface LinkedInCredentials {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

/**
 * Get LinkedIn credentials from settings or environment
 */
export function getLinkedInCredentials(): LinkedInCredentials | null {
  const clientId = process.env.LINKEDIN_CLIENT_ID;
  const clientSecret = process.env.LINKEDIN_CLIENT_SECRET;
  const redirectUri = process.env.LINKEDIN_REDIRECT_URI || `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/linkedin/callback`;

  if (!clientId || !clientSecret) {
    return null;
  }

  return { clientId, clientSecret, redirectUri };
}

/**
 * Generate LinkedIn OAuth authorization URL
 */
export async function generateAuthUrl(state: string): Promise<string | null> {
  const credentials = getLinkedInCredentials();
  if (!credentials) return null;

  // Store state in memory (avoids MongoDB replica set requirement)
  oauthStateStore.set(state, {
    expiresAt: Date.now() + 10 * 60 * 1000 // 10 minutes
  });

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: credentials.clientId,
    redirect_uri: credentials.redirectUri,
    scope: REQUIRED_SCOPES,
    state
  });

  return `${LINKEDIN_AUTH_URL}?${params.toString()}`;
}

/**
 * Exchange authorization code for access token
 */
export async function exchangeCodeForToken(code: string): Promise<{
  access_token: string;
  refresh_token?: string;
  expires_in: number;
} | null> {
  const credentials = getLinkedInCredentials();
  if (!credentials) return null;

  try {
    const response = await fetch(LINKEDIN_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        client_id: credentials.clientId,
        client_secret: credentials.clientSecret,
        redirect_uri: credentials.redirectUri
      }).toString()
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('Token exchange failed:', error);
      return null;
    }

    return await response.json();
  } catch (error) {
    console.error('Error exchanging code for token:', error);
    return null;
  }
}

/**
 * Get user's LinkedIn profile
 * Uses OpenID Connect userinfo endpoint
 */
export async function getProfile(accessToken: string): Promise<LinkedInProfile | null> {
  try {
    // Try OpenID Connect userinfo endpoint first (new API)
    const userinfoRes = await fetch('https://api.linkedin.com/v2/userinfo', {
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    if (userinfoRes.ok) {
      const userinfo = await userinfoRes.json();
      return {
        id: userinfo.sub,
        firstName: userinfo.given_name || userinfo.name?.split(' ')[0] || '',
        lastName: userinfo.family_name || userinfo.name?.split(' ').slice(1).join(' ') || '',
        profilePicture: userinfo.picture,
        headline: ''
      };
    }

    // Fallback to old API if OpenID Connect fails
    const profileRes = await fetch(`${LINKEDIN_API_BASE}/me`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    if (!profileRes.ok) return null;

    const profile = await profileRes.json();

    // Get profile picture
    let profilePicture: string | undefined;
    try {
      const pictureRes = await fetch(
        `${LINKEDIN_API_BASE}/me?projection=(profilePicture(displayImage~:playableStreams))`,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`
          }
        }
      );
      
      if (pictureRes.ok) {
        const pictureData = await pictureRes.json();
        const elements = pictureData?.profilePicture?.['displayImage~']?.elements;
        if (elements && elements.length > 0) {
          // Get the last (largest) image
          profilePicture = elements[elements.length - 1]?.identifiers?.[0]?.identifier;
        }
      }
    } catch {
      // Profile picture is optional
    }

    return {
      id: profile.id,
      firstName: profile.localizedFirstName || profile.firstName,
      lastName: profile.localizedLastName || profile.lastName,
      profilePicture,
      headline: profile.localizedHeadline || profile.headline
    };
  } catch (error) {
    console.error('Error fetching profile:', error);
    return null;
  }
}

/**
 * Get user's email address
 * Uses OpenID Connect userinfo endpoint
 */
export async function getEmail(accessToken: string): Promise<string | null> {
  try {
    // Try OpenID Connect userinfo endpoint first (includes email)
    const userinfoRes = await fetch('https://api.linkedin.com/v2/userinfo', {
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    if (userinfoRes.ok) {
      const userinfo = await userinfoRes.json();
      if (userinfo.email) {
        return userinfo.email;
      }
    }

    // Fallback to old email API
    const response = await fetch(`${LINKEDIN_API_BASE}/emailAddress?q=members&projection=(elements*(handle~))`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    if (!response.ok) return null;

    const data = await response.json();
    return data?.elements?.[0]?.['handle~']?.emailAddress || null;
  } catch (error) {
    console.error('Error fetching email:', error);
    return null;
  }
}

/**
 * Get user's recent posts (Shares UGC)
 * Note: This requires the Marketing Developer Platform or specific API access
 */
export async function getRecentPosts(accessToken: string, personUrn: string): Promise<LinkedInPost[]> {
  try {
    // Get the author URN from person URN
    const authorUrn = personUrn.startsWith('urn:li:person:') 
      ? personUrn.replace('urn:li:person:', 'urn:li:member:')
      : personUrn;

    // Fetch shares/posts
    const response = await fetch(
      `${LINKEDIN_API_BASE}/shares?q=owners&owners=${encodeURIComponent(authorUrn)}&sharesPerOwner=50&projection=(elements*(id,urn,created,content,contentLocale,edited,lastModified,activity,shareStatistics))`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      }
    );

    if (!response.ok) {
      console.error('Failed to fetch posts:', await response.text());
      return [];
    }

    const data = await response.json();
    
    if (!data.elements || !Array.isArray(data.elements)) {
      return [];
    }

    return data.elements.map((share: Record<string, unknown>) => {
      const content = share.content as Record<string, unknown> | undefined;
      const entity = content?.entity as Record<string, unknown> | undefined;
      const stats = share.shareStatistics as Record<string, unknown> | undefined;
      const contentUrls = content?.contentUrls as Array<Record<string, unknown>> | undefined;

      return {
        id: share.id as string,
        urn: share.urn as string,
        content: (content?.description as string) ||
                 (content?.title as string) ||
                 (entity?.title as string) || '',
        mediaUrl: contentUrls?.[0]?.url as string | undefined,
        postedAt: (share.created as string) || new Date().toISOString(),
        likesCount: (stats?.numLikes as number) || 0,
        commentsCount: (stats?.numComments as number) || 0,
        sharesCount: 0,
        postUrl: `https://www.linkedin.com/feed/update/${share.urn}`
      };
    });
  } catch (error) {
    console.error('Error fetching posts:', error);
    return [];
  }
}

/**
 * Get comments on a post
 */
export async function getPostComments(accessToken: string, postUrn: string): Promise<LinkedInComment[]> {
  try {
    const response = await fetch(
      `${LINKEDIN_API_BASE}/socialActions/${encodeURIComponent(postUrn)}/comments`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      }
    );

    if (!response.ok) {
      // If this fails, the post might not support comments or API access is limited
      console.error('Failed to fetch comments:', await response.text());
      return [];
    }

    const data = await response.json();
    
    if (!data.elements || !Array.isArray(data.elements)) {
      return [];
    }

    return data.elements.map((comment: Record<string, unknown>) => {
      const actor = comment.actor as Record<string, unknown> || {};
      return {
        id: comment.id as string,
        urn: comment.$URN as string || comment.id as string,
        commenterName: (actor.name as string) || 'LinkedIn Member',
        commenterProfileUrl: actor.url as string | undefined,
        commenterImageUrl: (actor.image as Record<string, unknown>)?.url as string | undefined,
        content: (comment.message as Record<string, unknown>)?.text as string || '',
        commentedAt: comment.created as string || new Date().toISOString()
      };
    });
  } catch (error) {
    console.error('Error fetching comments:', error);
    return [];
  }
}

/**
 * Post a reply to a comment
 */
export async function postCommentReply(
  accessToken: string,
  commentUrn: string,
  message: string
): Promise<boolean> {
  try {
    const response = await fetch(
      `${LINKEDIN_API_BASE}/socialActions/${encodeURIComponent(commentUrn)}/comments`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'X-Restli-Protocol-Version': '2.0.0'
        },
        body: JSON.stringify({
          actor: 'urn:li:person:me',
          message: {
            text: message
          }
        })
      }
    );

    return response.ok;
  } catch (error) {
    console.error('Error posting reply:', error);
    return false;
  }
}

/**
 * Verify OAuth state (using in-memory store)
 */
export async function verifyState(state: string): Promise<boolean> {
  const storedState = oauthStateStore.get(state);

  if (!storedState) return false;
  
  if (storedState.expiresAt < Date.now()) {
    oauthStateStore.delete(state);
    return false;
  }

  // Delete used state (one-time use)
  oauthStateStore.delete(state);
  return true;
}

/**
 * Check if LinkedIn credentials are configured
 */
export function isLinkedInConfigured(): boolean {
  return !!(process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET);
}
