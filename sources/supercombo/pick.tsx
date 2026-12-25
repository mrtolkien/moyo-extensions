// The plus menu's sheet: the same way to a move as the pane's, whose button adds the card to the message of the chat it opened from.
import { View } from "nsh";
import { start } from "moyo/kit";
import { Browser } from "./browse";

start(() => (
  <View style={{ flex: 1, minHeight: 0, padding: 12 }}>
    <Browser sheet />
  </View>
));
