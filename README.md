# licscan-cli

Scans JSON package manifests for declared license fields and reports entries
that match a denylist of copyleft identifiers. Written in TypeScript with no
runtime dependencies; it runs directly on Node 22 with type stripping.

## Quick start

```
git clone https://github.com/iptog/licscan-cli
cd licscan-cli
node --experimental-strip-types src/cli.ts . --deny GPL-3.0
```

Sample run over a tree that vendors a GPL dependency:

```
$ node --experimental-strip-types src/cli.ts fixtures --deny GPL-3.0
STATUS  LICENSE           PACKAGE      FILE
DENY    GPL-3.0-or-later  widget-core  fixtures/vendor/package.json
ok      MIT               tiny-json    fixtures/app/package.json
```

## Flags

| Flag | Default | Meaning |
| --- | --- | --- |
| `[root]` | `.` | Directory to walk; manifests are matched by file name. |
| `--deny <id>` | `GPL-3.0`, `AGPL-3.0` | Adds a denylist entry. Repeatable; family prefixes match, so `GPL-3.0` also catches `GPL-3.0-only`. |
| `--format <mode>` | `table` | One of `table`, `json`, `csv`. |
| `--max-depth <n>` | `6` | Directory recursion limit. |
| `--help` | | Print usage. |

Exit codes: `0` when nothing matched, `1` when at least one manifest matched the
denylist, `2` when the arguments are invalid.

## Output formats

`--format csv` emits a stable header so rows can be appended to a spreadsheet:

```
file,name,license,denied,matched_rule
app/package.json,tiny-json,MIT,no,
vendor/package.json,widget-core,GPL-3.0-or-later,yes,GPL-3.0
```

`--format json` prints the full finding objects, including `matchedRule`.

## How matching works

The `license` field is read from `package.json` and `composer.json`. Strings are
used as-is, arrays are joined with ` OR `, and objects contribute their `type` or
`name` member. Expressions are split on parentheses and the `AND`/`OR`/`WITH`
keywords, then each identifier is compared against every denylist entry.

Skipped directories: `node_modules`, `vendor`, `dist`, `build`, `.git`, `.cache`.

## Tests

```
node --experimental-strip-types --test tests/
```

Covers manifest discovery in temporary trees, expression splitting, family
prefix matching, table alignment and CSV quoting.
