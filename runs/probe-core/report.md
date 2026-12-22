# Night probe-core

> Tests kept: none. The process did not crash.
> Still uncaught: ConditionalExpression in src/fx.ts.
> (written by the crew's model)

Score: 61.2% → 61.2% (projected: 669 killed + 0 kept of 1094)
Cost: $0.0948. Crashes: 0. Resumes: 0.

## Timeline

- 2026-12-21 23:46:27Z started
- 2026-12-21 23:49:21Z stopped (limit): reached --max-mutants 2

## CAUGHT (0)

None.

## AT LARGE (1)

- src/fx.ts:37 ConditionalExpression: The test fails on the real code in all 3 runs (last: exit code 1).

## HARMLESS (0)

None.

## SKIPPED (1)

- src/fx.ts:37 EqualityOperator: The mutant only changes behaviour when two rows share the same date with different rates, and a published rate table should not contain duplicate dates. Pinning which duplicate wins would test unspecified behaviour on malformed input, so the mutant is not worth a dedicated test.
