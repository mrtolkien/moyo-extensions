// What the four cards and the views draw with: a message's own size of words, an icon cut from a sheet, the tabs of a card, a
// part that folds behind "Show more", and the scoreboard of a team. No word is smaller than a message's: weight and colour alone make
// the hierarchy. The components import this file, so it fetches nothing.
import { Image, type JSX, platform, Scroll, signal, Text, View } from "nsh";
import { Button as Base, Tab, Tabs } from "nsh/base";
import { alpha, HOVER, Icon, look } from "moyo/kit";
import { type Player, type Sheet, short, type Team } from "./facts";

export type L = ReturnType<typeof look>;

/** A card's words: a message's size, on lines 20 points apart at Moyo's scale rather than 24. */
export function words(L: L, weight?: string): object {
  const size = L.ui("size", weight);
  return { ...size, lineHeight: Number(size.lineHeight ?? 24) * (20 / 24) };
}

/** A line or a paragraph of a card. */
export function Say(props: { text: string; bold?: boolean; quiet?: boolean; colour?: string; lines?: number; right?: boolean; fixed?: boolean; label?: string; width?: number }) {
  const L = look();
  return (
    <Text
      accessibilityLabel={props.label}
      style={[
        words(L, props.bold ? "700" : "400"),
        { color: props.colour ?? (props.quiet ? L.c().inkQuiet : L.c().ink), numberOfLines: props.lines, textAlign: props.right ? "right" : "left", width: props.width, flexShrink: props.fixed || props.width !== undefined ? 0 : 1, minWidth: 0, fontVariant: ["tabular-nums"] },
      ]}
    >
      {props.text}
    </Text>
  );
}

/** Under this width a card is a phone's: 378 points in a chat of an iPhone, and 480 or more on a computer. */
export const PHONE = 440;
/** The tallest card that Moyo draws, in points. */
export const TALLEST = 480;
export const PAD = 12;

/** An icon: a picture of its own (`src`), or one cut from a sheet, or the first letter of its name where neither came. */
export function Tile(props: { name: string; size: number; src?: string; sheet?: Sheet; pictures?: readonly string[]; index?: number; radius?: number; edge?: string; zoom?: number }) {
  const L = look();
  /** The address of a picture that did not come: its letter stands there instead. */
  const failed = signal<string | undefined>(undefined);
  const radius = () => props.radius ?? Math.max(4, Math.round(props.size * 0.18));
  const sheet = () => (props.sheet && props.index !== undefined && props.index >= 0 && props.index < props.sheet.count ? props.pictures?.[props.sheet.at] : undefined);
  const across = () => props.sheet?.across ?? 1;
  /** How far a picture of its own goes past the tile on each side, so that a dark border that it carries is cut. */
  const past = () => (((props.zoom ?? 1) - 1) / 2) * props.size;
  return (
    <View accessibilityLabel={props.name} style={{ width: props.size, height: props.size, borderRadius: radius(), overflow: "hidden", flexShrink: 0, alignItems: "center", justifyContent: "center", backgroundColor: alpha(L.c().ink, 0.1), borderWidth: props.edge ? 2 : 0, borderColor: props.edge ?? "transparent" }}>
      <If
        when={sheet()}
        else={
          <If when={props.src !== failed() ? props.src : undefined} else={<Text style={[words(L, "700"), { color: L.c().inkQuiet, fontSize: Math.min(15, props.size * 0.55), lineHeight: props.size }]}>{props.name.charAt(0)}</Text>}>
            {(src) => <Image src={src()} onError={() => failed.set(src())} fadeDuration={0} accessibilityElementsHidden style={{ position: "absolute", left: -past(), top: -past(), width: props.size + 2 * past(), height: props.size + 2 * past(), objectFit: "cover" }} />}
          </If>
        }
      >
        {(src) => (
          <Image
            src={src()}
            fadeDuration={0}
            accessibilityElementsHidden
            style={{
              position: "absolute",
              left: -(props.index! % across()) * props.size,
              top: -Math.floor(props.index! / across()) * props.size,
              width: across() * props.size,
              height: Math.ceil(props.sheet!.count / across()) * props.size,
              objectFit: "fill",
            }}
          />
        )}
      </If>
    </View>
  );
}

/** How far a press counts around a part that is `height` points tall, under a finger: 44 points on an iPhone, 48 on Android. */
const reach = (L: L, height: number) => (L.finger ? { top: ((platform.os === "android" ? 48 : 44) - height) / 2, bottom: ((platform.os === "android" ? 48 : 44) - height) / 2 } : undefined);

/** A row of tabs drawn as one track, with a pill on the one shown. */
export function Segments<T extends string>(props: { name: string; tabs: readonly { value: T; name: string }[]; shown: T; onPick: (value: T) => void }) {
  const L = look();
  const height = L.finger ? 32 : 30;
  return (
    <Tabs
      accessibilityLabel={props.name}
      orientation="horizontal"
      style={{ flexDirection: "row", padding: 2, gap: 2, borderRadius: 9, backgroundColor: alpha(L.c().ink, 0.07) }}
      indicatorStyle={{ top: 2, bottom: 2, borderRadius: 7, backgroundColor: alpha(L.c().accent, 0.2), borderWidth: 1, borderColor: alpha(L.c().accent, 0.55) }}
    >
      <Each of={[...props.tabs]} key={(tab) => tab.value}>
        {(tab) => {
          const on = () => props.shown === tab().value;
          return (
            <Tab
              selected={on()}
              onPress={() => props.onPick(tab().value)}
              hitSlop={reach(L, height)}
              hoverStyle={on() ? undefined : { backgroundColor: alpha(L.c().ink, HOVER) }}
              style={{ flexGrow: 1, flexBasis: "auto", minHeight: height - 4, paddingHorizontal: 6, borderRadius: 7, alignItems: "center", justifyContent: "center", cursor: "pointer" }}
            >
              <Text style={[words(L, "600"), { color: on() ? L.c().ink : L.c().inkQuiet, numberOfLines: 1 }]}>{tab().name}</Text>
            </Tab>
          );
        }}
      </Each>
    </Tabs>
  );
}

/** A tier's colour: the best in green, a good one in the accent, the rest quiet. Its letter says it too. */
export const tierColour = (L: L, tier: string): string => (tier.startsWith("S") ? L.c().success : tier.startsWith("A") ? L.c().accent : L.c().inkQuiet);

/** How tall "Show more" is. */
export const MORE = 28;

/** The bar that opens the rest of a card, and closes it. */
export function More(props: { open: boolean; more: string; less: string; onPress: () => void }) {
  const L = look();
  return (
    <Base
      accessibilityLabel={props.open ? props.less : props.more}
      accessibilityState={{ expanded: props.open }}
      onPress={() => props.onPress()}
      hitSlop={reach(L, MORE)}
      hoverStyle={{ backgroundColor: alpha(L.c().ink, HOVER + 0.07) }}
      style={{ height: MORE, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, borderRadius: 7, backgroundColor: alpha(L.c().ink, 0.07), cursor: "pointer" }}
    >
      <Text style={[words(L, "600"), { color: L.c().inkQuiet, numberOfLines: 1 }]}>{props.open ? props.less : props.more}</Text>
      <Icon name={props.open ? "chevron-up" : "chevron-down"} size={14} colour={L.c().inkQuiet} />
    </Base>
  );
}

/** What a part may take past its room before it folds. */
const SPARE = 64;
/** The end of what scrolls fades, so that a reader sees that it goes on. */
export const FADE: object = { fadingEdgeLength: { end: 24 } };

/**
 * A part of a card that takes `room` points at first, with "Show more" under it when it holds more, then as many as it needs up
 * to `most`, past which it scrolls. A little more than `room` shows at once: a press that opens two lines is not worth making.
 */
export function Fold(props: { room: number; most: number; spare?: number; children: JSX.Element }) {
  const open = signal(false);
  const height = signal(0);
  const over = () => height() > Math.min(props.room + (props.spare ?? SPARE), props.most);
  const shut = () => Math.max(60, props.room - MORE - 6);
  return (
    <View style={{ gap: 6 }}>
      <Scroll scrollable={open()} {...FADE} style={{ height: height() === 0 ? undefined : !over() ? height() : open() ? Math.max(shut(), Math.min(height(), props.most - MORE - 6)) : shut() }}>
        <View onLayout={(e) => height.set(e.bounds.size.height)}>{props.children}</View>
      </Scroll>
      <If when={over()}>{() => <More open={open()} more="Show more" less="Show less" onPress={() => open.set(!open())} />}</If>
    </View>
  );
}

/** What draws a champion's and an item's icon: a card cuts them from its sheets, and a view shows Riot's own files. */
export type Icons = { champion: (player: Player, size: number) => JSX.Element; item: (id: number, size: number) => JSX.Element };

/** A row of the scoreboard on one line: ten of them and two heads fit an open card without a scroll. */
const ROW = 32;
/** A row on two lines: the name and the kills, then the items and the damage. */
const TALL = 52;
/** From this width of a team's column its two-line rows grow, so that a wide card is read from as far as the messages around it. */
const ROOMY = 300;

/**
 * A team of the scoreboard: its result, its kills and its gold, then a row for each player. `most` is the match's highest damage,
 * `slots` the most items that one of its players has (0 leaves the items out), and `width` the points that the team has.
 */
export function TeamTable(props: { team: Team; name: string; most: number; slots: number; icons: Icons; tall: boolean; width: number }) {
  const L = look();
  const roomy = () => props.tall && props.width >= ROOMY;
  const face = () => (roomy() ? 52 : props.tall ? 44 : 28);
  /** An item's side: as large as the row allows once the damage has its 48 points. */
  const side = () => (props.tall && props.slots > 0 ? Math.max(18, Math.min(roomy() ? 28 : 24, Math.floor((props.width - face() - 66) / props.slots) - 2)) : 24);
  const colour = () => (props.team.won ? L.c().success : L.c().danger);
  const kda = (p: Player) => `${p.kills}/${p.deaths}/${p.assists}`;
  const items = (p: Player) => (
    <View style={{ flexDirection: "row", gap: 2, width: props.slots * (side() + 2), flexShrink: 0 }}>
      <Each of={p.items.slice(0, props.slots)} key={(id, i) => `${i}-${id}`}>
        {(id) => props.icons.item(id(), side())}
      </Each>
    </View>
  );
  const bar = (p: Player) => (
    <View style={{ height: 4, borderRadius: 2, backgroundColor: alpha(L.c().ink, 0.1), overflow: "hidden" }}>
      <View style={{ height: 4, borderRadius: 2, width: `${props.most > 0 ? Math.round((100 * p.damage) / props.most) : 0}%`, backgroundColor: colour() }} />
    </View>
  );
  return (
    <View style={{ gap: 1 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Say text={props.name} bold colour={colour()} lines={1} fixed />
        <Say text={`${props.team.kills} kills · ${short(props.team.gold)} gold`} quiet lines={1} />
        <View style={{ flex: 1 }} />
        <Say text="damage" quiet lines={1} fixed />
      </View>
      <Each of={props.team.players} key={(p, i) => `${i}${p.name}`}>
        {(p) => (
          <View
            accessibilityLabel={`${p().name}, ${p().champion}: ${p().kills} kills, ${p().deaths} deaths, ${p().assists} assists, ${short(p().damage)} damage`}
            style={{ flexDirection: "row", alignItems: "center", gap: props.tall ? 10 : 8, height: roomy() ? TALL + 8 : props.tall ? TALL : ROW, paddingHorizontal: 4, marginHorizontal: -4, borderRadius: 8, backgroundColor: p().me ? alpha(colour(), 0.16) : "transparent" }}
          >
            {props.icons.champion(p(), face())}
            <If
              when={props.tall}
              else={
                <View style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Say text={p().name} bold={p().me} lines={1} />
                  </View>
                  <If when={props.slots > 0}>{() => items(p())}</If>
                  <Say text={kda(p())} width={72} right lines={1} />
                  <View style={{ width: 48 }}>
                    <Say text={short(p().damage)} quiet right lines={1} />
                    {bar(p())}
                  </View>
                </View>
              }
            >
              {() => (
                <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Say text={p().name} bold={p().me} lines={1} />
                    </View>
                    <Say text={kda(p())} bold lines={1} fixed />
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, height: Math.max(24, side()) }}>
                    <If when={props.slots > 0}>{() => items(p())}</If>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Say text={short(p().damage)} quiet right lines={1} />
                      {bar(p())}
                    </View>
                  </View>
                </View>
              )}
            </If>
          </View>
        )}
      </Each>
    </View>
  );
}

/** The highest damage of a match's players. */
export const mostDamage = (teams: readonly Team[]): number => Math.max(0, ...teams.flatMap((t) => t.players.map((p) => p.damage)));
