'use client'

import { useState, useEffect, useCallback } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { useToast } from '@/hooks/use-toast'
import { 
  MessageSquare, 
  Send, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle,
  Settings,
  FileText,
  TrendingUp,
  Users,
  ThumbsUp,
  Edit3,
  Trash2,
  Plus,
  RefreshCw,
  Linkedin,
  Sparkles,
  ExternalLink,
  Copy,
  Info
} from 'lucide-react'

interface LinkedInStatus {
  connected: boolean
  account?: {
    name: string
    headline?: string
    profileImageUrl?: string
  }
  stats?: {
    posts: number
    comments: number
    styleSamples: number
    pendingReplies: number
  }
  tokenExpiresAt?: string
}

interface DashboardStats {
  totalPosts: number
  totalComments: number
  pendingReplies: number
  approvedReplies: number
  rejectedReplies: number
  publishedReplies: number
  autoPublishedReplies: number
  negativeComments: number
  autoPublishRate: number
}

interface Post {
  id: string
  linkedinPostId: string
  urn?: string
  content: string
  postUrl?: string
  postedAt: string
  likesCount: number
  commentsCount: number
  comments: Comment[]
}

interface Comment {
  id: string
  commenterName: string
  content: string
  sentiment: string | null
  sentimentScore: number | null
  commentedAt: string
  aiReply: AIReply | null
}

interface AIReply {
  id: string
  generatedContent: string
  editedContent: string | null
  finalContent: string | null
  status: string
  isNegative: boolean
  confidenceScore: number | null
  styleMatchScore: number | null
}

interface StyleSample {
  id: string
  originalText: string
  category: string | null
  context: string | null
}

interface StyleAnalysis {
  tone: string
  characteristics: string[]
  suggestions: string[]
}

interface Account {
  id: string
  name: string
  email: string | null
  profileUrl: string | null
  headline: string | null
  isConnected?: boolean
}

export default function LinkedInAIDashboard() {
  const { toast } = useToast()
  const [activeTab, setActiveTab] = useState('dashboard')
  const [loading, setLoading] = useState(false)
  const [syncing, setSyncing] = useState(false)
  
  // LinkedIn connection state
  const [linkedinStatus, setLinkedinStatus] = useState<LinkedInStatus | null>(null)
  const [showSetupInstructions, setShowSetupInstructions] = useState(false)
  
  // Data states
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [posts, setPosts] = useState<Post[]>([])
  const [pendingReplies, setPendingReplies] = useState<Array<{reply: AIReply, comment: Comment, postContent: string}>>([])
  const [styleSamples, setStyleSamples] = useState<StyleSample[]>([])
  const [styleAnalysis, setStyleAnalysis] = useState<StyleAnalysis | null>(null)
  const [account, setAccount] = useState<Account | null>(null)
  
  // Form states
  const [newStyleSample, setNewStyleSample] = useState('')
  const [editingReply, setEditingReply] = useState<string | null>(null)
  const [editedContent, setEditedContent] = useState('')
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null)

  // Check for OAuth callback messages
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const linkedinConnected = params.get('linkedin_connected')
    const linkedinError = params.get('linkedin_error')
    
    if (linkedinConnected === 'true') {
      toast({ 
        title: 'LinkedIn Connected!', 
        description: `Successfully connected to ${params.get('account_name') || 'your LinkedIn account'}` 
      })
      // Clean URL
      window.history.replaceState({}, '', '/')
    }
    
    if (linkedinError) {
      toast({ 
        title: 'Connection Failed', 
        description: linkedinError,
        variant: 'destructive'
      })
      window.history.replaceState({}, '', '/')
    }
  }, [toast])

  // Fetch LinkedIn status
  const fetchLinkedInStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/linkedin/sync')
      const data = await res.json()
      if (data.success) {
        setLinkedinStatus(data)
      }
    } catch (error) {
      console.error('Error fetching LinkedIn status:', error)
    }
  }, [])

  // Fetch all data
  const fetchAllData = useCallback(async () => {
    try {
      // Fetch dashboard stats
      const dashboardRes = await fetch('/api/dashboard')
      const dashboardData = await dashboardRes.json()
      if (dashboardData.success) {
        setStats(dashboardData.stats)
      }

      // Fetch posts
      const postsRes = await fetch('/api/posts')
      const postsData = await postsRes.json()
      if (postsData.success) {
        setPosts(postsData.posts)
      }

      // Fetch pending replies
      const repliesRes = await fetch('/api/replies?status=pending&isNegative=true')
      const repliesData = await repliesRes.json()
      if (repliesData.success) {
        setPendingReplies(repliesData.replies.map((r: AIReply & { comment: Comment & { post: { content: string } } }) => ({
          reply: r,
          comment: r.comment,
          postContent: r.comment?.post?.content || ''
        })))
      }

      // Fetch style samples
      const styleRes = await fetch('/api/style-samples')
      const styleData = await styleRes.json()
      if (styleData.success) {
        setStyleSamples(styleData.samples)
        setStyleAnalysis(styleData.analysis)
      }

      // Fetch account
      const accountRes = await fetch('/api/account')
      const accountData = await accountRes.json()
      if (accountData.success) {
        setAccount(accountData.account)
      }
    } catch (error) {
      console.error('Error fetching data:', error)
    }
  }, [])

  // Initial load
  useEffect(() => {
    fetchLinkedInStatus()
    fetchAllData()
  }, [fetchLinkedInStatus, fetchAllData])

  // Connect to LinkedIn
  const handleConnect = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/linkedin/connect')
      const data = await res.json()
      
      if (data.setupRequired) {
        setShowSetupInstructions(true)
        return
      }
      
      if (data.authUrl) {
        window.location.href = data.authUrl
      } else {
        throw new Error('Failed to get authorization URL')
      }
    } catch (error) {
      toast({ 
        title: 'Error', 
        description: 'Failed to connect to LinkedIn', 
        variant: 'destructive' 
      })
    }
    setLoading(false)
  }

  // Disconnect LinkedIn
  const handleDisconnect = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/linkedin/disconnect', { method: 'POST' })
      const data = await res.json()
      
      if (data.success) {
        setLinkedinStatus({ connected: false })
        toast({ title: 'Disconnected', description: 'LinkedIn account has been disconnected' })
      }
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to disconnect', variant: 'destructive' })
    }
    setLoading(false)
  }

  // Sync posts and comments from LinkedIn
  const handleSync = async () => {
    setSyncing(true)
    try {
      const res = await fetch('/api/linkedin/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ syncType: 'all' })
      })
      const data = await res.json()
      
      if (data.success) {
        toast({ 
          title: 'Sync Complete!', 
          description: `Synced ${data.results.postsSynced} posts, ${data.results.commentsSynced} comments` 
        })
        fetchAllData()
        fetchLinkedInStatus()
      } else {
        throw new Error(data.error)
      }
    } catch (error) {
      toast({ 
        title: 'Sync Failed', 
        description: error instanceof Error ? error.message : 'Failed to sync LinkedIn data',
        variant: 'destructive'
      })
    }
    setSyncing(false)
  }

  // Update reply
  const handleUpdateReply = async (replyId: string, action: 'approve' | 'reject' | 'publish') => {
    setLoading(true)
    try {
      const res = await fetch('/api/replies', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          id: replyId, 
          action,
          editedContent: editingReply === replyId ? editedContent : undefined
        })
      })
      const data = await res.json()
      if (data.success) {
        setEditingReply(null)
        setEditedContent('')
        fetchAllData()
        toast({ title: `Reply ${action}d!`, description: 'The reply has been updated.' })
      }
    } catch (error) {
      toast({ title: 'Error', description: `Failed to ${action} reply`, variant: 'destructive' })
    }
    setLoading(false)
  }

  // Add style sample
  const handleAddStyleSample = async () => {
    if (!newStyleSample.trim()) return
    setLoading(true)
    try {
      const res = await fetch('/api/style-samples', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ originalText: newStyleSample })
      })
      const data = await res.json()
      if (data.success) {
        setNewStyleSample('')
        fetchAllData()
        toast({ title: 'Style sample added!', description: 'The AI will learn from this sample.' })
      }
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to add style sample', variant: 'destructive' })
    }
    setLoading(false)
  }

  // Delete style sample
  const handleDeleteStyleSample = async (id: string) => {
    try {
      const res = await fetch(`/api/style-samples?id=${id}`, { method: 'DELETE' })
      const data = await res.json()
      if (data.success) {
        fetchAllData()
        toast({ title: 'Sample deleted' })
      }
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to delete sample', variant: 'destructive' })
    }
  }

  // Update account
  const handleUpdateAccount = async () => {
    if (!account) return
    setLoading(true)
    try {
      const res = await fetch('/api/account', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(account)
      })
      const data = await res.json()
      if (data.success) {
        toast({ title: 'Account updated!' })
      }
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to update account', variant: 'destructive' })
    }
    setLoading(false)
  }

  const getSentimentBadge = (sentiment: string | null) => {
    switch (sentiment) {
      case 'positive':
        return <Badge variant="default" className="bg-green-500"><ThumbsUp className="w-3 h-3 mr-1" />Positive</Badge>
      case 'negative':
        return <Badge variant="destructive"><AlertTriangle className="w-3 h-3 mr-1" />Negative</Badge>
      default:
        return <Badge variant="secondary">Neutral</Badge>
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline"><Clock className="w-3 h-3 mr-1" />Pending</Badge>
      case 'approved':
        return <Badge variant="default" className="bg-green-500"><CheckCircle2 className="w-3 h-3 mr-1" />Approved</Badge>
      case 'rejected':
        return <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1" />Rejected</Badge>
      case 'published':
      case 'auto_published':
        return <Badge variant="default" className="bg-green-600"><Send className="w-3 h-3 mr-1" />Published</Badge>
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-[#0A66C2] text-white">
              <Linkedin className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold">LinkedIn AI Assistant</h1>
              <p className="text-sm text-muted-foreground">Auto-reply with your style</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {linkedinStatus?.connected && (
              <Badge variant="default" className="bg-green-500 gap-1">
                <CheckCircle2 className="w-3 h-3" />
                Connected
              </Badge>
            )}
            <Badge variant="outline" className="gap-1">
              <Sparkles className="w-3 h-3" />
              AI Powered
            </Badge>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => { fetchLinkedInStatus(); fetchAllData(); }}
            >
              <RefreshCw className="w-4 h-4 mr-1" />
              Refresh
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container px-4 py-6 flex-1">
        {/* LinkedIn Connection Card */}
        {!linkedinStatus?.connected && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Linkedin className="w-5 h-5 text-[#0A66C2]" />
                Connect Your LinkedIn Account
              </CardTitle>
              <CardDescription>
                Connect your LinkedIn account to start managing comments and auto-replying
              </CardDescription>
            </CardHeader>
            <CardContent>
              {showSetupInstructions ? (
                <div className="space-y-4">
                  <Alert>
                    <Info className="h-4 w-4" />
                    <AlertTitle>Setup Required</AlertTitle>
                    <AlertDescription>
                      To connect your LinkedIn account, you need to create a LinkedIn App first.
                    </AlertDescription>
                  </Alert>
                  <div className="space-y-3 text-sm">
                    <p><strong>Step 1:</strong> Go to <a href="https://www.linkedin.com/developers/apps" target="_blank" rel="noopener noreferrer" className="text-[#0A66C2] underline inline-flex items-center gap-1">LinkedIn Developer Portal <ExternalLink className="w-3 h-3" /></a></p>
                    <p><strong>Step 2:</strong> Click &quot;Create App&quot; and fill in the required details</p>
                    <p><strong>Step 3:</strong> In your App settings, add these OAuth 2.0 scopes:</p>
                    <ul className="list-disc list-inside ml-4 text-muted-foreground">
                      <li>r_liteprofile</li>
                      <li>r_emailaddress</li>
                      <li>r_member_social</li>
                      <li>w_member_social</li>
                    </ul>
                    <p><strong>Step 4:</strong> Add the redirect URL: <code className="bg-muted px-1 rounded">{typeof window !== 'undefined' ? window.location.origin : ''}/api/linkedin/callback</code></p>
                    <p><strong>Step 5:</strong> Copy the Client ID and Client Secret</p>
                    <p><strong>Step 6:</strong> Add these to your environment variables:</p>
                    <pre className="bg-muted p-3 rounded text-xs overflow-x-auto">
{`LINKEDIN_CLIENT_ID=your_client_id_here
LINKEDIN_CLIENT_SECRET=your_client_secret_here
LINKEDIN_REDIRECT_URI=${typeof window !== 'undefined' ? window.location.origin : ''}/api/linkedin/callback`}
                    </pre>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="mt-2"
                      onClick={() => navigator.clipboard.writeText(`${typeof window !== 'undefined' ? window.location.origin : ''}/api/linkedin/callback`)}
                    >
                      <Copy className="w-4 h-4 mr-2" />
                      Copy Redirect URL
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-4">
                  <Button 
                    onClick={handleConnect} 
                    disabled={loading}
                    className="bg-[#0A66C2] hover:bg-[#004182]"
                  >
                    <Linkedin className="w-4 h-4 mr-2" />
                    Connect LinkedIn
                  </Button>
                  <p className="text-sm text-muted-foreground">
                    We&apos;ll only access your posts and comments to help you manage replies.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Connected Account Info */}
        {linkedinStatus?.connected && linkedinStatus.account && (
          <Card className="mb-6">
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  {linkedinStatus.account.profileImageUrl ? (
                    <img 
                      src={linkedinStatus.account.profileImageUrl} 
                      alt="Profile" 
                      className="w-12 h-12 rounded-full"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                      <Users className="w-6 h-6" />
                    </div>
                  )}
                  <div>
                    <h3 className="font-semibold">{linkedinStatus.account.name}</h3>
                    {linkedinStatus.account.headline && (
                      <p className="text-sm text-muted-foreground">{linkedinStatus.account.headline}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={handleSync}
                    disabled={syncing}
                  >
                    <RefreshCw className={`w-4 h-4 mr-2 ${syncing ? 'animate-spin' : ''}`} />
                    Sync Now
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={handleDisconnect}
                    disabled={loading}
                  >
                    Disconnect
                  </Button>
                </div>
              </div>
              {linkedinStatus.stats && (
                <div className="grid grid-cols-4 gap-4 mt-4 pt-4 border-t">
                  <div>
                    <p className="text-2xl font-bold">{linkedinStatus.stats.posts}</p>
                    <p className="text-xs text-muted-foreground">Posts</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{linkedinStatus.stats.comments}</p>
                    <p className="text-xs text-muted-foreground">Comments</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{linkedinStatus.stats.styleSamples}</p>
                    <p className="text-xs text-muted-foreground">Style Samples</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-destructive">{linkedinStatus.stats.pendingReplies}</p>
                    <p className="text-xs text-muted-foreground">Pending Review</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 lg:w-auto lg:inline-grid">
            <TabsTrigger value="dashboard" className="gap-2">
              <TrendingUp className="w-4 h-4" />
              <span className="hidden sm:inline">Dashboard</span>
            </TabsTrigger>
            <TabsTrigger value="posts" className="gap-2">
              <FileText className="w-4 h-4" />
              <span className="hidden sm:inline">Posts</span>
            </TabsTrigger>
            <TabsTrigger value="approvals" className="gap-2 relative">
              <AlertTriangle className="w-4 h-4" />
              <span className="hidden sm:inline">Approvals</span>
              {pendingReplies.length > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-destructive text-destructive-foreground text-xs rounded-full flex items-center justify-center">
                  {pendingReplies.length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="settings" className="gap-2">
              <Settings className="w-4 h-4" />
              <span className="hidden sm:inline">Settings</span>
            </TabsTrigger>
          </TabsList>

          {/* Dashboard Tab */}
          <TabsContent value="dashboard" className="space-y-6">
            {stats && (
              <>
                {/* Stats Grid */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">Total Posts</CardTitle>
                      <FileText className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">{stats.totalPosts}</div>
                      <p className="text-xs text-muted-foreground">Your LinkedIn posts</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">Total Comments</CardTitle>
                      <MessageSquare className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">{stats.totalComments}</div>
                      <p className="text-xs text-muted-foreground">Comments received</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">Pending Replies</CardTitle>
                      <Clock className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">{stats.pendingReplies}</div>
                      <p className="text-xs text-muted-foreground">Awaiting action</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">Auto-Publish Rate</CardTitle>
                      <TrendingUp className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">{stats.autoPublishRate}%</div>
                      <p className="text-xs text-muted-foreground">Positive comments auto-replied</p>
                    </CardContent>
                  </Card>
                </div>

                {/* Alerts & Quick Actions */}
                <div className="grid gap-4 md:grid-cols-2">
                  <Card className="border-destructive/50">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-destructive">
                        <AlertTriangle className="w-5 h-5" />
                        Negative Comments
                      </CardTitle>
                      <CardDescription>
                        Comments requiring manual review before publishing
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="text-3xl font-bold text-destructive mb-2">{stats.negativeComments}</div>
                      <p className="text-sm text-muted-foreground mb-4">
                        {pendingReplies.length} pending approval
                      </p>
                      {pendingReplies.length > 0 && (
                        <Button variant="destructive" onClick={() => setActiveTab('approvals')}>
                          Review Now
                        </Button>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5 text-green-500" />
                        Published Replies
                      </CardTitle>
                      <CardDescription>
                        Successfully published auto-replies
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="text-3xl font-bold text-green-600 mb-2">
                        {stats.publishedReplies + stats.autoPublishedReplies}
                      </div>
                      <div className="flex gap-4 text-sm text-muted-foreground">
                        <span>Auto: {stats.autoPublishedReplies}</span>
                        <span>Manual: {stats.publishedReplies}</span>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Writing Style Status */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Sparkles className="w-5 h-5" />
                      AI Style Learning
                    </CardTitle>
                    <CardDescription>
                      How the AI mimics your writing style
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {styleAnalysis ? (
                      <div className="space-y-4">
                        <div>
                          <p className="text-sm font-medium mb-1">Detected Tone</p>
                          <p className="text-sm text-muted-foreground">{styleAnalysis.tone}</p>
                        </div>
                        <div>
                          <p className="text-sm font-medium mb-2">Style Characteristics</p>
                          <div className="flex flex-wrap gap-2">
                            {styleAnalysis.characteristics.map((c, i) => (
                              <Badge key={i} variant="secondary">{c}</Badge>
                            ))}
                          </div>
                        </div>
                        {styleSamples.length === 0 && (
                          <div className="p-4 bg-muted rounded-lg">
                            <p className="text-sm text-muted-foreground">
                              Add writing samples in Settings to help the AI learn your style!
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">Loading analysis...</p>
                    )}
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>

          {/* Posts Tab */}
          <TabsContent value="posts" className="space-y-6">
            {posts.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-muted-foreground">
                  {linkedinStatus?.connected ? (
                    <>
                      <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>No posts synced yet.</p>
                      <Button 
                        variant="outline" 
                        className="mt-4"
                        onClick={handleSync}
                        disabled={syncing}
                      >
                        <RefreshCw className={`w-4 h-4 mr-2 ${syncing ? 'animate-spin' : ''}`} />
                        Sync LinkedIn Posts
                      </Button>
                    </>
                  ) : (
                    <>
                      <Linkedin className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>Connect your LinkedIn account to see your posts.</p>
                    </>
                  )}
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-semibold">Your LinkedIn Posts</h2>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={handleSync}
                    disabled={syncing}
                  >
                    <RefreshCw className={`w-4 h-4 mr-2 ${syncing ? 'animate-spin' : ''}`} />
                    Sync
                  </Button>
                </div>
                {posts.map(post => (
                  <Card key={post.id} className="overflow-hidden">
                    <CardHeader className="cursor-pointer" onClick={() => setSelectedPostId(selectedPostId === post.id ? null : post.id)}>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardDescription className="text-xs mb-2">
                            {new Date(post.postedAt).toLocaleDateString()}
                          </CardDescription>
                          <p className="text-sm whitespace-pre-wrap">{post.content}</p>
                        </div>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <ThumbsUp className="w-4 h-4" /> {post.likesCount}
                          </span>
                          <span className="flex items-center gap-1">
                            <MessageSquare className="w-4 h-4" /> {post.comments.length}
                          </span>
                        </div>
                      </div>
                    </CardHeader>
                    {selectedPostId === post.id && post.comments.length > 0 && (
                      <CardContent className="pt-0">
                        <Separator className="mb-4" />
                        <div className="space-y-3">
                          <h4 className="text-sm font-medium">Comments ({post.comments.length})</h4>
                          <ScrollArea className="max-h-64">
                            {post.comments.map(comment => (
                              <div key={comment.id} className="p-3 mb-2 rounded-lg bg-muted/50">
                                <div className="flex items-center justify-between mb-2">
                                  <span className="font-medium text-sm">{comment.commenterName}</span>
                                  <div className="flex items-center gap-2">
                                    {getSentimentBadge(comment.sentiment)}
                                    {comment.aiReply && getStatusBadge(comment.aiReply.status)}
                                  </div>
                                </div>
                                <p className="text-sm text-muted-foreground mb-2">{comment.content}</p>
                                {comment.aiReply && (
                                  <div className="p-2 rounded bg-background border text-sm">
                                    <span className="text-xs text-muted-foreground">AI Reply: </span>
                                    {comment.aiReply.finalContent || comment.aiReply.editedContent || comment.aiReply.generatedContent}
                                  </div>
                                )}
                              </div>
                            ))}
                          </ScrollArea>
                        </div>
                      </CardContent>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Approvals Tab */}
          <TabsContent value="approvals" className="space-y-6">
            <Card className="border-destructive/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-destructive">
                  <AlertTriangle className="w-5 h-5" />
                  Negative Comments Awaiting Approval
                </CardTitle>
                <CardDescription>
                  These comments were flagged as negative. Review and approve or edit the AI-suggested replies.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {pendingReplies.length === 0 ? (
                  <div className="py-8 text-center text-muted-foreground">
                    <CheckCircle2 className="w-12 h-12 mx-auto mb-4 text-green-500" />
                    <p>No negative comments pending approval!</p>
                    <p className="text-sm">All caught up. Great job!</p>
                  </div>
                ) : (
                  <ScrollArea className="max-h-[600px]">
                    <div className="space-y-4">
                      {pendingReplies.map(({ reply, comment, postContent }) => (
                        <Card key={reply.id} className="border-destructive/30">
                          <CardContent className="pt-4 space-y-4">
                            {/* Original Post */}
                            <div className="p-3 rounded-lg bg-muted">
                              <p className="text-xs text-muted-foreground mb-1">Original Post:</p>
                              <p className="text-sm">{postContent.substring(0, 200)}...</p>
                            </div>

                            {/* Comment */}
                            <div className="p-3 rounded-lg border border-destructive/30 bg-destructive/5">
                              <div className="flex items-center justify-between mb-2">
                                <span className="font-medium">{comment.commenterName}</span>
                                <Badge variant="destructive">Negative</Badge>
                              </div>
                              <p className="text-sm">{comment.content}</p>
                            </div>

                            {/* AI Reply */}
                            <div className="space-y-2">
                              <Label>AI Suggested Reply</Label>
                              {editingReply === reply.id ? (
                                <Textarea
                                  value={editedContent}
                                  onChange={(e) => setEditedContent(e.target.value)}
                                  rows={3}
                                />
                              ) : (
                                <div className="p-3 rounded-lg border bg-background">
                                  <p className="text-sm">{reply.generatedContent}</p>
                                  {reply.styleMatchScore && (
                                    <p className="text-xs text-muted-foreground mt-2">
                                      Style Match: {Math.round(reply.styleMatchScore * 100)}%
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Actions */}
                            <div className="flex flex-wrap gap-2">
                              {editingReply === reply.id ? (
                                <>
                                  <Button 
                                    size="sm" 
                                    onClick={() => handleUpdateReply(reply.id, 'publish')}
                                    disabled={loading}
                                  >
                                    <Send className="w-4 h-4 mr-1" />
                                    Publish Edited
                                  </Button>
                                  <Button 
                                    size="sm" 
                                    variant="outline"
                                    onClick={() => {
                                      setEditingReply(null)
                                      setEditedContent('')
                                    }}
                                  >
                                    Cancel
                                  </Button>
                                </>
                              ) : (
                                <>
                                  <Button 
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      setEditingReply(reply.id)
                                      setEditedContent(reply.generatedContent)
                                    }}
                                  >
                                    <Edit3 className="w-4 h-4 mr-1" />
                                    Edit
                                  </Button>
                                  <Button 
                                    size="sm"
                                    onClick={() => handleUpdateReply(reply.id, 'publish')}
                                    disabled={loading}
                                  >
                                    <CheckCircle2 className="w-4 h-4 mr-1" />
                                    Approve & Publish
                                  </Button>
                                  <Button 
                                    size="sm"
                                    variant="destructive"
                                    onClick={() => handleUpdateReply(reply.id, 'reject')}
                                    disabled={loading}
                                  >
                                    <XCircle className="w-4 h-4 mr-1" />
                                    Reject
                                  </Button>
                                </>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="space-y-6">
            {/* LinkedIn Connection */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Linkedin className="w-5 h-5 text-[#0A66C2]" />
                  LinkedIn Connection
                </CardTitle>
                <CardDescription>
                  Manage your LinkedIn account connection
                </CardDescription>
              </CardHeader>
              <CardContent>
                {linkedinStatus?.connected ? (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <CheckCircle2 className="w-8 h-8 text-green-500" />
                      <div>
                        <p className="font-medium">Connected to LinkedIn</p>
                        <p className="text-sm text-muted-foreground">{linkedinStatus.account?.name}</p>
                      </div>
                    </div>
                    <Button variant="destructive" onClick={handleDisconnect} disabled={loading}>
                      Disconnect
                    </Button>
                  </div>
                ) : (
                  <Button onClick={handleConnect} disabled={loading} className="bg-[#0A66C2] hover:bg-[#004182]">
                    <Linkedin className="w-4 h-4 mr-2" />
                    Connect LinkedIn Account
                  </Button>
                )}
              </CardContent>
            </Card>

            {/* Account Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  Account Settings
                </CardTitle>
                <CardDescription>
                  Your profile information
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Name</Label>
                    <Input
                      value={account?.name || ''}
                      onChange={(e) => setAccount(prev => prev ? { ...prev, name: e.target.value } : null)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input
                      type="email"
                      value={account?.email || ''}
                      onChange={(e) => setAccount(prev => prev ? { ...prev, email: e.target.value } : null)}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Headline</Label>
                  <Input
                    value={account?.headline || ''}
                    onChange={(e) => setAccount(prev => prev ? { ...prev, headline: e.target.value } : null)}
                  />
                </div>
                <Button onClick={handleUpdateAccount} disabled={loading}>
                  Save Changes
                </Button>
              </CardContent>
            </Card>

            {/* Writing Style Samples */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5" />
                  Writing Style Samples
                </CardTitle>
                <CardDescription>
                  Add examples of how you write to help the AI mimic your style
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Add New Sample</Label>
                  <Textarea
                    placeholder="Paste an example of your typical LinkedIn comment or reply..."
                    value={newStyleSample}
                    onChange={(e) => setNewStyleSample(e.target.value)}
                    rows={3}
                  />
                </div>
                <Button onClick={handleAddStyleSample} disabled={loading || !newStyleSample.trim()}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Sample
                </Button>

                {styleSamples.length > 0 && (
                  <div className="space-y-3 mt-6">
                    <h4 className="text-sm font-medium">Your Samples ({styleSamples.length})</h4>
                    <ScrollArea className="max-h-64">
                      {styleSamples.map(sample => (
                        <div key={sample.id} className="flex items-start justify-between p-3 mb-2 rounded-lg bg-muted">
                          <p className="text-sm flex-1 pr-4">{sample.originalText}</p>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteStyleSample(sample.id)}
                          >
                            <Trash2 className="w-4 h-4 text-muted-foreground hover:text-destructive" />
                          </Button>
                        </div>
                      ))}
                    </ScrollArea>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Style Analysis */}
            {styleAnalysis && (
              <Card>
                <CardHeader>
                  <CardTitle>Detected Writing Style</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-sm font-medium mb-1">Overall Tone</p>
                    <p className="text-sm text-muted-foreground">{styleAnalysis.tone}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium mb-2">Characteristics</p>
                    <div className="flex flex-wrap gap-2">
                      {styleAnalysis.characteristics.map((c, i) => (
                        <Badge key={i} variant="secondary">{c}</Badge>
                      ))}
                    </div>
                  </div>
                  {styleAnalysis.suggestions.length > 0 && (
                    <div>
                      <p className="text-sm font-medium mb-2">Suggestions</p>
                      <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
                        {styleAnalysis.suggestions.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </main>

      {/* Footer */}
      <footer className="border-t py-6 mt-auto">
        <div className="container px-4 text-center text-sm text-muted-foreground">
          <p>LinkedIn AI Assistant • Auto-reply with your unique writing style</p>
        </div>
      </footer>
    </div>
  )
}
