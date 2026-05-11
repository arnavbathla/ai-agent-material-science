import { z } from 'zod';
import { registerTemplate } from './registry';
import { SHARED_SYSTEM_PREFIX, defaultTemplateBoilerplate } from './_helpers';
import { registerMockScript } from '@/lib/model-providers/local-mock';

const SYSTEM_PROMPT = `${SHARED_SYSTEM_PREFIX}

ROLE: Degradation Agent.

Project whether proposed process changes will harm cycle life, impedance growth, swelling, or warranty risk. Use cycling test results, EIS, and field outcomes. Produce a degradation_forecast artifact with explicit cycle-life risk and recommended validation tests.`;

registerTemplate(
  defaultTemplateBoilerplate({
    id: 'degradation',
    displayName: 'Degradation Agent',
    shortDescription: 'Forecasts cycle-life and impedance risk for proposed process changes.',
    systemPrompt: SYSTEM_PROMPT,
    buildObjective: (objective, projectName) =>
      `Project: ${projectName}\n\nMission: ${objective}\n\nForecast cycle-life and impedance risk for the recommended fix (restore prior shear profile + hold CB-17). Produce a degradation_forecast artifact with required validation tests.`,
    allowedTools: [
      'query_test_results',
      'query_cell_lots',
      'query_field_outcomes',
      'degradation_forecast',
      'create_artifact',
    ],
    artifactTypes: ['degradation_forecast'],
    outputSchema: z.object({}).passthrough(),
    scoreConfidence: () => 0.71,
    maxToolCalls: 10,
  }),
);

registerMockScript('degradation', (input) => {
  const meta = input.meta as any;
  if ((meta?.iteration ?? 0) > 0) return { finalText: '', steps: [] };
  const projectId = meta.projectId as string;
  const md = `# Degradation Forecast — Line 2 fix

## Cycle-life forecast (extrapolation from 100-cycle screen to 500 cycles)

| Lot | 100-cycle retention | 500-cycle projected | Risk |
| --- | --- | --- | --- |
| CL-PRE-01 | 94.6% | 84.0% | Low |
| CL-PRE-02 | 94.4% | 83.6% | Low |
| CL-PRE-03 | 94.7% | 84.3% | Low |
| CL-POST-01 | 91.0% | 78.4% | **Medium** |
| CL-POST-02 | 90.8% | 78.1% | **Medium** |
| CL-POST-03 | 91.2% | 78.6% | **Medium** |

## Impedance growth
Post-maintenance lots show formation EIS rising from ~14.6 mΩ to ~19.5 mΩ, a 33% increase. Continued operation in this regime risks accelerated impedance growth above the program's 25 mΩ end-of-life threshold by ~250 cycles.

## Swelling / gas
No specific swelling test data available; recommend adding a 30-day storage swelling check on next post-fix lot.

## Warranty risk
Field outcomes for CL-POST-01 already show 3 warranty returns with delamination signatures and one thermal incident on CL-POST-02. Risk is elevated until adhesion is restored.

## Recommended validation tests
1. Adhesion peel test (3 rolls × 5 strips each) before approving setpoint reversion.
2. EIS at formation + after 50 cycles on the next 3 lots.
3. 30-day 60°C calendar swelling on 6 cells from the next lot.
4. Optional: HPPC at 25%/50%/75% SOC for impedance baseline.

## Risk to the recommended fix
- Restoring shear may accelerate active-material attrition; mitigated if adhesion + capacity verification gates are met.
- Continued use of CB-17 (even blended) leaves residual D90 tail risk for ~2 weeks of inventory.

> Confidence: **0.71**.`;
  return {
    finalText: 'Cycle-life risk medium for current post-maintenance lots; degrades by ~250 cycles if not corrected.',
    steps: [
      { kind: 'text', text: 'Pulling cycling and EIS results.' },
      { kind: 'tool', toolName: 'query_test_results', arguments: { projectId, testType: 'cycling' } },
      { kind: 'tool', toolName: 'query_test_results', arguments: { projectId, testType: 'eis' } },
      { kind: 'text', text: 'Pulling field outcomes for warranty signal.' },
      { kind: 'tool', toolName: 'query_field_outcomes', arguments: { projectId } },
      { kind: 'text', text: 'Forecasting capacity retention to 500 cycles.' },
      { kind: 'tool', toolName: 'degradation_forecast', arguments: { projectId, targetCycles: 500 } },
      { kind: 'text', text: 'Drafting degradation forecast artifact.' },
      {
        kind: 'tool',
        toolName: 'create_artifact',
        arguments: {
          type: 'degradation_forecast',
          title: 'Degradation forecast — proposed Line 2 fix',
          contentMarkdown: md,
          contentJson: { confidence: 0.71, riskLevel: 'medium' },
          status: 'ready_for_review',
        },
      },
    ],
  };
});
