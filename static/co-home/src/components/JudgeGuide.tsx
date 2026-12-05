// The judge guide (build-plan.md section 9): seven steps through the sample company, shown on Setup.
import { color, space } from '../theme';

const STEPS = [
  'Install, open Pass Muster, and click Load sample company.',
  'Mark any requirement Not met, and watch the working score and the plan reasons.',
  'In Jira, move SECFIX-2 and SECFIX-3 to Done. Press Recheck Jira, confirm both, and see 94 with the plan still not allowed.',
  'Press Check evidence and read the weak-evidence list. A Met row with no evidence link counts as weak.',
  'Edit a good evidence page, such as Incident response plan, to be about something else, and check again.',
  'Ask the Rovo agent "What happens if we drop multi-factor sign-in for staff?"',
  'Open Check the math.',
];

export function JudgeGuide() {
  return (
    <div>
      <ol style={{ margin: 0, paddingLeft: space.s300, display: 'grid', gap: space.s100, fontSize: 14, lineHeight: '20px' }}>
        {STEPS.map((s) => <li key={s}>{s}</li>)}
      </ol>
      <p style={{ margin: `${space.s150} 0 0`, fontSize: 14, lineHeight: '20px', color: color.subtle }}>
        Optional: connect an outside AI tool with the steps in the next card. An admin must turn on outside access first.
      </p>
    </div>
  );
}
