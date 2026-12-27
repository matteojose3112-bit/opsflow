import type { Session } from "./sessionStorage.js";

export function createSessionRefresher(options: {
  refreshToken: (refreshToken: string) => Promise<Session>;
  now?: () => number;
}): (current: Session) => Promise<Session>;
