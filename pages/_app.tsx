import pino from "pino";
import type { AppProps } from "next/app";

// Module-level pino instantiation forces pino/lib/transport.js into the
// SSR import graph, which requires thread-stream. Turbopack 16.2's walker
// then enumerates thread-stream/'s package directory and tries to bundle
// test/*.test.mjs, bench.js, eslint.config.js, and non-JS files.
const _logger = pino({ level: "silent" });

export default function App({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />;
}
