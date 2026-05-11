import { z } from 'zod';
import { prisma } from '@/lib/db/prisma';
import { registerTool } from './registry';

const projectIdSchema = z.object({
  projectId: z.string().describe('Project id to scope the query'),
});

registerTool({
  name: 'query_material_batches',
  description:
    'Query material batches for a project, optionally filtered by material type or supplier or batch code prefix.',
  category: 'data',
  permission: 'data:read',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: projectIdSchema.extend({
    materialType: z
      .enum([
        'graphite',
        'silicon',
        'cathode_powder',
        'binder',
        'carbon_black',
        'electrolyte',
        'separator',
        'current_collector',
        'other',
      ])
      .optional(),
    supplier: z.string().optional(),
    batchCodePrefix: z.string().optional(),
  }),
  async handler(input) {
    const where: any = { projectId: input.projectId };
    if (input.materialType) where.materialType = input.materialType;
    if (input.supplier) where.supplier = { contains: input.supplier, mode: 'insensitive' };
    if (input.batchCodePrefix) where.batchCode = { startsWith: input.batchCodePrefix };
    const batches = await prisma.materialBatch.findMany({ where, orderBy: { receivedAt: 'desc' } });
    return { batches };
  },
});

registerTool({
  name: 'query_process_runs',
  description:
    'Query process runs for a project, optionally filtered by line, process type, run code prefix, or date range.',
  category: 'data',
  permission: 'data:read',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: projectIdSchema.extend({
    lineName: z.string().optional(),
    processType: z
      .enum([
        'mixing',
        'coating',
        'dry_electrode',
        'calendering',
        'lamination',
        'formation',
        'cycling',
        'inspection',
      ])
      .optional(),
    runCodePrefix: z.string().optional(),
    fromDate: z.string().optional(),
    toDate: z.string().optional(),
    limit: z.number().int().positive().max(200).optional(),
  }),
  async handler(input) {
    const where: any = { projectId: input.projectId };
    if (input.lineName) where.lineName = input.lineName;
    if (input.processType) where.processType = input.processType;
    if (input.runCodePrefix) where.runCode = { startsWith: input.runCodePrefix };
    if (input.fromDate || input.toDate) {
      where.startedAt = {};
      if (input.fromDate) where.startedAt.gte = new Date(input.fromDate);
      if (input.toDate) where.startedAt.lte = new Date(input.toDate);
    }
    const runs = await prisma.processRun.findMany({
      where,
      orderBy: { startedAt: 'asc' },
      take: input.limit ?? 100,
    });
    return { runs };
  },
});

registerTool({
  name: 'query_electrode_rolls',
  description: 'Query electrode rolls for a project, optionally filtered by process run id.',
  category: 'data',
  permission: 'data:read',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: projectIdSchema.extend({
    processRunId: z.string().optional(),
  }),
  async handler(input) {
    const where: any = { projectId: input.projectId };
    if (input.processRunId) where.processRunId = input.processRunId;
    const rolls = await prisma.electrodeRoll.findMany({ where, orderBy: { createdAt: 'asc' } });
    return { rolls };
  },
});

registerTool({
  name: 'query_cell_lots',
  description: 'Query cell lots for a project, optionally with build-date filter.',
  category: 'data',
  permission: 'data:read',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: projectIdSchema.extend({
    fromDate: z.string().optional(),
    toDate: z.string().optional(),
  }),
  async handler(input) {
    const where: any = { projectId: input.projectId };
    if (input.fromDate || input.toDate) {
      where.buildDate = {};
      if (input.fromDate) where.buildDate.gte = new Date(input.fromDate);
      if (input.toDate) where.buildDate.lte = new Date(input.toDate);
    }
    const lots = await prisma.cellLot.findMany({ where, orderBy: { buildDate: 'asc' } });
    return { lots };
  },
});

registerTool({
  name: 'query_test_results',
  description:
    'Query test results, optionally filtered by test type, cell lot id, or electrode roll id.',
  category: 'data',
  permission: 'data:read',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: projectIdSchema.extend({
    testType: z
      .enum([
        'adhesion',
        'eis',
        'cycling',
        'capacity',
        'swelling',
        'gas',
        'thermal',
        'mechanical',
        'microscopy',
        'xrd',
        'sem',
        'ct',
        'other',
      ])
      .optional(),
    cellLotId: z.string().optional(),
    electrodeRollId: z.string().optional(),
  }),
  async handler(input) {
    const where: any = { projectId: input.projectId };
    if (input.testType) where.testType = input.testType;
    if (input.cellLotId) where.cellLotId = input.cellLotId;
    if (input.electrodeRollId) where.electrodeRollId = input.electrodeRollId;
    const results = await prisma.testResult.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    return { results };
  },
});

registerTool({
  name: 'query_defect_images',
  description: 'Query defect images, optionally filtered by defect type or run/roll/lot.',
  category: 'data',
  permission: 'data:read',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: projectIdSchema.extend({
    defectType: z.string().optional(),
    severity: z.string().optional(),
    processRunId: z.string().optional(),
    electrodeRollId: z.string().optional(),
    cellLotId: z.string().optional(),
  }),
  async handler(input) {
    const where: any = { projectId: input.projectId };
    if (input.defectType) where.defectType = input.defectType;
    if (input.severity) where.severity = input.severity;
    if (input.processRunId) where.processRunId = input.processRunId;
    if (input.electrodeRollId) where.electrodeRollId = input.electrodeRollId;
    if (input.cellLotId) where.cellLotId = input.cellLotId;
    const images = await prisma.defectImage.findMany({ where, orderBy: { createdAt: 'asc' } });
    return { images };
  },
});

registerTool({
  name: 'query_field_outcomes',
  description: 'Query field outcomes (warranty / failure / normal events) for a project.',
  category: 'data',
  permission: 'data:read',
  costEstimateUsd: 0.0001,
  timeoutMs: 5000,
  inputSchema: projectIdSchema.extend({
    outcomeType: z.enum(['warranty', 'field_failure', 'degradation', 'recall', 'service', 'normal']).optional(),
    cellLotId: z.string().optional(),
  }),
  async handler(input) {
    const where: any = { projectId: input.projectId };
    if (input.outcomeType) where.outcomeType = input.outcomeType;
    if (input.cellLotId) where.cellLotId = input.cellLotId;
    const outcomes = await prisma.fieldOutcome.findMany({ where, orderBy: { createdAt: 'asc' } });
    return { outcomes };
  },
});

registerTool({
  name: 'query_all_project_context',
  description:
    'Return a compact summary of the entire project context: counts, latest entities, key aggregates.',
  category: 'data',
  permission: 'data:read',
  costEstimateUsd: 0.0002,
  timeoutMs: 8000,
  inputSchema: projectIdSchema,
  async handler(input) {
    const project = await prisma.project.findUnique({ where: { id: input.projectId } });
    if (!project) throw new Error('project not found');
    const [batches, runs, rolls, lots, tests, defects, outcomes] = await Promise.all([
      prisma.materialBatch.count({ where: { projectId: input.projectId } }),
      prisma.processRun.count({ where: { projectId: input.projectId } }),
      prisma.electrodeRoll.count({ where: { projectId: input.projectId } }),
      prisma.cellLot.count({ where: { projectId: input.projectId } }),
      prisma.testResult.count({ where: { projectId: input.projectId } }),
      prisma.defectImage.count({ where: { projectId: input.projectId } }),
      prisma.fieldOutcome.count({ where: { projectId: input.projectId } }),
    ]);
    const recentLots = await prisma.cellLot.findMany({
      where: { projectId: input.projectId },
      orderBy: { buildDate: 'desc' },
      take: 3,
    });
    return {
      project: { id: project.id, name: project.name, productArea: project.productArea },
      counts: {
        materialBatches: batches,
        processRuns: runs,
        electrodeRolls: rolls,
        cellLots: lots,
        testResults: tests,
        defectImages: defects,
        fieldOutcomes: outcomes,
      },
      recentLots: recentLots.map((l) => ({
        id: l.id,
        lotCode: l.lotCode,
        buildDate: l.buildDate,
        yieldPercent: l.yieldPercent,
        scrapPercent: l.scrapPercent,
      })),
    };
  },
});
