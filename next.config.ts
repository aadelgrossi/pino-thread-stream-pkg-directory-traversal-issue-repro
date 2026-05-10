import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The single config flip that turns this from "clean dev compile" into
  // "Turbopack walks thread-stream/'s entire package directory":
  //
  // Listing "thirdweb" in transpilePackages tells Next to transpile/bundle it
  // instead of marking it external. That pulls thirdweb's whole transitive
  // graph into the SSR compile (including @walletconnect/sign-client ->
  // @walletconnect/logger -> pino -> thread-stream) and bypasses Next's
  // default serverExternalPackages list (which would otherwise keep pino,
  // pino-pretty, pino-roll, and thread-stream out of the compile graph).
  //
  // In a real codebase this is set deliberately - web3 packages need to be
  // bundled at build time for Vercel Lambda compatibility (the well-known
  // EMFILE fix). This repro mirrors that constraint with the smallest
  // possible config.
  transpilePackages: ["thirdweb"],
};

export default nextConfig;
