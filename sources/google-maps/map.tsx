// Google Maps' card in a chat: the map that the link's own card showed, with the place's pin in its middle, then the place's
// name, read from the address, and its point or its address. Without a map, the name and that line alone. As tall as what it holds.
import { Image, Text, View } from "nsh";
import { cardHeight, cardPicture, look, paneProps, start } from "moyo/kit";
import { detailWords, type Place } from "./place";

/** The map's height, in points: a wide strip, as a chat's card should stay short. */
const MAP_HEIGHT = 180;

function MapCard(props: { place: Place }) {
  const L = look();
  const map = cardPicture();
  return (
    // The engine stretches its first view to the frame: the one inside it has the height of what it holds.
    <View>
      <View onLayout={(e) => cardHeight(e.bounds.size.height)}>
        <If when={map}>
          {(src) => (
            <View style={{ height: MAP_HEIGHT }}>
              <Image src={src()} fadeDuration={0} accessibilityElementsHidden style={{ width: "100%", height: MAP_HEIGHT, objectFit: "cover" }} />
              <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
                <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 3, borderColor: "#ffffff", backgroundColor: L.c().danger }} />
              </View>
            </View>
          )}
        </If>
        <View style={{ paddingHorizontal: 12, paddingVertical: 10, gap: 2 }}>
          <Text style={[L.ui("size", "700"), { color: L.c().ink }]}>{props.place.name}</Text>
          <If when={detailWords(props.place)}>{(p) => <Text style={[L.ui("under"), { color: L.c().inkQuiet }]}>{p()}</Text>}</If>
        </View>
      </View>
    </View>
  );
}

start(() => <MapCard place={paneProps() as unknown as Place} />);
