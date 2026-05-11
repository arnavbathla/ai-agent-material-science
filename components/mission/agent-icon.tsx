import {
  Activity,
  Beaker,
  ClipboardCheck,
  Eye,
  GitBranch,
  PackageSearch,
  Search,
  TestTube,
  TrendingDown,
  Workflow,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  root_cause: Search,
  supplier_batch: PackageSearch,
  process_telemetry: Activity,
  vision: Eye,
  degradation: TrendingDown,
  next_best_experiment: Beaker,
  process_window: Workflow,
  qualification: ClipboardCheck,
  mission_synthesizer: GitBranch,
};

export function AgentIcon({ type, className }: { type: string; className?: string }) {
  const Icon = ICONS[type] ?? TestTube;
  return <Icon className={cn('size-3.5', className)} />;
}

export function agentLabel(type: string) {
  switch (type) {
    case 'root_cause':
      return 'Root Cause';
    case 'supplier_batch':
      return 'Supplier Batch';
    case 'process_telemetry':
      return 'Process Telemetry';
    case 'vision':
      return 'Vision / Defect';
    case 'degradation':
      return 'Degradation';
    case 'next_best_experiment':
      return 'Next-Best-Experiment';
    case 'process_window':
      return 'Process Window';
    case 'qualification':
      return 'Qualification';
    case 'mission_synthesizer':
      return 'Mission Synthesizer';
    default:
      return type;
  }
}

export function artifactTypeLabel(type: string) {
  switch (type) {
    case 'root_cause_report':
      return 'Root cause report';
    case 'experiment_plan':
      return 'Experiment plan';
    case 'process_window':
      return 'Process window';
    case 'qualification_dossier':
      return 'Qualification dossier';
    case 'defect_analysis':
      return 'Defect analysis';
    case 'supplier_batch_analysis':
      return 'Supplier batch analysis';
    case 'degradation_forecast':
      return 'Degradation forecast';
    case 'p_and_l_impact':
      return 'P&L impact';
    case 'mes_change_request':
      return 'MES change request';
    case 'lab_work_instruction':
      return 'Lab work instruction';
    case 'mission_synthesis':
      return 'Mission synthesis';
    case 'process_telemetry_report':
      return 'Process telemetry report';
    default:
      return type;
  }
}
