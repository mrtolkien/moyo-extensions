// A test entry for `study.test.tsx`: it keeps the study that the host's parameter `study` gives for game 7 (`saveStudy`),
// reads it back whole (`loadStudy`), and shows what it read, and how many pieces it took beside its head. With `cut`, a save
// of another study stopped after its first piece, before its head: what reads back is still the study kept before.
import { host, signal, Text, View } from "nsh";
import { records, start } from "moyo/kit";
import { loadStudy, saveStudy, type Study } from "./study";

function Round() {
  const read = signal("reading");
  void (async () => {
    await saveStudy(7, host.params.study as unknown as Study);
    if (host.params.cut) await records("study").put("7/g2/0000", '{"marks":{},"no');
    const back = await loadStudy(7);
    const pieces = (await records("study").list({ from: "7/", to: "7/~" })).filter((p) => p.key !== "7/head" && !p.key.startsWith("7/g2/"));
    read.set(`${JSON.stringify(back) === JSON.stringify(host.params.study) ? "whole" : "changed"} in ${pieces.length}`);
  })();
  return (
    <View>
      <Text>{read()}</Text>
    </View>
  );
}

start(() => <Round />);
