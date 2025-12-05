import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, charts, chatMessages } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// In-memory storage for when database is not available
const inMemoryCharts: Map<number, { id: number; userId: number; title: string; data: string; createdAt: Date; updatedAt: Date }> = new Map();
const inMemoryChatMessages: Map<number, { id: number; chartId: number; role: "user" | "assistant" | "system"; content: string; createdAt: Date }[]> = new Map();
let nextChartId = 1;
let nextMessageId = 1;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// Chart queries
export async function createChart(userId: number, title: string, data: string) {
  const db = await getDb();
  if (!db) {
    // Use in-memory storage
    const id = nextChartId++;
    const now = new Date();
    inMemoryCharts.set(id, { id, userId, title, data, createdAt: now, updatedAt: now });
    return id;
  }
  
  const result = await db.insert(charts).values({ userId, title, data });
  return result[0].insertId;
}

export async function getChartById(id: number) {
  const db = await getDb();
  if (!db) {
    // Use in-memory storage
    return inMemoryCharts.get(id);
  }
  
  const result = await db.select().from(charts).where(eq(charts.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getUserCharts(userId: number) {
  const db = await getDb();
  if (!db) {
    // Use in-memory storage
    return Array.from(inMemoryCharts.values())
      .filter(c => c.userId === userId)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }
  
  return db.select().from(charts).where(eq(charts.userId, userId)).orderBy(charts.updatedAt);
}

export async function updateChart(id: number, data: string) {
  const db = await getDb();
  if (!db) {
    // Use in-memory storage
    const chart = inMemoryCharts.get(id);
    if (chart) {
      chart.data = data;
      chart.updatedAt = new Date();
    }
    return;
  }
  
  await db.update(charts).set({ data, updatedAt: new Date() }).where(eq(charts.id, id));
}

export async function deleteChart(id: number) {
  const db = await getDb();
  if (!db) {
    // Use in-memory storage
    inMemoryCharts.delete(id);
    inMemoryChatMessages.delete(id);
    return;
  }
  
  await db.delete(charts).where(eq(charts.id, id));
}

// Chat message queries
export async function addChatMessage(chartId: number, role: "user" | "assistant" | "system", content: string) {
  const db = await getDb();
  if (!db) {
    // Use in-memory storage
    const messages = inMemoryChatMessages.get(chartId) || [];
    messages.push({ id: nextMessageId++, chartId, role, content, createdAt: new Date() });
    inMemoryChatMessages.set(chartId, messages);
    return;
  }
  
  await db.insert(chatMessages).values({ chartId, role, content });
}

export async function getChatMessages(chartId: number) {
  const db = await getDb();
  if (!db) {
    // Use in-memory storage
    return inMemoryChatMessages.get(chartId) || [];
  }
  
  return db.select().from(chatMessages).where(eq(chatMessages.chartId, chartId)).orderBy(chatMessages.createdAt);
}
