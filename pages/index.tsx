import { ConnectButton, useActiveAccount } from "thirdweb/react";
import { createThirdwebClient } from "thirdweb";

// Importing ConnectButton + useActiveAccount forces thirdweb's full
// wallet-connect UI chain into the SSR compile graph:
//   thirdweb/react barrel -> ConnectWallet/ConnectButton.js
//     -> ConnectWallet/Details.js
//     -> screens/WalletConnectReceiverScreen.js
//     -> wallets/wallet-connect/receiver/index.js
//     -> @walletconnect/sign-client -> @walletconnect/logger -> pino
//     -> thread-stream
//
// ThirdwebProvider alone is not enough - thirdweb declares `"sideEffects":
// false`, so Turbopack tree-shakes the barrel down to just the provider
// without walking the ConnectWallet UI files.
const client = createThirdwebClient({ clientId: "demo" });

export default function Home() {
  const account = useActiveAccount();
  return (
    <main>
      <ConnectButton client={client} />
      <pre>{account?.address ?? "not connected"}</pre>
    </main>
  );
}
