// =============================================================
// FILE: persistence/db.ts
// Purpose: SQLite persistence for session history and crash recovery
// =============================================================

import Database from "better-sqlite3";
import path from "path";
import { app } from "electron";
import type { TMentalModel } from "../orchestrator/schema";

let db: Database.Database | null = null;

export function initDB(): void {
  const userDataPath = app.getPath("userData");
  const dbPath = path.join(userDataPath, "alfrd.db");

  db = new Database(dbPath);
  db.pragma("journal_mode = WAL");

  // Create tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      goal TEXT NOT NULL,
      mode TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      ended_at INTEGER,
      status TEXT DEFAULT 'active'
    );

    CREATE TABLE IF NOT EXISTS steps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      step_index INTEGER NOT NULL,
      action TEXT NOT NULL,
      target_id TEXT,
      args TEXT,
      result TEXT,
      latency_ms INTEGER,
      timestamp INTEGER NOT NULL,
      FOREIGN KEY (session_id) REFERENCES sessions(id)
    );

    CREATE TABLE IF NOT EXISTS mental_models (
      session_id INTEGER PRIMARY KEY,
      goal TEXT NOT NULL,
      task_plan TEXT NOT NULL,
      completed INTEGER NOT NULL,
      next_milestone TEXT NOT NULL,
      plan_version INTEGER NOT NULL,
      allow_replan INTEGER NOT NULL,
      last_screen_hash TEXT,
      last_url TEXT,
      history TEXT,
      memory TEXT,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (session_id) REFERENCES sessions(id)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      timestamp INTEGER NOT NULL,
      FOREIGN KEY (session_id) REFERENCES sessions(id)
    );
  `);

  console.log("[DB] Initialized at", dbPath);
}

export function createSession(goal: string, mode: string): number {
  if (!db) throw new Error("DB not initialized");

  const stmt = db.prepare(
    "INSERT INTO sessions (goal, mode, started_at) VALUES (?, ?, ?)"
  );
  const result = stmt.run(goal, mode, Date.now());
  return result.lastInsertRowid as number;
}

export function endSession(sessionId: number, status: string = "completed"): void {
  if (!db) throw new Error("DB not initialized");

  const stmt = db.prepare("UPDATE sessions SET ended_at = ?, status = ? WHERE id = ?");
  stmt.run(Date.now(), status, sessionId);
}

export function saveStep(
  sessionId: number,
  stepIndex: number,
  action: string,
  targetId: string | undefined,
  args: Record<string, any>,
  result: string,
  latencyMs?: number
): void {
  if (!db) throw new Error("DB not initialized");

  const stmt = db.prepare(
    "INSERT INTO steps (session_id, step_index, action, target_id, args, result, latency_ms, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  );
  stmt.run(
    sessionId,
    stepIndex,
    action,
    targetId || null,
    JSON.stringify(args),
    result,
    latencyMs || null,
    Date.now()
  );
}

export function saveMentalModel(sessionId: number, model: TMentalModel): void {
  if (!db) throw new Error("DB not initialized");

  const stmt = db.prepare(`
    INSERT OR REPLACE INTO mental_models 
    (session_id, goal, task_plan, completed, next_milestone, plan_version, allow_replan, last_screen_hash, last_url, history, memory, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    sessionId,
    model.goal,
    JSON.stringify(model.task_plan),
    model.completed,
    model.next_milestone,
    model.plan_version,
    model.allow_replan ? 1 : 0,
    model.last_screen_hash || null,
    model.last_url || null,
    JSON.stringify(model.history),
    JSON.stringify(model.memory || {}),
    Date.now()
  );
}

export function loadMentalModel(sessionId: number): TMentalModel | null {
  if (!db) throw new Error("DB not initialized");

  const stmt = db.prepare("SELECT * FROM mental_models WHERE session_id = ?");
  const row = stmt.get(sessionId) as any;

  if (!row) return null;

  return {
    goal: row.goal,
    task_plan: JSON.parse(row.task_plan),
    completed: row.completed,
    next_milestone: row.next_milestone,
    plan_version: row.plan_version,
    allow_replan: row.allow_replan === 1,
    last_screen_hash: row.last_screen_hash,
    last_url: row.last_url,
    history: JSON.parse(row.history || "[]"),
    memory: JSON.parse(row.memory || "{}"),
  };
}

export function getLastActiveSession(): number | null {
  if (!db) throw new Error("DB not initialized");

  const stmt = db.prepare(
    "SELECT id FROM sessions WHERE status = 'active' ORDER BY started_at DESC LIMIT 1"
  );
  const row = stmt.get() as any;
  return row ? row.id : null;
}

export function saveMessage(
  sessionId: number,
  role: string,
  content: string
): void {
  if (!db) throw new Error("DB not initialized");

  const stmt = db.prepare(
    "INSERT INTO messages (session_id, role, content, timestamp) VALUES (?, ?, ?, ?)"
  );
  stmt.run(sessionId, role, content, Date.now());
}

export function loadMessages(sessionId: number): Array<{
  id: number;
  role: string;
  content: string;
  timestamp: number;
}> {
  if (!db) throw new Error("DB not initialized");

  const stmt = db.prepare(
    "SELECT * FROM messages WHERE session_id = ? ORDER BY timestamp ASC"
  );
  return stmt.all(sessionId) as any[];
}

export function closeDB(): void {
  if (db) {
    db.close();
    db = null;
  }
}

