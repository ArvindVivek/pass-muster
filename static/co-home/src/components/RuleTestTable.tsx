// "The rules, tested": a compact table of the rule tests the build recorded. Failures sort first
// and are never hidden. Only the first rows show until the reader asks for all of them.
// Each test is shown by its plain name (lib/ruleTestNames.ts); the test's own title stays internal.
import { useMemo, useState } from 'react';
import Button from '@atlaskit/button/new';
import CheckCircleIcon from '@atlaskit/icon/core/check-circle';
import CrossCircleIcon from '@atlaskit/icon/core/cross-circle';
import { token } from '@atlaskit/tokens';
import type { RuleTestReport } from '@contracts';
import { formatDate } from '@engine/dates';
import { shownTestName } from '../lib/ruleTestNames';
import { color, space } from '../theme';

// Why 12: about 90 tests would bury the AI numbers below; 12 rows still show the shape of the suite.
export const COLLAPSED_ROWS = 12;

export const th = {
  textAlign: 'left', fontSize: 12, lineHeight: '16px', fontWeight: 600, color: color.subtle, padding: `${space.s100} ${space.s150}`,
  borderBottom: `2px solid ${color.border}`, whiteSpace: 'nowrap',
} as const;
export const td = { padding: `${space.s100} ${space.s150}`, borderBottom: `1px solid ${color.border}`, fontSize: 14, lineHeight: '20px', verticalAlign: 'top' } as const;
/** The box around a table on this tab. */
export const tableBox = {
  border: `1px solid ${color.border}`, borderRadius: token('radius.large'), background: color.surfaceRaised, overflowX: 'auto',
} as const;

/** "32 CFR 170.21(b)" reads as "170.21(b)": the line above the table says which rule the sections belong to. */
export function sectionText(ruleRef: string): string {
  if (ruleRef === 'ours' || ruleRef === 'Our rule') return 'Our rule';
  return ruleRef.replace(/^32 CFR\s+/, '');
}

export function RuleTestTable({ report }: { report: RuleTestReport }) {
  const [showAll, setShowAll] = useState(false);
  const rows = useMemo(() => {
    const failed = report.tests.filter((t) => !t.passed);
    const passed = report.tests.filter((t) => t.passed);
    return [...failed, ...passed];
  }, [report.tests]);
  const total = report.total;
  const visible = showAll ? rows : rows.slice(0, COLLAPSED_ROWS);

  if (total === 0) {
    return <p style={{ margin: 0, color: color.subtle }}>No rule tests in this build.</p>;
  }

  const allPassed = report.passed === total;

  return (
    <div>
      <p style={{ display: 'flex', alignItems: 'center', gap: space.s100, margin: `0 0 ${space.s150}`, fontSize: 16, lineHeight: '24px', fontWeight: 600 }}>
        {allPassed
          ? <CheckCircleIcon label="" color={token('color.icon.success')} />
          : <CrossCircleIcon label="" color={token('color.icon.danger')} />}
        <span>{report.passed} of {total} rule tests passed on {formatDate(report.builtAt.slice(0, 10))} (build {report.version})</span>
      </p>
      <div style={tableBox}>
        <table className="co-math-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th scope="col" style={th}>What we test</th>
              <th scope="col" style={{ ...th, width: 200 }}>Section</th>
              <th scope="col" style={{ ...th, width: 96 }}>Result</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((t, i) => (
              <tr key={`${t.ruleRef}-${t.name}-${i}`}>
                <td style={td}>{shownTestName(t.name)}</td>
                <td style={{ ...td, fontSize: 13, color: color.subtle, fontVariantNumeric: 'tabular-nums' }}>{sectionText(t.ruleRef)}</td>
                <td style={{ ...td, whiteSpace: 'nowrap' }}>
                  {t.passed ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: color.success, fontWeight: 600 }}>
                      <CheckCircleIcon label="" color={token('color.icon.success')} />Passed
                    </span>
                  ) : (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: color.danger, fontWeight: 700 }}>
                      <CrossCircleIcon label="" color={token('color.icon.danger')} />Failed
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total > COLLAPSED_ROWS ? (
        <div style={{ marginTop: space.s100 }}>
          <Button appearance="subtle" onClick={() => setShowAll((v) => !v)}>
            {showAll ? `Show first ${COLLAPSED_ROWS}` : `Show all ${total}`}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
