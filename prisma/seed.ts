import { PrismaClient } from '@prisma/client';
import { buildSeed, summarizeSeed } from '../lib/seed/line-2-scrap';
import { hashPassword } from '../lib/auth/password';

const prisma = new PrismaClient();

const SEED_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? 'password123';

async function main() {
  const dataset = buildSeed();

  // Wipe demo data idempotently
  await prisma.fieldOutcome.deleteMany();
  await prisma.defectImage.deleteMany();
  await prisma.testResult.deleteMany();
  await prisma.cellLot.deleteMany();
  await prisma.electrodeRoll.deleteMany();
  await prisma.processRun.deleteMany();
  await prisma.materialBatch.deleteMany();
  await prisma.approval.deleteMany();
  await prisma.artifact.deleteMany();
  await prisma.toolCall.deleteMany();
  await prisma.agentEvent.deleteMany();
  await prisma.agentRun.deleteMany();
  await prisma.mission.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();
  await prisma.auditLog.deleteMany();

  const passwordHash = await hashPassword(SEED_PASSWORD);

  const org = await prisma.organization.create({
    data: {
      name: dataset.organization.name,
      industry: dataset.organization.industry,
    },
  });

  for (const u of dataset.users) {
    await prisma.user.create({
      data: {
        organizationId: org.id,
        name: u.name,
        email: u.email,
        passwordHash,
        role: u.role,
      },
    });
  }

  const project = await prisma.project.create({
    data: {
      organizationId: org.id,
      name: dataset.project.name,
      description: dataset.project.description,
      productArea: 'dry_electrode',
    },
  });

  const batchByCode = new Map<string, string>();
  for (const b of dataset.materialBatches) {
    const created = await prisma.materialBatch.create({
      data: {
        projectId: project.id,
        supplier: b.supplier,
        materialType: b.materialType,
        batchCode: b.batchCode,
        receivedAt: b.receivedAt,
        coa: b.coa as any,
        particleSizeD10: b.particleSizeD10,
        particleSizeD50: b.particleSizeD50,
        particleSizeD90: b.particleSizeD90,
        moisturePpm: b.moisturePpm,
        impurityProfile: b.impurityProfile as any,
        notes: b.notes,
      },
    });
    batchByCode.set(b.batchCode, created.id);
  }

  const runByCode = new Map<string, string>();
  for (const r of dataset.processRuns) {
    const created = await prisma.processRun.create({
      data: {
        projectId: project.id,
        lineName: r.lineName,
        runCode: r.runCode,
        processType: r.processType,
        materialBatchIds: r.materialBatchCodes
          .map((c) => batchByCode.get(c))
          .filter(Boolean) as string[],
        startedAt: r.startedAt,
        endedAt: r.endedAt,
        parameters: r.parameters as any,
        telemetry: r.telemetry as any,
        operator: r.operator,
        machineId: r.machineId,
        notes: r.notes,
      },
    });
    runByCode.set(r.runCode, created.id);
  }

  const rollByCode = new Map<string, string>();
  for (const r of dataset.electrodeRolls) {
    const runId = runByCode.get(r.processRunCode);
    if (!runId) throw new Error(`Missing process run ${r.processRunCode}`);
    const created = await prisma.electrodeRoll.create({
      data: {
        projectId: project.id,
        rollCode: r.rollCode,
        processRunId: runId,
        formulation: r.formulation as any,
        thicknessMean: r.thicknessMean,
        thicknessStd: r.thicknessStd,
        porosity: r.porosity,
        adhesionNPerM: r.adhesionNPerM,
        loadingMgCm2: r.loadingMgCm2,
        defectRate: r.defectRate,
        notes: r.notes,
      },
    });
    rollByCode.set(r.rollCode, created.id);
  }

  const lotByCode = new Map<string, string>();
  for (const l of dataset.cellLots) {
    const created = await prisma.cellLot.create({
      data: {
        projectId: project.id,
        lotCode: l.lotCode,
        electrodeRollIds: l.rollCodes
          .map((c) => rollByCode.get(c))
          .filter(Boolean) as string[],
        cellFormat: l.cellFormat,
        buildDate: l.buildDate,
        formationProtocol: l.formationProtocol as any,
        testSummary: l.testSummary as any,
        yieldPercent: l.yieldPercent,
        scrapPercent: l.scrapPercent,
        topFailureModes: l.topFailureModes as any,
        notes: l.notes,
      },
    });
    lotByCode.set(l.lotCode, created.id);
  }

  for (const t of dataset.testResults) {
    const cellLotId = t.cellLotCode ? lotByCode.get(t.cellLotCode) : undefined;
    const electrodeRollId = t.electrodeRollCode ? rollByCode.get(t.electrodeRollCode) : undefined;
    await prisma.testResult.create({
      data: {
        projectId: project.id,
        cellLotId,
        electrodeRollId: electrodeRollId ?? null,
        testType: t.testType,
        result: t.result as any,
        passFail: t.passFail,
      },
    });
  }

  for (const d of dataset.defectImages) {
    await prisma.defectImage.create({
      data: {
        projectId: project.id,
        processRunId: d.processRunCode ? runByCode.get(d.processRunCode) ?? null : null,
        electrodeRollId: d.electrodeRollCode ? rollByCode.get(d.electrodeRollCode) ?? null : null,
        cellLotId: d.cellLotCode ? lotByCode.get(d.cellLotCode) ?? null : null,
        imageUrl: d.imageUrl,
        defectType: d.defectType,
        severity: d.severity,
        metadata: d.metadata as any,
      },
    });
  }

  for (const f of dataset.fieldOutcomes) {
    const cellLotId = lotByCode.get(f.cellLotCode);
    if (!cellLotId) throw new Error(`Missing cell lot ${f.cellLotCode}`);
    await prisma.fieldOutcome.create({
      data: {
        projectId: project.id,
        cellLotId,
        outcomeType: f.outcomeType,
        description: f.description,
        metadata: f.metadata as any,
      },
    });
  }

  const summary = summarizeSeed(dataset);

  // eslint-disable-next-line no-console
  console.log('\n[seed] Materials Mission Control demo seeded.\n');
  // eslint-disable-next-line no-console
  console.log('  org           :', org.name);
  // eslint-disable-next-line no-console
  console.log('  project       :', project.name);
  // eslint-disable-next-line no-console
  console.log('  users         :', dataset.users.map((u) => `${u.email} (${u.role})`).join(', '));
  // eslint-disable-next-line no-console
  console.log('  password (all):', SEED_PASSWORD);
  // eslint-disable-next-line no-console
  console.log('  batches       :', dataset.materialBatches.length);
  // eslint-disable-next-line no-console
  console.log('  process runs  :', dataset.processRuns.length);
  // eslint-disable-next-line no-console
  console.log('  rolls         :', dataset.electrodeRolls.length);
  // eslint-disable-next-line no-console
  console.log('  cell lots     :', dataset.cellLots.length);
  // eslint-disable-next-line no-console
  console.log('  test results  :', dataset.testResults.length);
  // eslint-disable-next-line no-console
  console.log('  defects       :', dataset.defectImages.length);
  // eslint-disable-next-line no-console
  console.log('  field outcomes:', dataset.fieldOutcomes.length);
  // eslint-disable-next-line no-console
  console.log('\n  expected delta (the agents should rediscover):');
  // eslint-disable-next-line no-console
  console.log('    cumulative shear (kWh/kg-eq):', summary.meanShearPre, '->', summary.meanShearPost);
  // eslint-disable-next-line no-console
  console.log('    adhesion (N/m)             :', summary.meanAdhPre, '->', summary.meanAdhPost);
  // eslint-disable-next-line no-console
  console.log('    scrap (%)                  :', summary.scrapPre, '->', summary.scrapPost);
  // eslint-disable-next-line no-console
  console.log('');
}

main()
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error('[seed] failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
