# Agent Reference: @marianmeres/interpolate

## Package Overview

- **Purpose**: String interpolation with Docker Compose-inspired variable substitution syntax
- **Type**: Utility library
- **Dependencies**: Zero runtime dependencies
- **Stack**: TypeScript (erasable-only), Node LTS (`.node-version`), pnpm,
  `node:test`, Biome
- **Runtime**: any ES2022+ JS runtime (Node, browsers, Deno); web-standard JS
  only, no runtime APIs
- **Registries**: npm (built `dist/`, from `package.json`) and JSR (the `.ts`
  source, from `jsr.json`). JSR stays while a Deno consumer exists;
  `package.json` holds the version

## Public API

### Function: `interpolate`

```typescript
function interpolate(
  str: string,
  context?: Record<string, string> | null
): string
```

- **Input**: Template string with placeholders; optional context object with string values
- **Output**: Interpolated string
- **Throws**: `Error` when assertion operators (`?` or `!`) fail

## Syntax Reference

| Pattern                        | Behavior                              |
| ------------------------------ | ------------------------------------- |
| `$$`                           | Literal `$` (escape)                  |
| `$VAR`                         | Substitute if uppercase, else literal |
| `${VAR}`                       | Substitute (any case), empty if unset |
| `${VAR:-default}`              | Default if unset OR empty             |
| `${VAR-default}`               | Default if unset only                 |
| `${VAR:?msg}` or `${VAR:!msg}` | Throw if unset OR empty               |
| `${VAR?msg}` or `${VAR!msg}`   | Throw if unset only                   |
| `${VAR:+val}`                  | Use val if set AND non-empty          |
| `${VAR+val}`                   | Use val if set (even empty)           |

## Key Implementation Details

- Colon (`:`) modifier = treat empty string as missing
- Unbraced `$VAR` pattern: `/[A-Z_][A-Z0-9_]*/` (uppercase only)
- Braced `${var}` works with any case
- **Direct key lookup precedence**: if braced content matches a literal key of
  the context, it resolves to that value before any operator parsing. This
  allows names containing `-`, `:`, `?`, `!`, `+` to resolve correctly
  (e.g. `${my-var}` with `{ "my-var": "x" }` → `"x"`).
- `$$` escapes to a literal `$` and prevents interpolation of the following token
- Nested syntax not supported; values are not re-interpolated (single pass)
- Context values must be strings; context itself is optional / nullable

## File Structure

```
src/
  mod.ts           # Entry point (re-exports)
  interpolate.ts   # Implementation
tests/
  interpolation.test.ts  # 21 tests (node:test + node:assert/strict)
dist/                    # `pnpm run build` output; gitignored; what npm publishes
package.json             # npm manifest of record (version, scripts, devDeps)
jsr.json                 # JSR config: export + enumerated publish set (no version)
tsconfig.json            # type gate over src + tests (noEmit)
tsconfig.build.json      # src → dist (ESM + .d.ts)
biome.json               # format + lint
.github/workflows/ci.yml # Node only: `pnpm run ci`
```

## Commands

| Task                        | Command                                        |
| --------------------------- | ---------------------------------------------- |
| Install                     | `pnpm install`                                 |
| Run tests (Node)            | `pnpm test` / `pnpm run test:watch`            |
| Run tests (Deno, JSR graph) | `pnpm run test:deno`                           |
| Typecheck                   | `pnpm run typecheck`                           |
| Lint / format               | `pnpm run lint` / `pnpm run format`            |
| Everything CI runs          | `pnpm run ci`                                  |
| Build `dist/`               | `pnpm run build`                               |
| JSR publish dry run         | `pnpm run jsr:check`                           |
| Release + publish npm & JSR | `pnpm run rp` (patch) / `pnpm run rpm` (minor) |

Releasing is a human action.

## Conventions

- **Runtime policy** — Node at the keyboard and in production, npm as the
  registry. No `Deno.*`, `Bun.*`, `jsr:` or `npm:` specifiers in source. Nothing is
  built, tested or documented for Bun.
- **Erasable TypeScript** — no `enum`, `namespace`, constructor parameter
  properties; `import type` for types; explicit `.ts` import extensions (rewritten
  to `.js` on emit). Node strips types and never checks them: `pnpm run typecheck`
  is the only type gate (strict, `noUncheckedIndexedAccess`). The two
  `ctx[key]!` reads in `src/interpolate.ts` follow a `hasKey()` check; keep the
  `!` (erased on emit) rather than a `??` fallback, which would change what a
  JS caller passing `{ VAR: undefined }` gets.
- **Every exported symbol has JSDoc and an explicit return type** (JSR's "no slow
  types", checked by `pnpm run jsr:check`). Keep it that way when editing.
- **Formatting** — tabs, 4 wide, 90 columns, double quotes (`biome.json`);
  manifests (`package.json`, `jsr.json`) at 2 spaces. `pnpm run format` before
  committing.
- **Lint** — Biome's recommended set, minus `suspicious/noTemplateCurlyInString`:
  `"${VAR}"` in a plain string is this package's input format, not a misquoted
  template literal.
- **Publishing** — npm gets `dist` + the root docs (`files`); JSR gets the
  enumerated `publish.include` of `jsr.json`, which has no `version`: `jsr:check`
  and `publish:jsr` pass `--set-version` from `package.json`.

## Dependencies

- **Production**: none (zero dependencies)
- **Development**: `typescript`, `@types/node`, `@biomejs/biome`

## Testing

- Framework: `node:test` + `node:assert/strict`, importing `../src/*.ts`, never
  `dist`
- Coverage: 21 tests covering all syntax variants
- Edge cases: Special characters, unicode, malformed syntax, `$` escapes,
  operator characters in names, nullish context, single-pass substitution

## Common Patterns

```typescript
// Environment-style substitution
interpolate("Server: ${HOST:-localhost}:${PORT:-8080}", env);

// Required configuration
interpolate("${API_KEY:?Missing API key}", config);

// Conditional output
interpolate("${DEBUG:+[DEBUG] }Log message", flags);
```
