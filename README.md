# Next.js 16.2 Turbopack — `pino` / `thread-stream` package-directory walker regression

Minimal reproduction for a regression of [vercel/next.js#86099](https://github.com/vercel/next.js/issues/86099) (originally fixed in [#86375](https://github.com/vercel/next.js/pull/86375) / [#86884](https://github.com/vercel/next.js/pull/86884) for `16.1.0-canary.16`).

On `next@16.2.5` with Turbopack, `next dev` walks every file inside `node_modules/thread-stream/` — including `test/*.test.{js,mjs}`, `bench.js`, `eslint.config.js`, `README.md`, `test/ts/to-file.ts`, `test/ts/transpile.sh`, `test/yarnrc.yml`, and `test/dir with spaces/test-package.zip` — even though none of those files are referenced from `thread-stream/index.js`. The walker reaches them by enumerating the package directory itself.

## Reproduce

```bash
bun install
bun run dev
```

Open <http://localhost:3000>. The terminal will fill with errors of the shape:

```
⨯ ./node_modules/thread-stream/test/string-limit-2.test.js:3:11
Module not found: Can't resolve 'tap'

⨯ ./node_modules/thread-stream/bench.js:3:15
Module not found: Can't resolve 'fastbench'

⨯ ./node_modules/thread-stream/test/esm.test.mjs:4:1
Module not found: Can't resolve 'desm'

⨯ ./node_modules/thread-stream/test/ts/to-file.ts
Unknown module type

⨯ ./node_modules/thread-stream/README.md
Unknown module type
```

Full captured run is in [`repro-output.txt`](./repro-output.txt) (1274 lines, 50 distinct module-not-found / unknown-module-type errors).

`bun` is used here because it matches what the source codebase ships with, but `npm`, `pnpm`, and `yarn` all reproduce — only the on-disk path prefix differs (`node_modules/thread-stream/...` vs `node_modules/.pnpm/thread-stream@x.y.z/node_modules/thread-stream/...` etc.).

## What's in this repo

This is `npx create-next-app -e reproduction-template-pages` (Pages Router) plus three minimal changes:

1. **`package.json`** — pinned `next@16.2.5`, `react@^19.2.6`, `react-dom@^19.2.6`; added `thirdweb@5.119.4`.
2. **`pages/_app.tsx`** — wraps the app in `<ThirdwebProvider>`.
3. **`pages/index.tsx`** — renders `<ConnectButton client={...} />` and calls `useActiveAccount()`.
4. **`next.config.ts`** — adds `transpilePackages: ["thirdweb"]`.

That's it. No `serverExternalPackages`, no `turbopack.resolveAlias`, no stubs, no `dynamic({ ssr: false })`, no overrides — stock setup beyond those four edits.

## Why each piece is required

| Change | Why it's required |
|---|---|
| `transpilePackages: ["thirdweb"]` | **The trigger.** Without it, Next's built-in [`server-external-packages.jsonc`](https://github.com/vercel/next.js/blob/canary/packages/next/src/lib/server-external-packages.jsonc) auto-externalizes `pino`, `pino-pretty`, `pino-roll`, and `thread-stream` — Turbopack treats `require("pino")` as runtime-only and never enters its directory. Listing `thirdweb` here forces the whole `thirdweb` package and its transitive deps (including the wallet-connect chain that pulls in `pino`) to be transpiled into the SSR compile graph, which then opens the door for the walker to enumerate `thread-stream/`. In real-world web3 apps this flag is typically set deliberately for deploy-target compatibility (the comment in the codebase this was extracted from reads `// Web3 packages must be bundled at build time for Vercel Lambda compatibility (EMFILE fix)`). |
| `ConnectButton` + `useActiveAccount` in the page | `thirdweb` declares `"sideEffects": false`, so Turbopack tree-shakes the `thirdweb/react` barrel down to just `ThirdwebProvider` if nothing else is used. Importing `ConnectButton` forces `thirdweb/dist/esm/react/web/ui/ConnectWallet/{ConnectButton,Details}.js → screens/WalletConnectReceiverScreen.js → wallets/wallet-connect/receiver → @walletconnect/sign-client → @walletconnect/logger → pino → thread-stream` into the SSR graph. |
| `pino@7.11.0` (via `@walletconnect/logger@2.1.2`'s strict pin) | The chain that actually reaches `thread-stream`. We do not depend on `pino` directly — it arrives transitively, which is exactly what defeats the user-level externalization. |

## Import trace

The relevant `[SSR]` trace ends at:

```
./node_modules/thread-stream/index.js
./node_modules/pino/lib/transport.js
./node_modules/pino/pino.js
./node_modules/@walletconnect/logger/dist/index.cjs.js
./node_modules/@walletconnect/sign-client/dist/index.es.js
./node_modules/thirdweb/dist/esm/wallets/wallet-connect/receiver/index.js
./node_modules/thirdweb/dist/esm/react/web/ui/ConnectWallet/screens/WalletConnectReceiverScreen.js
./node_modules/thirdweb/dist/esm/react/web/ui/ConnectWallet/Details.js
./node_modules/thirdweb/dist/esm/exports/react.js
./pages/index.tsx
```

That trace is legitimate up to `thread-stream/index.js`. The hop from `thread-stream/index.js` to `thread-stream/bench.js`, `thread-stream/test/*`, `thread-stream/README.md`, etc. is **not a require statement in `index.js`** — it's the directory walker reaching sibling files.

## Expected behavior

`next dev` should compile cleanly. Webpack does (`next dev --webpack`, when available, or comparing against `next@15.5.x`). The walker should not enter package files that no `import`/`require` statement reaches.

## Versions observed

| Package | Version |
|---|---|
| `next` | `16.2.5` |
| `react` / `react-dom` | `19.2.6` |
| `thirdweb` | `5.119.4` |
| `@walletconnect/sign-client` | `2.21.8` (via `thirdweb`) |
| `@walletconnect/logger` | `2.1.2` (strict-pinned) |
| `pino` | `7.11.0` (strict-pinned by `@walletconnect/logger`) |
| `thread-stream` | `0.15.2` (via `pino@7.11.0`) |
| Node | `20.20.0` |
| Bun | `1.3.8` |
| OS | Windows 11 x64 |

Forcing newer versions (`pino@^9.5.0`, `thread-stream@^4.0.0`) via Bun overrides reproduces the same class of error — `thread-stream@4.x` exposes more file types (`.ts`, `.sh`, `.yml`, `.zip`) than `0.15.2`, so the walker's output is noisier on the newer version, but the underlying bug is identical.
