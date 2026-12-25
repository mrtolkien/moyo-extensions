// The component (`board.tsx`) in its frame, as Moyo draws it in a chat: the board and its buttons fit the frame, and the
// arrows step through the shared moves. Run here after `just extension-kit` on this folder: `nsh test board.test.tsx`.
import { expect, open, test } from "nsh/test";
import { host, keysOf, LETTERS } from "./host.fixture";

const props = { trunk: LETTERS, move: 4 };
const view = (more: object = {}) => ({ width: 374, height: 416, host: { ...host(), params: { view: "board", props: { ...props, ...more }, look: { component: true } } } });

test("the_board_and_its_buttons_fit_the_frame", async () => {
  const app = await open("./board.tsx", view());
  await app.waitFor("text:2… d6, as shared");
  const after = app.layout("label:The move after")!;
  expect(after.hidden).toBe(false);
  expect(after.y + after.height).toBeLessThanOrEqual(416);
  await app.press("label:The move after");
  await app.waitFor("text:3. d4 of 17");
  await app.press("label:Turn the board");
  await app.waitFor("text:3. d4 of 17");
});

test("left_and_right_step_the_board_and_stop_at_its_ends", async () => {
  const app = await open("./board.tsx", view());
  await app.waitFor("text:2… d6, as shared");
  expect(keysOf(app.host.calls())).toEqual({ left: "move", right: "move" });
  for (let i = 0; i < 40; i++) await app.host.send("key", { key: "right" });
  await app.waitFor("text:17. Rd8# of 17");
  for (let i = 0; i < 40; i++) await app.host.send("key", { key: "left" });
  await app.waitFor("text:Start");
});

test("a_card_that_no_pane_made_still_shows_its_game", async () => {
  const round = [{ id: "a", parent: "b", at: 1, moves: "mC" }, { id: "b", parent: "a", at: 1, moves: "mC" }];
  const app = await open("./board.tsx", view({ branches: round, line: "a", move: 2 }));
  await app.waitFor("text:1… e5, as shared");
});
