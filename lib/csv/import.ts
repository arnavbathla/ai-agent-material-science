import { prisma } from '@/lib/db/prisma';
import {
  CellFormat,
  MaterialType,
  Prisma,
  ProcessType,
  TestType,
} from '@prisma/client';

export interface CsvImportResult {
  inserted: number;
  updated: number;
  skipped: number;
  errors: { row: number; message: string }[];
}

function bool(v: unknown): boolean | null {
  if (v == null || v === '') return null;
  const s = String(v).toLowerCase().trim();
  if (s === 'true' || s === 'pass' || s === '1' || s === 'yes') return true;
  if (s === 'false' || s === 'fail' || s === '0' || s === 'no') return false;
  return null;
}

function num(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function date(v: unknown): Date | null {
  if (!v) return null;
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function importMaterialBatchesCsv(
  rows: Record<string, string>[],
  projectId: string,
): Promise<CsvImportResult> {
  const result: CsvImportResult = { inserted: 0, updated: 0, skipped: 0, errors: [] };
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    try {
      if (!r.batchCode) {
        result.skipped++;
        continue;
      }
      const data = {
        supplier: r.supplier ?? 'Unknown',
        materialType: (r.materialType ?? 'other') as MaterialType,
        receivedAt: date(r.receivedAt) ?? new Date(),
        particleSizeD10: num(r.particleSizeD10),
        particleSizeD50: num(r.particleSizeD50),
        particleSizeD90: num(r.particleSizeD90),
        moisturePpm: num(r.moisturePpm),
        notes: r.notes ?? '',
        coa: {},
        impurityProfile: {},
      };
      const existing = await prisma.materialBatch.findUnique({
        where: { projectId_batchCode: { projectId, batchCode: r.batchCode } },
      });
      if (existing) {
        await prisma.materialBatch.update({ where: { id: existing.id }, data });
        result.updated++;
      } else {
        await prisma.materialBatch.create({ data: { ...data, batchCode: r.batchCode, projectId } });
        result.inserted++;
      }
    } catch (e) {
      result.errors.push({ row: i + 1, message: (e as Error).message });
    }
  }
  return result;
}

export async function importProcessRunsCsv(
  rows: Record<string, string>[],
  projectId: string,
): Promise<CsvImportResult> {
  const result: CsvImportResult = { inserted: 0, updated: 0, skipped: 0, errors: [] };
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    try {
      if (!r.runCode) {
        result.skipped++;
        continue;
      }
      const parameters: Record<string, number> = {};
      const telemetry: Record<string, number> = {};
      for (const k of ['mixerRpm', 'mixingTimeMin', 'humidityPctRH', 'calenderPressureMPa', 'lineSpeedMperMin']) {
        const v = num(r[k]);
        if (v != null) parameters[k] = v;
      }
      for (const k of ['cumulativeShearKwhPerKg', 'torqueAvgNm', 'endpointMixIndex']) {
        const v = num(r[k]);
        if (v != null) telemetry[k] = v;
      }
      const data = {
        lineName: r.lineName ?? 'Line ?',
        processType: (r.processType ?? 'mixing') as ProcessType,
        startedAt: date(r.startedAt) ?? new Date(),
        endedAt: date(r.endedAt),
        operator: r.operator || null,
        machineId: r.machineId || null,
        notes: r.notes ?? '',
        parameters: parameters as unknown as Prisma.InputJsonValue,
        telemetry: telemetry as unknown as Prisma.InputJsonValue,
      };
      const existing = await prisma.processRun.findUnique({
        where: { projectId_runCode: { projectId, runCode: r.runCode } },
      });
      if (existing) {
        await prisma.processRun.update({ where: { id: existing.id }, data });
        result.updated++;
      } else {
        await prisma.processRun.create({ data: { ...data, runCode: r.runCode, projectId } });
        result.inserted++;
      }
    } catch (e) {
      result.errors.push({ row: i + 1, message: (e as Error).message });
    }
  }
  return result;
}

export async function importCellLotsCsv(
  rows: Record<string, string>[],
  projectId: string,
): Promise<CsvImportResult> {
  const result: CsvImportResult = { inserted: 0, updated: 0, skipped: 0, errors: [] };
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    try {
      if (!r.lotCode) {
        result.skipped++;
        continue;
      }
      const data = {
        cellFormat: (r.cellFormat ?? 'pouch') as CellFormat,
        buildDate: date(r.buildDate) ?? new Date(),
        yieldPercent: num(r.yieldPercent),
        scrapPercent: num(r.scrapPercent),
        topFailureModes: (r.topFailureModes ?? '').split('|').filter(Boolean),
        notes: r.notes ?? '',
        testSummary: {
          avgImpedanceMOhm: num(r.avgImpedanceMOhm),
          avgCapacityMAh: num(r.avgCapacityMAh),
        },
      };
      const existing = await prisma.cellLot.findUnique({
        where: { projectId_lotCode: { projectId, lotCode: r.lotCode } },
      });
      if (existing) {
        await prisma.cellLot.update({ where: { id: existing.id }, data });
        result.updated++;
      } else {
        await prisma.cellLot.create({ data: { ...data, lotCode: r.lotCode, projectId } });
        result.inserted++;
      }
    } catch (e) {
      result.errors.push({ row: i + 1, message: (e as Error).message });
    }
  }
  return result;
}

export async function importTestResultsCsv(
  rows: Record<string, string>[],
  projectId: string,
): Promise<CsvImportResult> {
  const result: CsvImportResult = { inserted: 0, updated: 0, skipped: 0, errors: [] };
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    try {
      if (!r.testType) {
        result.skipped++;
        continue;
      }
      let cellLotId: string | undefined;
      let electrodeRollId: string | undefined;
      if (r.lotCode) {
        const lot = await prisma.cellLot.findUnique({
          where: { projectId_lotCode: { projectId, lotCode: r.lotCode } },
        });
        cellLotId = lot?.id;
      }
      if (r.rollCode) {
        const roll = await prisma.electrodeRoll.findUnique({
          where: { projectId_rollCode: { projectId, rollCode: r.rollCode } },
        });
        electrodeRollId = roll?.id;
      }
      const result_obj: Record<string, number | null> = {};
      if (r.metricName) {
        const v = num(r.metricValue);
        if (v != null) result_obj[r.metricName] = v;
      }
      if (r.thresholdValue) result_obj.threshold = num(r.thresholdValue);
      await prisma.testResult.create({
        data: {
          projectId,
          cellLotId: cellLotId ?? null,
          electrodeRollId: electrodeRollId ?? null,
          testType: r.testType as TestType,
          passFail: bool(r.passFail),
          result: result_obj as unknown as Prisma.InputJsonValue,
        },
      });
      result.inserted++;
    } catch (e) {
      result.errors.push({ row: i + 1, message: (e as Error).message });
    }
  }
  return result;
}

export function parseCsv(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];
  const headers = splitCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const values = splitCsvLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = values[i] ?? '';
    });
    return row;
  });
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQuotes) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        cur += c;
      }
    } else {
      if (c === ',') {
        out.push(cur);
        cur = '';
      } else if (c === '"') {
        inQuotes = true;
      } else {
        cur += c;
      }
    }
  }
  out.push(cur);
  return out.map((s) => s.trim());
}
