import { MongoClient, ObjectId, Collection, Db } from 'mongodb';

// MongoDB connection
const MONGODB_URI = process.env.DATABASE_URL || 'mongodb://localhost:27017/linkedin';

if (!MONGODB_URI) {
  throw new Error('Please define the DATABASE_URL environment variable');
}

// Global cache for MongoDB client
let cachedClient: MongoClient | null = null;
let cachedDb: Db | null = null;

export async function connectToDatabase(): Promise<{ client: MongoClient; db: Db }> {
  if (cachedClient && cachedDb) {
    return { client: cachedClient, db: cachedDb };
  }

  const client = new MongoClient(MONGODB_URI);
  await client.connect();
  
  const dbName = new URL(MONGODB_URI).pathname.slice(1) || 'linkedin';
  const db = client.db(dbName);

  cachedClient = client;
  cachedDb = db;

  return { client, db };
}

// Helper to convert string ID to ObjectId
export function toObjectId(id: string): ObjectId {
  return new ObjectId(id);
}

// Helper to convert ObjectId to string
export function fromObjectId(id: ObjectId): string {
  return id.toString();
}

// Collection names
export const COLLECTIONS = {
  ACCOUNTS: 'LinkedInAccount',
  POSTS: 'LinkedInPost',
  COMMENTS: 'LinkedInComment',
  REPLIES: 'AIReply',
  STYLE_SAMPLES: 'WritingStyleSample',
} as const;

// Database operations helper
export const db = {
  // Account operations
  account: {
    async findFirst(where: Record<string, unknown>) {
      const { db } = await connectToDatabase();
      const collection = db.collection(COLLECTIONS.ACCOUNTS);
      
      const filter: Record<string, unknown> = {};
      
      if (where.isActive !== undefined) {
        filter.isActive = where.isActive;
      }
      if (where.linkedinId) {
        filter.linkedinId = where.linkedinId;
      }
      if (where.accessToken) {
        if (where.accessToken === null) {
          filter.accessToken = null;
        } else if (typeof where.accessToken === 'object' && 'not' in where.accessToken) {
          filter.accessToken = { $ne: null };
        }
      }
      
      return collection.findOne(filter);
    },

    async findById(id: string) {
      const { db } = await connectToDatabase();
      return db.collection(COLLECTIONS.ACCOUNTS).findOne({ _id: toObjectId(id) });
    },

    async create(data: Record<string, unknown>) {
      const { db } = await connectToDatabase();
      const collection = db.collection(COLLECTIONS.ACCOUNTS);
      
      const doc = {
        ...data,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      const result = await collection.insertOne(doc);
      return { ...doc, _id: result.insertedId };
    },

    async update(id: string, data: Record<string, unknown>) {
      const { db } = await connectToDatabase();
      const collection = db.collection(COLLECTIONS.ACCOUNTS);
      
      const updateDoc = {
        $set: {
          ...data,
          updatedAt: new Date()
        }
      };
      
      await collection.updateOne({ _id: toObjectId(id) }, updateDoc);
      return this.findById(id);
    },

    async findWithCounts(where: Record<string, unknown>) {
      const { db } = await connectToDatabase();
      const account = await this.findFirst(where);
      if (!account) return null;

      const postsCount = await db.collection(COLLECTIONS.POSTS).countDocuments({ 
        authorId: account._id.toString() 
      });
      const styleSamplesCount = await db.collection(COLLECTIONS.STYLE_SAMPLES).countDocuments({ 
        accountId: account._id.toString(),
        isActive: true
      });

      return {
        ...account,
        _count: { posts: postsCount, styleSamples: styleSamplesCount }
      };
    }
  },

  // Posts operations
  posts: {
    async findMany(options: { where?: Record<string, unknown>; orderBy?: Record<string, unknown>; limit?: number; skip?: number }) {
      const { db } = await connectToDatabase();
      const collection = db.collection(COLLECTIONS.POSTS);
      
      let query = collection.find(options.where || {});
      
      if (options.orderBy) {
        const sortDir = Object.values(options.orderBy)[0] === 'desc' ? -1 : 1;
        query = query.sort(Object.keys(options.orderBy)[0], sortDir);
      }
      
      if (options.skip) query = query.skip(options.skip);
      if (options.limit) query = query.limit(options.limit);
      
      return query.toArray();
    },

    async count(where?: Record<string, unknown>) {
      const { db } = await connectToDatabase();
      return db.collection(COLLECTIONS.POSTS).countDocuments(where || {});
    },

    async findById(id: string) {
      const { db } = await connectToDatabase();
      return db.collection(COLLECTIONS.POSTS).findOne({ _id: toObjectId(id) });
    },

    async findByLinkedinId(linkedinPostId: string) {
      const { db } = await connectToDatabase();
      return db.collection(COLLECTIONS.POSTS).findOne({ linkedinPostId });
    },

    async create(data: Record<string, unknown>) {
      const { db } = await connectToDatabase();
      const collection = db.collection(COLLECTIONS.POSTS);
      
      const doc = {
        ...data,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      const result = await collection.insertOne(doc);
      return { ...doc, _id: result.insertedId };
    },

    async update(id: string, data: Record<string, unknown>) {
      const { db } = await connectToDatabase();
      const collection = db.collection(COLLECTIONS.POSTS);
      
      await collection.updateOne(
        { _id: toObjectId(id) }, 
        { $set: { ...data, updatedAt: new Date() } }
      );
      return this.findById(id);
    },

    async delete(id: string) {
      const { db } = await connectToDatabase();
      await db.collection(COLLECTIONS.POSTS).deleteOne({ _id: toObjectId(id) });
    }
  },

  // Comments operations
  comments: {
    async findMany(options: { where?: Record<string, unknown>; orderBy?: Record<string, unknown>; limit?: number }) {
      const { db } = await connectToDatabase();
      const collection = db.collection(COLLECTIONS.COMMENTS);
      
      let query = collection.find(options.where || {});
      
      if (options.orderBy) {
        const sortDir = Object.values(options.orderBy)[0] === 'desc' ? -1 : 1;
        query = query.sort(Object.keys(options.orderBy)[0], sortDir);
      }
      
      if (options.limit) query = query.limit(options.limit);
      
      return query.toArray();
    },

    async count(where?: Record<string, unknown>) {
      const { db } = await connectToDatabase();
      return db.collection(COLLECTIONS.COMMENTS).countDocuments(where || {});
    },

    async findById(id: string) {
      const { db } = await connectToDatabase();
      return db.collection(COLLECTIONS.COMMENTS).findOne({ _id: toObjectId(id) });
    },

    async findByLinkedinId(linkedinCommentId: string) {
      const { db } = await connectToDatabase();
      return db.collection(COLLECTIONS.COMMENTS).findOne({ linkedinCommentId });
    },

    async create(data: Record<string, unknown>) {
      const { db } = await connectToDatabase();
      const collection = db.collection(COLLECTIONS.COMMENTS);
      
      const doc = {
        ...data,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      const result = await collection.insertOne(doc);
      return { ...doc, _id: result.insertedId };
    },

    async update(id: string, data: Record<string, unknown>) {
      const { db } = await connectToDatabase();
      const collection = db.collection(COLLECTIONS.COMMENTS);
      
      await collection.updateOne(
        { _id: toObjectId(id) }, 
        { $set: { ...data, updatedAt: new Date() } }
      );
      return this.findById(id);
    },

    async groupBy(by: string) {
      const { db } = await connectToDatabase();
      return db.collection(COLLECTIONS.COMMENTS)
        .aggregate([
          { $group: { _id: `$${by}`, count: { $sum: 1 } } }
        ])
        .toArray();
    }
  },

  // Replies operations
  replies: {
    async findMany(options: { where?: Record<string, unknown>; orderBy?: Record<string, unknown>; limit?: number }) {
      const { db } = await connectToDatabase();
      const collection = db.collection(COLLECTIONS.REPLIES);
      
      let query = collection.find(options.where || {});
      
      if (options.orderBy) {
        const sortDir = Object.values(options.orderBy)[0] === 'desc' ? -1 : 1;
        query = query.sort(Object.keys(options.orderBy)[0], sortDir);
      }
      
      if (options.limit) query = query.limit(options.limit);
      
      return query.toArray();
    },

    async count(where?: Record<string, unknown>) {
      const { db } = await connectToDatabase();
      return db.collection(COLLECTIONS.REPLIES).countDocuments(where || {});
    },

    async findById(id: string) {
      const { db } = await connectToDatabase();
      return db.collection(COLLECTIONS.REPLIES).findOne({ _id: toObjectId(id) });
    },

    async create(data: Record<string, unknown>) {
      const { db } = await connectToDatabase();
      const collection = db.collection(COLLECTIONS.REPLIES);
      
      const doc = {
        ...data,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      const result = await collection.insertOne(doc);
      return { ...doc, _id: result.insertedId };
    },

    async update(id: string, data: Record<string, unknown>) {
      const { db } = await connectToDatabase();
      const collection = db.collection(COLLECTIONS.REPLIES);
      
      await collection.updateOne(
        { _id: toObjectId(id) }, 
        { $set: { ...data, updatedAt: new Date() } }
      );
      return this.findById(id);
    }
  },

  // Style samples operations
  styleSamples: {
    async findMany(options: { where?: Record<string, unknown>; orderBy?: Record<string, unknown>; limit?: number }) {
      const { db } = await connectToDatabase();
      const collection = db.collection(COLLECTIONS.STYLE_SAMPLES);
      
      let query = collection.find(options.where || {});
      
      if (options.orderBy) {
        const sortDir = Object.values(options.orderBy)[0] === 'desc' ? -1 : 1;
        query = query.sort(Object.keys(options.orderBy)[0], sortDir);
      }
      
      if (options.limit) query = query.limit(options.limit);
      
      return query.toArray();
    },

    async count(where?: Record<string, unknown>) {
      const { db } = await connectToDatabase();
      return db.collection(COLLECTIONS.STYLE_SAMPLES).countDocuments(where || {});
    },

    async findById(id: string) {
      const { db } = await connectToDatabase();
      return db.collection(COLLECTIONS.STYLE_SAMPLES).findOne({ _id: toObjectId(id) });
    },

    async create(data: Record<string, unknown>) {
      const { db } = await connectToDatabase();
      const collection = db.collection(COLLECTIONS.STYLE_SAMPLES);
      
      const doc = {
        ...data,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      const result = await collection.insertOne(doc);
      return { ...doc, _id: result.insertedId };
    },

    async delete(id: string) {
      const { db } = await connectToDatabase();
      await db.collection(COLLECTIONS.STYLE_SAMPLES).deleteOne({ _id: toObjectId(id) });
    }
  },

  // Generic collection access
  async collection(name: string): Promise<Collection> {
    const { db: database } = await connectToDatabase();
    return database.collection(name);
  }
};

export default db;
