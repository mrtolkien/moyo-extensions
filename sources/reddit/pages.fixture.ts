// Pages of `embed.reddit.com` on 2026-12-25, cut to the marks that the cards read.

type PostPage = { title?: string; link?: string; community?: string; head?: string; body?: string; media?: string; data?: object; upvotes?: number; foot?: string };

const attribute = (value: object): string => JSON.stringify(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;");

/** A post's page. Its words may be of any language, as `foot` is. */
export function postPage(p: PostPage = {}): string {
  const link = p.link ?? "https://www.reddit.com/r/LocalLLaMA/comments/1ypiq8v/this_is_how_small_a_tts_can_be/";
  const community = p.community ?? "LocalLLaMA";
  return `<html><shreddit-screenview-data data="${attribute({ post: { url: link, translation_state: false, nsfw: false, created_timestamp: 1797784276057, ...p.data } })}"></shreddit-screenview-data>
<div id="t3_1ypiq8v-embed-wrapper"><div id="embed-container"><embed-event-handler link="${link}" utm="" id="t3_1ypiq8v"></embed-event-handler>
<a href="https://www.reddit.com/r/${community}/" data-testid="subreddit-icon"><img alt="subreddit icon" src="https://styles.redditmedia.com/t5_81eyvm/icon.png?width=64&amp;s=8"> </a>
<div data-testid="embed-header"><a href="https://www.reddit.com/r/${community}/" data-testid="subreddit-name"> ${community} </a>
${p.head ?? `<span> Posted by </span> <a href="https://www.reddit.com/user/Ana_585/?utm=1">Ana_585</a> · <faceplate-timeago ts="2026-12-20T16:31:16.057000+0000" short></faceplate-timeago>`}</div>
<a id="embed-title" href="${link}"> <h1>${p.title ?? "This is how small a TTS can be. It&#39;s 2.8 kB"}</h1> </a>
${p.media ?? ""}${p.body === undefined ? "" : `<div id="t3_1ypiq8v-post-rtjson-content" dir="auto">${p.body}</div>`}
<a rpl data-testid="upvote" href="${link}"><span><faceplate-number number="${p.upvotes ?? 2426}" pretty></faceplate-number> upvotes</span></a>
<a rpl data-testid="comments" href="${link}"><span>Comment</span></a>
<a rpl data-testid="cta" href="${link}"><span>${p.foot ?? "View 1,192 comments"}</span></a></div></div></html>`;
}

const preview = (width: number, host = "preview.redd.it") => `https://${host}/qr-v0-80r.png?width=${width}&amp;crop=smart&amp;s=${width}`;

/** A post's picture, in three widths. */
export const PICTURE = `<img alt="" loading="lazy" src="${preview(640)}" srcset="${preview(320)} 320w, ${preview(640)} 640w, ${preview(1080)} 1080w" sizes="100vw">`;

export const GALLERY = `<gallery-carousel><ul><li slot="page-1">${PICTURE}</li><li slot="page-2">${PICTURE}</li><li slot="page-3">${PICTURE}</li></ul></gallery-carousel>`;

export const VIDEO = `<shreddit-player src="https://v.redd.it/m/HLS.m3u8" poster="https://external-preview.redd.it/first.png?format=pjpg&amp;s=9" packaged-media-json="${attribute({ playbackMp4s: { duration: 44 } })}"></shreddit-player>`;

/** An image in a comment, which Reddit gave from its second host. */
export const COMMENT_IMAGE = `<figure class="rte-media"><a href="${preview(1505)}"><img src="${preview(1505, "cf.preview.redd.it")}" alt="Comment Image" srcset="${preview(320, "cf.preview.redd.it")} 1x, ${preview(640, "cf.preview.redd.it")} 2x"></a></figure>`;

const head = (name: string, did: string) => `<div data-testid="embed-header"><a href="https://www.reddit.com/user/${name}/?utm=1" data-testid="user-icon"><img src="https://www.redditstatic.com/avatars/defaults/v2/avatar_default_1.png" alt=""></a>
<a href="https://www.reddit.com/user/${name}/?utm=1" data-testid="user-name"> ${name} </a> <span>${did}</span></div>`;

/** A comment's page. With `above`, the comment that it answers comes first, and the page's own count of votes is that one's. */
export function commentPage(body: string, above?: string): string {
  const link = "https://www.reddit.com/r/programming/comments/1yqjtlk/git_2980_released/";
  const on = `commented on <a rpl data-testid="post-link" href="${link}?utm=1">post</a>`;
  const text = (id: string, words: string) => `<div><div id="t1_${id}-post-rtjson-content" dir="auto">${words}</div></div>`;
  return `<html><shreddit-screenview-data data="${attribute({ comment: { id: "t1_own", score: above ? -11 : 277, created_timestamp: 1797918640186, ...(above ? { parent_id: "t1_up" } : {}) } })}"></shreddit-screenview-data>
<div id="embed-container">${above ? head("ben", on) : head("ana", on)}<shreddit-embed-title should-send-resize-event>Git 2.98.0 released</shreddit-embed-title>
${above ? text("up", above) + head("ana", "replied") : ""}${text("own", body)}
<a rpl data-testid="upvote" href="${link}"><faceplate-number number="${above ? 21 : 277}" pretty></faceplate-number> upvotes</a></div></html>`;
}

/** The page of a post that was deleted, or that only members see. */
export const NOTHING = `<html><body><div>Not supported post</div></body></html>`;
