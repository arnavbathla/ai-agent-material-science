/**
 * Side-effect imports for all 9 agent templates. Importing this barrel
 * registers each template + its LocalMockProvider script.
 */

import './root-cause';
import './supplier-batch';
import './process-telemetry';
import './vision';
import './degradation';
import './next-best-experiment';
import './process-window';
import './qualification';
import './mission-synthesizer';

export {
  registerTemplate,
  getTemplate,
  listTemplates,
  ensureTemplatesRegistered,
} from './registry';
