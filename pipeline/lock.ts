// One worker per episode (or season) at a time, across processes: the
// dashboard's job queue and a command typed in a terminal must never both
// write the same screenplay. The lock names its process; a lock whose
// process has died is stale and is taken over.

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const file = (owner: string) => `pipeline/work/${owner}/.lock`;

const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "EPERM";
  }
};

export const holder = (owner: string): { pid: number; at: string; what: string } | null => {
  if (!existsSync(file(owner))) return null;
  try {
    const h = JSON.parse(readFileSync(file(owner), "utf8"));
    return h.pid !== process.pid && alive(h.pid) ? h : null;
  } catch {
    return null;
  }
};

export const withLock = async <T>(owner: string, what: string, fn: () => Promise<T>): Promise<T> => {
  if (!owner) return fn();
  const h = holder(owner);
  if (h) throw new Error(`${owner} is already being worked on (${h.what}, process ${h.pid}, since ${h.at}). Wait for it, or stop it first.`);
  mkdirSync(`pipeline/work/${owner}`, { recursive: true });
  writeFileSync(file(owner), JSON.stringify({ pid: process.pid, at: new Date().toISOString(), what }));
  try {
    return await fn();
  } finally {
    rmSync(file(owner), { force: true });
  }
};
