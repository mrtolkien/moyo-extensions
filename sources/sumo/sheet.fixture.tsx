// A test entry for `live.test.tsx`: it draws the ranking's photos on their sheets as a link's hidden run does, and says how many sheets
// came. A headless test has no canvas, and it says so: `nsh test --target macos --headless live.test.tsx` has one.
import { OffscreenCanvas, signal, Text } from "nsh";
import { start } from "moyo/kit";
import { fetchPage } from "./api";

const drawsHere = (): Promise<boolean> => new OffscreenCanvas(1, 1).convertToBlob({ scale: 1 }).then(() => true, () => false);

function Sheets() {
  const said = signal("asking");
  void Promise.all([drawsHere(), fetchPage("https://www.sumo.or.jp/EnHonbashoBanzuke/index/")]).then(
    ([draws, found]) => said.set(draws ? `${found?.pictures.length ?? 0} sheets` : "no canvas here"),
    (error) => said.set(String(error)),
  );
  return <Text>{said()}</Text>;
}

start(Sheets);
