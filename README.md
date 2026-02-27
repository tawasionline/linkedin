# LinkedIn AI Assistant

An AI-powered LinkedIn assistant that automatically manages comments on your posts, generates style-matching replies, and holds negative comments for approval.

## Features

- 🔗 **LinkedIn Integration** - Connect your real LinkedIn account via OAuth
- 🤖 **AI-Powered Replies** - Generates responses that mimic your writing style using OpenAI
- ⚠️ **Negative Comment Detection** - Automatically identifies negative comments and holds them for review
- ✏️ **Edit & Approve** - Review, edit, and approve AI-suggested replies before publishing
- 📊 **Dashboard** - Track posts, comments, and reply statistics

## Tech Stack

- **Frontend**: Next.js 16, React, TypeScript, Tailwind CSS, shadcn/ui
- **Backend**: Next.js API Routes
- **Database**: MongoDB with Prisma ORM
- **AI**: OpenAI (GPT-4o-mini)

## Prerequisites

- Node.js 18+ or Bun
- MongoDB (local or Atlas)
- OpenAI API Key
- LinkedIn Developer App

## Setup

### 1. Clone the Repository

```bash
git clone <your-repo-url>
cd linkedin-ai-assistant
```

### 2. Install Dependencies

```bash
bun install
# or
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the root directory:

```env
# MongoDB Connection String
DATABASE_URL=mongodb+srv://username:password@cluster.mongodb.net/linkedin?retryWrites=true&w=majority

# OpenAI API Key (get from https://platform.openai.com/api-keys)
OPENAI_API_KEY=sk-your-openai-api-key

# LinkedIn OAuth (create app at https://www.linkedin.com/developers/apps)
LINKEDIN_CLIENT_ID=your_linkedin_client_id
LINKEDIN_CLIENT_SECRET=your_linkedin_client_secret
LINKEDIN_REDIRECT_URI=http://localhost:3000/api/linkedin/callback
```

### 4. Setup LinkedIn App

1. Go to [LinkedIn Developer Portal](https://www.linkedin.com/developers/apps)
2. Create a new app
3. In the **Auth** tab, note your **Client ID** and **Client Secret**
4. Add redirect URL: `http://localhost:3000/api/linkedin/callback`
5. In the **Products** tab, request access to:
   - "Sign In with LinkedIn"
   - "Share on LinkedIn" (if available)

### 5. Push Database Schema

```bash
bun run db:push
# or
npm run db:push
```

### 6. Run Development Server

```bash
bun run dev
# or
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

1. **Connect LinkedIn**: Click "Connect LinkedIn" and authorize the app
2. **Add Style Samples**: Go to Settings and add examples of how you typically write
3. **Sync Posts**: Click "Sync Now" to fetch your recent LinkedIn posts
4. **Review Comments**: Comments are automatically analyzed and replies generated
5. **Approve Replies**: Negative comments require your approval before publishing

## Project Structure

```
src/
├── app/
│   ├── page.tsx              # Main dashboard
│   └── api/
│       ├── linkedin/
│       │   ├── connect/      # OAuth initiation
│       │   ├── callback/     # OAuth callback
│       │   ├── sync/         # Sync posts/comments
│       │   └── disconnect/   # Disconnect account
│       ├── posts/            # Posts CRUD
│       ├── comments/         # Comments with AI
│       ├── replies/          # Reply management
│       ├── style-samples/    # Writing style samples
│       └── config/           # Configuration check
├── lib/
│   ├── linkedin-service.ts   # LinkedIn API client
│   ├── ai-service.ts         # OpenAI integration
│   └── db.ts                 # Database client
└── prisma/
    └── schema.prisma         # Database schema
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/linkedin/connect` | GET | Initiate LinkedIn OAuth |
| `/api/linkedin/callback` | GET | OAuth callback handler |
| `/api/linkedin/sync` | POST | Sync posts and comments |
| `/api/linkedin/sync` | GET | Get connection status |
| `/api/posts` | GET/POST | Manage posts |
| `/api/comments` | GET/POST | Manage comments |
| `/api/replies` | GET/PUT | Manage AI replies |
| `/api/style-samples` | GET/POST/DELETE | Manage writing samples |

## OpenAI Costs

Using GPT-4o-mini for this application is very affordable:
- ~$0.15 per 1M input tokens
- ~$0.60 per 1M output tokens

Typical usage for a LinkedIn assistant: **$1-5/month**

## Troubleshooting

### LinkedIn Connection Issues
- Ensure redirect URL matches exactly in your LinkedIn app
- Check that required OAuth scopes are enabled
- Verify Client ID and Secret are correct

### Database Connection Issues
- Check MongoDB connection string format
- Ensure IP whitelist includes your IP (for Atlas)
- Verify database user has read/write permissions

### AI Not Working
- Verify `OPENAI_API_KEY` is set correctly
- Check your OpenAI account has available credits
- Ensure the API key has not expired

## License

MIT
