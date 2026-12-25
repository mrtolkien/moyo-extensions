// The card of a post or of a comment on Reddit. A post leads with its title, then its picture or the first lines of its text. A
// comment leads with what it says, under the comment that it answers. Both end with one line of votes, and carry Reddit's mark.
import { type JSX, signal, Text, View } from "nsh";
import { alpha, cardHeight, cardPictures, look, paneProps, start } from "moyo/kit";
import { Blocks, Fact, Framed, large, RedditMark, Round, Sign, Votes, words } from "./parts";
import { agoWords, type Comment, countWords, type Post, type Thread } from "./thread";

const PAD = 14;

/** How tall a picture is at most, in points, and what it leaves to the words over it: Moyo cuts a card at 480 points. */
const TALL = 280;
const WITH_WORDS = 350;
const tallest = (over: number): number => Math.max(140, Math.min(TALL, WITH_WORDS - over));

const personOf = (author: string | undefined): string => (author ? `u/${author}` : "deleted account");

/** The card's first line: an icon, a name in the ink, quieter words after it, and Reddit's mark at the end. */
function Head(props: { icon?: string; name: string; strong: string; quiet: string; time?: number }) {
  const L = look();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Round src={props.icon} name={props.name} size={24} />
      <View style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center" }}>
        {/* One text, so that a line with no room loses the end of the quieter words, and never the name that leads. */}
        <Text style={[words(L), { color: L.c().inkQuiet, flexShrink: 1, minWidth: 0, numberOfLines: 1 }]}>
          <Text style={{ ...words(L, "700"), color: L.c().ink }}>{props.strong}</Text>
          <Text>{props.quiet ? ` · ${props.quiet}` : ""}</Text>
        </Text>
        <If when={props.time}>{(on) => <Text style={[words(L), { color: L.c().inkQuiet, flexShrink: 0, numberOfLines: 1 }]}>{` · ${agoWords(on(), Date.now())}`}</Text>}</If>
      </View>
      <RedditMark size={22} />
    </View>
  );
}

function Foot(props: { score?: number; children?: JSX.Element }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
      <If when={props.score !== undefined}>
        <Votes score={props.score!} text={countWords(props.score!)} />
      </If>
      {props.children}
    </View>
  );
}

function PostCard(props: { post: Post; pictures: string[]; width: number }) {
  const L = look();
  const p = props.post;
  const picture = p.picture ? props.pictures[p.picture.at] : undefined;
  const place = p.community.slice(2);
  const over = signal(0);
  return (
    <>
      <Head icon={p.icon === undefined ? undefined : props.pictures[p.icon]} name={place} strong={p.community} quiet={p.community.startsWith("u/") ? "" : personOf(p.author)} time={p.on} />
      <View onLayout={(e) => over.set(e.bounds.size.height)} style={{ gap: 8 }}>
        <Text style={[large(L), { color: L.c().ink, numberOfLines: 3 }]}>{p.title}</Text>
        <If when={p.body.length > 0}>
          <Blocks blocks={p.body} lines={picture ? 2 : 5} colour={L.c().inkQuiet} />
        </If>
      </View>
      <If when={props.width > 0 ? picture : undefined}>{(src) => <Framed src={src()} shown={p.picture!} width={props.width - PAD * 2} most={tallest(over())} />}</If>
      <Foot score={p.score}>
        <If when={p.comments !== undefined}>
          <Fact label={`${p.comments} comments`} text={countWords(p.comments!)} sign={<Sign name="comments" colour={L.c().inkQuiet} />} />
        </If>
        <If when={p.site}>{(site) => <Fact shrinks label={`Leads to ${site()}`} text={site()} sign={<Sign name="link" colour={L.c().inkQuiet} />} />}</If>
        <If when={p.covered}>
          <Fact shrinks label="Reddit covers this post, which may hold a spoiler" text="May be a spoiler" sign={<Sign name="covered" colour={L.c().inkQuiet} />} />
        </If>
        <If when={p.adult}>
          <View style={{ paddingHorizontal: 8, borderRadius: 7, flexShrink: 0, backgroundColor: alpha(L.c().danger, 0.16) }}>
            <Text style={[words(L, "700"), { color: L.c().danger }]}>18+</Text>
          </View>
        </If>
      </Foot>
    </>
  );
}

function CommentCard(props: { comment: Comment; pictures: string[]; width: number }) {
  const L = look();
  const c = props.comment;
  const over = signal(0);
  const picture = c.picture ? props.pictures[c.picture.at] : undefined;
  return (
    <>
      <Head icon={c.icon === undefined ? undefined : props.pictures[c.icon]} name={c.author ?? "?"} strong={personOf(c.author)} quiet={c.parent ? `replied to ${personOf(c.parent.author)}` : ""} time={c.on} />
      <View onLayout={(e) => over.set(e.bounds.size.height)} style={{ gap: 10 }}>
        <If when={c.parent}>
          {(parent) => (
            <View style={{ borderLeftWidth: 3, borderLeftColor: alpha(L.c().ink, 0.22), paddingLeft: 10 }}>
              <Text style={[words(L), { color: L.c().inkQuiet, numberOfLines: 2 }]}>{parent().body.map((b) => b.text).join(" ")}</Text>
            </View>
          )}
        </If>
        <If when={c.body.length > 0}>
          <Blocks blocks={c.body} lines={picture ? 4 : 9} colour={L.c().ink} />
        </If>
      </View>
      <If when={props.width > 0 ? picture : undefined}>{(src) => <Framed src={src()} shown={c.picture!} width={props.width - PAD * 2} most={tallest(over())} />}</If>
      <Foot score={c.score}>
        <Fact shrinks label={`On the post ${c.title}, in ${c.community}`} text={`${c.community} · ${c.title}`} sign={<Sign name="comments" colour={L.c().inkQuiet} />} />
      </Foot>
    </>
  );
}

function Card(props: { thread: Thread }) {
  const width = signal(0);
  const pictures = cardPictures();
  const t = props.thread;
  return (
    // The engine stretches its first view to the frame: the one inside it has the height of what it holds.
    <View>
      <View
        onLayout={(e) => {
          width.set(e.bounds.size.width);
          cardHeight(e.bounds.size.height);
        }}
        style={{ padding: PAD, gap: 10 }}
      >
        {t.is === "post" ? <PostCard post={t} pictures={pictures} width={width()} /> : <CommentCard comment={t} pictures={pictures} width={width()} />}
      </View>
    </View>
  );
}

start(() => <Card thread={paneProps() as unknown as Thread} />);
