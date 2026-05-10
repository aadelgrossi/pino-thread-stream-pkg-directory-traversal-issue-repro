import type { AppProps } from "next/app";
import { ThirdwebProvider } from "thirdweb/react";

// ThirdwebProvider alone is not the walker trigger - thirdweb declares
// `"sideEffects": false`, so Turbopack tree-shakes the barrel and never
// reaches the wallet-connect UI files when only the provider is used.
//
// The actual trigger requires three things together:
//   1. transpilePackages: ["thirdweb"] in next.config.ts (forces thirdweb
//      and its transitive deps into the SSR compile graph instead of
//      being externalized via next's default serverExternalPackages list).
//   2. ThirdwebProvider in _app.tsx (this file).
//   3. A real usage of ConnectButton (or another import that touches
//      thirdweb/dist/esm/react/web/ui/ConnectWallet/Details.js) on the
//      page - see pages/index.tsx.
//
// Once all three are in place, Next 16.2 Turbopack's package-directory
// walker enumerates node_modules/thread-stream/'s test/bench/config files
// (regression of vercel/next.js#86099). See README.md for the full
// import trace.
export default function App({ Component, pageProps }: AppProps) {
  return (
    <ThirdwebProvider>
      <Component {...pageProps} />
    </ThirdwebProvider>
  );
}
