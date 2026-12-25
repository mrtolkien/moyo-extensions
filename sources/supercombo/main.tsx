// SuperCombo: the frame data of fighting games, from the SuperCombo wiki. A person picks a game and a character, then searches its moves as they
// write them (`236HP`, `qcf hp`, `2mk`, a name), and shares one in a chat as a card.
import { View } from "nsh";
import { start } from "moyo/kit";
import { Browser } from "./browse";

start(() => (
  <View style={{ flex: 1, minHeight: 0, padding: 12 }}>
    <Browser />
  </View>
));
