// Google's sign-in for TVs and limited devices, and the few calls of YouTube's API that a playlist needs: the device asks
// Google for a code, the person enters it at google.com/device on any device, and Google gives a token that renews itself
// (https://developers.google.com/identity/protocols/oauth2/limited-input-device). The sign-in is kept as a sealed secret of
// the extension, which follows the person's devices: no device asks them twice.
import { secret, setSecret } from "moyo/kit";
import { CLIENT } from "./keys";

/** What YouTube's API may do for the person: manage their playlists. */
export const SCOPE = "https://www.googleapis.com/auth/youtube";

/** The project's two keys: written in `keys.ts` by its author, or typed by the person in the extension's settings. */
export async function client(): Promise<{ id: string; secret: string } | undefined> {
  const id = CLIENT.id || (await secret("client-id"));
  const key = CLIENT.secret || (await secret("client-secret"));
  return id && key ? { id, secret: key } : undefined;
}

/** A form's body, as Google's sign-in reads it. */
const form = (values: Record<string, string>): string =>
  Object.entries(values)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");

const post = (url: string, values: Record<string, string>) =>
  fetch(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form(values) });

/** The code that the person enters at Google's page, and what the device polls with. */
export interface DeviceCode {
  device: string;
  user: string;
  url: string;
  /** Seconds between two polls. */
  every: number;
  /** When the code expires, in milliseconds since 1970. */
  until: number;
}

/** Asks Google for a code to show. */
export async function deviceCode(): Promise<DeviceCode> {
  const keys = await client();
  if (!keys) throw new Error("This extension has no Google client: its author writes it in keys.ts, or you type it in its settings.");
  const answer = await post("https://oauth2.googleapis.com/device/code", { client_id: keys.id, scope: SCOPE });
  const body = (await answer.json()) as { device_code?: string; user_code?: string; verification_url?: string; expires_in?: number; interval?: number; error?: string };
  if (!answer.ok || !body.device_code || !body.user_code) throw new Error(`Google gave no code (${body.error ?? answer.status}).`);
  return { device: body.device_code, user: body.user_code, url: body.verification_url ?? "https://www.google.com/device", every: body.interval ?? 5, until: Date.now() + (body.expires_in ?? 1800) * 1000 };
}

/** What a poll says: signed in, still waiting for the person, slower, or refused. */
export type Polled = "done" | "waiting" | "slower" | "refused" | "expired";

/** Polls Google once for `code`: once the person entered it, keeps the sign-in, sealed. */
export async function poll(code: DeviceCode): Promise<Polled> {
  const keys = await client();
  if (!keys) return "refused";
  const answer = await post("https://oauth2.googleapis.com/token", { client_id: keys.id, client_secret: keys.secret, device_code: code.device, grant_type: "urn:ietf:params:oauth:grant-type:device_code" });
  const body = (await answer.json()) as { access_token?: string; refresh_token?: string; expires_in?: number; error?: string };
  if (answer.ok && body.refresh_token) {
    await setSecret("google", body.refresh_token);
    held = body.access_token ? { token: body.access_token, until: Date.now() + ((body.expires_in ?? 3600) - 60) * 1000 } : undefined;
    return "done";
  }
  if (body.error === "authorization_pending") return "waiting";
  if (body.error === "slow_down") return "slower";
  if (body.error === "expired_token") return "expired";
  return "refused";
}

/** The access token of this run, while it lasts. */
let held: { token: string; until: number } | undefined;

/**
 * Why YouTube's API refused: the sign-in is gone (revoked, or past its time), its daily quota is spent, or it cannot find the
 * playlist (`notFound`: a playlist that was just made is not seen for a second or two, and one that was deleted never is).
 */
export class Refused extends Error {
  constructor(readonly why: "signIn" | "quota" | "notFound" | "other") {
    super(
      why === "signIn"
        ? "Sign in to YouTube again."
        : why === "quota"
          ? "YouTube's quota of today is spent."
          : why === "notFound"
            ? "YouTube cannot find this playlist yet. Try again in a moment."
            : "YouTube refused.",
    );
  }
}

/** How long a call on a playlist's videos waits for YouTube to see a playlist that was just made: `times` more tries, `every` milliseconds apart. */
const WAIT = { every: 1000, times: 4 };

/** Whether the person signed in: a sign-in is kept. */
export const signedIn = async (): Promise<boolean> => (await secret("google")) !== undefined;

/** An access token: the one of this run, or a new one from the kept sign-in. */
async function token(): Promise<string> {
  if (held && held.until > Date.now()) return held.token;
  const refresh = await secret("google");
  const keys = await client();
  if (!refresh || !keys) throw new Refused("signIn");
  const answer = await post("https://oauth2.googleapis.com/token", { client_id: keys.id, client_secret: keys.secret, refresh_token: refresh, grant_type: "refresh_token" });
  const body = (await answer.json()) as { access_token?: string; expires_in?: number; error?: string };
  if (!answer.ok || !body.access_token) throw new Refused(body.error === "invalid_grant" ? "signIn" : "other");
  held = { token: body.access_token, until: Date.now() + ((body.expires_in ?? 3600) - 60) * 1000 };
  return held.token;
}

/** Calls YouTube's API with the person's token. A playlist that YouTube cannot see yet is waited for, on the calls on its videos. */
async function youtube<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  for (let tried = 0; ; tried++) {
    try {
      return await call<T>(path, init);
    } catch (error) {
      if (!(error instanceof Refused && error.why === "notFound" && path.startsWith("playlistItems") && tried < WAIT.times)) throw error;
      await new Promise((done) => setTimeout(done, WAIT.every));
    }
  }
}

/** One call to YouTube's API with the person's token. */
async function call<T>(path: string, init: { method?: string; body?: unknown }): Promise<T> {
  const answer = await fetch(`https://www.googleapis.com/youtube/v3/${path}`, {
    method: init.method ?? "GET",
    headers: { Authorization: `Bearer ${await token()}`, ...(init.body ? { "Content-Type": "application/json" } : {}) },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });
  if (answer.status === 401) throw new Refused("signIn");
  if (answer.status === 403) {
    const reason = ((await answer.json().catch(() => ({}))) as { error?: { errors?: { reason?: string }[] } }).error?.errors?.[0]?.reason;
    throw new Refused(reason === "quotaExceeded" || reason === "dailyLimitExceeded" ? "quota" : "other");
  }
  if (answer.status === 404) {
    const reason = ((await answer.json().catch(() => ({}))) as { error?: { errors?: { reason?: string }[] } }).error?.errors?.[0]?.reason;
    throw new Refused(reason === "playlistNotFound" ? "notFound" : "other");
  }
  if (!answer.ok) throw new Refused("other");
  return (await answer.json()) as T;
}

/** A playlist of the person's. */
export interface Playlist {
  id: string;
  title: string;
  count: number;
}

/** The person's playlists, the first 50. */
export async function playlists(): Promise<Playlist[]> {
  const answer = await youtube<{ items?: { id: string; snippet?: { title?: string }; contentDetails?: { itemCount?: number } }[] }>("playlists?part=snippet,contentDetails&mine=true&maxResults=50");
  return (answer.items ?? []).map((item) => ({ id: item.id, title: item.snippet?.title ?? "", count: item.contentDetails?.itemCount ?? 0 }));
}

/** Makes a private playlist named `title`. */
export async function newPlaylist(title: string): Promise<Playlist> {
  const made = await youtube<{ id: string; snippet?: { title?: string } }>("playlists?part=snippet,status", { method: "POST", body: { snippet: { title }, status: { privacyStatus: "private" } } });
  return { id: made.id, title: made.snippet?.title ?? title, count: 0 };
}

/** A video of a playlist. */
export interface Video {
  id: string;
  title: string;
  picture?: string;
  at: string;
}

/** The videos of a playlist, the newest 50. */
export async function videos(playlist: string): Promise<Video[]> {
  const answer = await youtube<{ items?: { snippet?: { title?: string; publishedAt?: string; resourceId?: { videoId?: string }; thumbnails?: { medium?: { url?: string }; default?: { url?: string } } } }[] }>(
    `playlistItems?part=snippet&maxResults=50&playlistId=${encodeURIComponent(playlist)}`,
  );
  return (answer.items ?? []).flatMap((item) => {
    const s = item.snippet;
    const id = s?.resourceId?.videoId;
    return id ? [{ id, title: s?.title ?? "", at: s?.publishedAt ?? "", ...(s?.thumbnails?.medium?.url ? { picture: s.thumbnails.medium.url } : {}) }] : [];
  });
}

/** Adds the video `video` to the playlist `playlist`, unless it holds it already: a video is added once, from any device. */
export async function addOnce(playlist: string, video: string): Promise<"added" | "held"> {
  // Asked of the video itself: a playlist of any length.
  const found = await youtube<{ items?: unknown[] }>(`playlistItems?part=id&maxResults=1&playlistId=${encodeURIComponent(playlist)}&videoId=${encodeURIComponent(video)}`);
  if ((found.items ?? []).length > 0) return "held";
  await youtube("playlistItems?part=snippet", { method: "POST", body: { snippet: { playlistId: playlist, resourceId: { kind: "youtube#video", videoId: video } } } });
  return "added";
}

/** The video that a YouTube link names, or none: `watch?v=`, `youtu.be/`. */
export function videoOf(url: string): string | undefined {
  const m = /^https:\/\/(?:(?:www\.|m\.)?youtube\.com\/watch\?(?:[^#]*&)?v=|youtu\.be\/)([A-Za-z0-9_-]{6,20})/.exec(url);
  return m?.[1];
}
