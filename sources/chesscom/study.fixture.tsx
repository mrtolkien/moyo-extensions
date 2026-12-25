// A test entry for `study.test.tsx`: it keeps the study that the host's parameter `study` gives for a game (`saveStudy`),
// reads it back whole (`loadStudy`), and shows what it read, and how many pieces it took beside its head. With `cut`, a save
// of another study stopped after its first piece, before its head: what reads back is still the study kept before.
import { host, signal, Text, View } from "nsh";
import { records, start } from "moyo/kit";
import { loadStudy, saveStudy, type Study } from "./study";

/** A game's id as Chess.com's have it, with a sign that the records' keys use too. */
const GAME = "live/7";

function Round() {
  const read = signal("reading");
  void (async () => {
    await saveStudy(GAME, host.params.study as unknown as Study);
    if (host.params.cut) await records("study").put(`${GAME}/g2/0000`, '{"marks":{},"no');
    const back = await loadStudy(GAME);
    const pieces = (await records("study").list({ from: `${GAME}/`, to: `${GAME}/~` })).filter((p) => p.key !== `${GAME}/head` && !p.key.startsWith(`${GAME}/g2/`));
    read.set(`${JSON.stringify(back) === JSON.stringify(host.params.study) ? "whole" : "changed"} in ${pieces.length}`);
  })();
  return (
    <View>
      <Text>{read()}</Text>
    </View>
  );
}

start(() => <Round />);
