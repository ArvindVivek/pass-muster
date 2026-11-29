// "The rules, tested": a compact table of the rule tests the build recorded. Failures sort first
// and are never hidden. Only the first rows show until the reader asks for all of them.
import { useMemo, useState } from 'react';
import Button from '@atlaskit/button/new';
import CheckCircleIcon from '@atlaskit/icon/core/check-circle';
import CrossCircleIcon from '@atlaskit/icon/core/cross-circle';
import { token } from '@atlaskit/tokens';
import type { RuleTestReport } from '@contracts';
import { formatDate } from '@engine/dates';
import { color, space } from '../theme';

// Why 12: about 90 tests would bury the AI numbers below; 12 rows still show the shape of the suite.
export const COLLAPSED_ROWS = 12;

/** "[170.21(a)(2)(ii)] Not met when ..." becomes "Not met when ...". */
export function plainTestName(name: string): string {
  return name.replace(/^\s*\[[^\]]*\]\s*/, '');
}

export const th = {
  textAlign: 'left', fontSize: 12, fontWeight: 600, color: color.subtle, padding: `${space.s050} ${space.s100}`,
  borderBottom: `2px solid ${color.border}`,
} as const;
export const td = { padding: `6px ${space.s100}`, borderBottom: `1px solid ${color.border}`, fontSize: 14, verticalAlign: 'top' } as const;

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

  return (
    <div>
      <p style={{ margin: `0 0 ${space.s100}`, fontSize: 14 }}>
        {report.passed} of {total} rule tests passed on {formatDate(report.builtAt.slice(0, 10))} (build {report.version})
      </p>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th scope="col" style={th}>What we test</th>
            <th scope="col" style={{ ...th, width: 180 }}>Section</th>
            <th scope="col" style={{ ...th, width: 110 }}>Result</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((t, i) => (
            <tr key={`${t.ruleRef}-${t.name}-${i}`}>
              <td style={td}>{plainTestName(t.name)}</td>
              <td style={{ ...td, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 13, color: color.subtle }}>
                {t.ruleRef === 'ours' ? 'Our rule' : t.ruleRef}
              </td>
              <td style={td}>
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
