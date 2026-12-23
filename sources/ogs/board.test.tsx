// OGS's component (`board.tsx`) in its square frame, as Moyo draws it in a chat: the board and its arrows fit the frame, and
// the arrows step through the shared moves. Run here after `just extension-kit extensions/ogs`: `nsh test board.test.tsx`.
import { expect, open, test } from "nsh/test";
import { host, keysOf } from "./host.fixture";

const props = { size: 9, moves: "eefffegegdefdedf", move: 4 };

test("the_board_and_its_arrows_fit_a_square_frame", async () => {
  const app = await open("./board.tsx", { width: 374, height: 374, host: { ...host(), params: { view: "board", props } } });
  await app.waitFor("text:Move 4, as shared");
  const after = app.layout("label:The move after")!;
  expect(after.hidden).toBe(false);
  expect(after.y + after.height).toBeLessThanOrEqual(374);
  await app.press("label:The move after");
  await app.waitFor("text:Move 5 of 8");
});

test("left_and_right_step_the_board_and_stop_at_its_ends", async () => {
  const app = await open("./board.tsx", { width: 374, height: 374, host: { ...host(), params: { view: "board", props, look: { component: true } } } });
  await app.waitFor("text:Move 4, as shared");
  expect(keysOf(app.host.calls())).toEqual({ left: "move", right: "move" });
  for (let i = 0; i < 6; i++) await app.host.send("key", { key: "right" });
  await app.waitFor("text:Move 8 of 8");
  for (let i = 0; i < 9; i++) await app.host.send("key", { key: "left" });
  await app.waitFor("text:Move 0 of 8");
});
