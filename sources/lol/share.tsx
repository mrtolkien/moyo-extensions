// The row that puts a card in a chat, as in the other extensions of the library: a wide button for the chat in use, and a small one with
// the share icon that asks which other chat.
import { View } from "nsh";
import { alpha, Button, chatInUse, Icon, look, Press } from "moyo/kit";

export function ShareRow(props: { busy: boolean; off?: boolean; making: string; onShare: (pick: boolean) => void }) {
  const L = look();
  const side = L.finger ? 44 : 40;
  const off = () => props.busy || !!props.off;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Button kind="main" grow text={props.busy ? props.making : chatInUse() ? `Share with ${chatInUse()}` : "Share in a chat"} disabled={off()} onPress={() => props.onShare(false)} />
      </View>
      <If when={chatInUse()}>
        {() => (
          <Press
            name="Share in another chat"
            small
            onPress={() => !off() && props.onShare(true)}
            style={{ width: side, height: side, alignItems: "center", justifyContent: "center", borderRadius: 10, borderWidth: 1, borderColor: L.c().glassRim, backgroundColor: alpha(L.c().ink, L.dark() ? 0.1 : 0.06), opacity: off() ? 0.5 : 1 }}
            hoverStyle={{ backgroundColor: alpha(L.c().ink, 0.14) }}
          >
            <Icon name="share-2" size={18} colour={L.c().ink} />
          </Press>
        )}
      </If>
    </View>
  );
}
