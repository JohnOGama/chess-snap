'use client';

import { authClient } from './auth-client';
import { cached } from './cache';

export interface Device {
  id: string;
  userAgent: string | null;
  createdAt: string;
  current: boolean;
  /** Needed to sign the device out. Kept in memory only, never written to the browser's storage. */
  token?: string;
}

const sessionsCache = cached<Device[]>(
  'sessions',
  async () => {
    const [list, me] = await Promise.all([authClient.listSessions(), authClient.getSession()]);
    if (!list.data) return null;
    const currentId = me.data?.session.id;
    return list.data.map((s) => ({
      id: s.id,
      userAgent: s.userAgent ?? null,
      createdAt: new Date(s.createdAt).toISOString(),
      current: s.id === currentId,
      token: s.token,
    }));
  },
  (devices) => devices.map(({ token: _token, ...rest }) => rest),
);

/** Signed-in devices for the account page. */
export function useSessions() {
  return { sessions: sessionsCache.use() ?? [], refresh: sessionsCache.refresh };
}

const current = () => sessionsCache.get() ?? [];

/** Signs one other device out. The row disappears at once; the server's answer then confirms it. */
export async function signOutDevice(device: Device) {
  if (!device.token) return;
  sessionsCache.set(current().filter((d) => d.id !== device.id));
  await authClient.revokeSession({ token: device.token });
  await sessionsCache.refresh();
}

/** Signs out every device except this one, optimistically. */
export async function signOutOthers() {
  sessionsCache.set(current().filter((d) => d.current));
  await authClient.revokeOtherSessions();
  await sessionsCache.refresh();
}
