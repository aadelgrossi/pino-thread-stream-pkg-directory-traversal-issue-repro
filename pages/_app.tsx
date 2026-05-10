import type { AppProps } from "next/app";
import { ThirdwebProvider } from "thirdweb/react";

// The trigger: ThirdwebProvider pulls in @walletconnect/sign-client at SSR-compile
// time, which transitively imports @walletconnect/logger → pino → thread-stream.
// On Next.js 16.2.5 (Turbopack), the walker then enumerates the entire
// thread-stream package directory, including test/*.test.mjs, bench.js,
// eslint.config.js, and even non-JS files (.ts/.sh/.yml).
//
// This is a regression of https://github.com/vercel/next.js/issues/86099, which
// was fixed in 16.1.0-canary.16 via #86375 / #86884.
//
// Why not import pino directly?
// Next.js auto-externalizes "pino" / "thread-stream" via its built-in
// serverExternalPackages list, so a direct user-level import never enters the
// SSR bundle and the walker doesn't fire. The bug requires a transitive
// node_modules → node_modules import chain to reach thread-stream.
export default function App({ Component, pageProps }: AppProps) {
  return (
    <ThirdwebProvider>
      <Component {...pageProps} />
    </ThirdwebProvider>
  );
}
