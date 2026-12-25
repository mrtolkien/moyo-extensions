// A test entry for `live.test.tsx`: it asks for the pictures that the host's parameter `ask` names, and says what came. A test has no
// canvas to draw a card's sheets on, so the card itself goes without its photos there.
import { host, signal, Text } from "nsh";
import { start } from "moyo/kit";

function Photos() {
  const said = signal("asking");
  void Promise.all(
    (host.params.ask as string[]).map(async (address) => {
      const answer = await fetch(address);
      return `${answer.status} ${answer.headers.get("content-type")} ${(await answer.arrayBuffer()).byteLength > 500 ? "whole" : "empty"}`;
    }),
  ).then((all) => said.set(all.join(", ")), (error) => said.set(String(error)));
  return <Text>{said()}</Text>;
}

start(Photos);
