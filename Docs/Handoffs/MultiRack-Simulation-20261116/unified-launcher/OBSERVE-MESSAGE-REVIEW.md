# Review: launcher walk options

Reviewed `5d248eb46c01eeef7df95cf1d658a1b3cad72d21` (code `6df0e9dc952e7a94838bb8295dd34158e3f89b2e`) against base `3e21549c69e2981cefd28b75fbbf6c772e3b0b15`. Independent review on Linux. Nothing under review was changed.

Result: no blocking findings, three notes.

## What ran

| Check | Result |
|---|---|
| Desktop and Tests, separate Release builds, SDK 8.0.133 | 0 warnings, 0 errors each |
| Tests program, run as the handoff describes | 172 of 172 passed |
| Own probe of the parser, arguments and player start | 1,146,211 assertions, 0 failed |
| Deliberately broken copies of `RackWalk.cs` | 18 broken copies: 16 caught, 2 not (see below). The unbroken copy passed 172 |
| Files changed, `git diff --check`, name and path scan | 3 files, all inside the fence. Clean |

**Real page messages.** The unmodified `walk.js` from `36947ee85e5e8cc013085c57f8f5449cd9d63f3e` ran in Node with stub imports. Its `postMessage` output was captured for the opening walk, a rack walk, and a rack walk from a page address with a `#` part. The old parser ignored all three. The new one accepted all three.

**Arguments.** A stand-in player started through `Children.WalkAsync` received exactly:

- three fields: the two original arguments;
- five fields: those two, then `--ccf-bridge-observe-only=true|false` and `--ccf-bridge-walk-kind=intro|rack`, each as its own argument;
- opening-screen walk: none.

The probe started the player for `true` with `intro`, `true` with `rack` and `false` with `intro`. It checked all four pairings on the argument list itself.

**Bad messages.** 93 hostile messages were all ignored. They covered half pairs, duplicate and escaped duplicate names, wrong case, extra and preference keys, nesting, wrong types, odd numbers, null characters, broken Unicode, 5 MB strings and 200,000 repeated keys. None threw an error or was treated as preferences. Eight wrong source addresses were also refused. 400,000 random messages matched a separately written model of the rules.

**Behaviour kept.** In 143,297 comparisons, the old and new parsers gave the same result and arguments for three-field, preference, "home" and malformed messages without the new fields.

**Use of the result.** By reading the code: `ManagementView` sends a parsed walk to `Home.LaunchWalkAsync`, which passes it unchanged to `Children.WalkAsync`, where `AddArguments` is called. `Home.xaml.cs`, `Children.cs` and `WalkRegistration.cs` are unchanged. Registration and release use only the address and rack number, so duplicate protection and recovery are unaffected.

**Unity claim.** Confirmed by reading `RackSession.cs` and `RackStand.cs` at `6e7d6d920d76b04939b812f077ec20b79bc20167`. Only the address and rack arguments are read. The new names match neither, and unknown arguments are skipped, so they do not stop the walk opening. Marking depends only on whether the Work Plan is approved, so a player can still stage marks in a walk sent as observe-only, and they are sent to Management on exit. The handoff says plainly that marking is still enabled.

## Broken copies

Caught: pair rule dropped (two ways), either argument omitted, kind unchecked, kind compared without case, `observeOnly` type loosened, field count loosened, bad pair treated as preferences, new names not reserved, arguments reordered or merged, flag inverted or capitalised, three-field walks given the new arguments, three-field walks refused.

Not caught:

- Removing only the explicit `observeOnly` type check. This changes nothing, because reading a non-boolean value then fails and the message is still ignored.
- Taking the flag from the walk kind (N-1).

## Findings

Blocking: none.

**N-1, note, extra coverage.** The player tests send only `true` with `intro` and `false` with `rack`. The page really sends `true` with `rack`. To reproduce, replace `choice.ObserveOnly ? "true"` with `choice.WalkKind == "intro" ? "true"` in `AddArguments`: all 172 checks still pass. The submitted code is correct for all four pairings. Adding `(true, "rack", "true")` to the test list would close the gap.

**N-2, note, wording.** The handoff says marking is still enabled in 3D. The exception is an approved Work Plan, which already makes the 3D walk view-only.

**N-3, note, no action.** A name or value written with JSON escapes, such as `walk\u004bind`, is accepted as the same text. The old parser treated its own fields this way, duplicates are still refused, and the player only ever receives the plain spelling.

## Not tested

Windows, WebView2, the Desktop program running, the Unity player, packaging, `smoke.ps1` and the 2D lab suites. The handoff lists the native checks still to do.

Scripts and logs: `UnifiedLauncher-ObserveMessage-20261217/review`.

INTEGRATION DECISION: APPROVE
