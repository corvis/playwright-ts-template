import { PerformanceOptions } from "playwright-performance";
import { test } from "@common/base";
import { PerformanceMain } from "playwright-performance/build/src/performance-main";
import { TestInfo, WorkerInfo } from "playwright/test";
import { setMetadata } from "monocart-reporter";
import * as path from "node:path";
import { readFile } from "fs/promises";
import { PerformanceResult } from "playwright-performance/build/src/entities/performance-result";
import { MarkdownSection } from "@common/markdown";
import { step } from "./utils";

const options: PerformanceOptions = {
  disableAppendToExistingFile: false,
  dropResultsFromFailedTest: false,
  analyzeByBrowser: false,
  performanceResultsDirectoryName: "performance-report",
  performanceResultsFileName: "results",
  suppressConsoleResults: false,
};

type ResultKey = keyof PerformanceResult;

export class PerfReport {
  public readonly durationFields: ResultKey[] = ["avgTime", "minValue", "maxValue", "sem"];
  public fieldMapping: Partial<Record<ResultKey, string>> = {
    name: "Name",
    avgTime: "Avg Time, s",
    minValue: "Min Time, s",
    maxValue: "Max Time, s",
    repeats: "Samples",
  };
  constructor(public readonly logEntries: PerformanceResult[]) {}

  public static fromJsonString(jsonString: string): PerfReport {
    const logEntries = JSON.parse(jsonString) as PerformanceResult[];
    return new PerfReport(logEntries);
  }

  public asMatrix(includeFields?: ResultKey[]): (string | number | null)[][] {
    const result: (string | number | null)[][] = [];
    if (!includeFields) {
      includeFields = ["name", "avgTime", "minValue", "maxValue", "repeats"];
    }
    const headerRow = includeFields.map(field => this.fieldMapping[field] || field);
    result.push(headerRow);

    for (const entry of this.logEntries) {
      const row: (string | number | null)[] = [];
      for (const field of includeFields) {
        const value = entry[field];
        if (field === "name" && value.toString().startsWith(PerformanceCollector.DEFAULT_MEASUREMENT_PREFIX)) {
          row.push(value.toString().substring(PerformanceCollector.DEFAULT_MEASUREMENT_PREFIX.length));
        } else if (this.durationFields.includes(field) && typeof value === "number") {
          row.push(value / 1000);
        } else {
          row.push(entry[field] ?? null);
        }
      }
      result.push(row);
    }
    return result;
  }

  public asMarkdownTable(includeFields?: ResultKey[]): string {
    const matrix = this.asMatrix(includeFields);
    const rows = matrix.splice(1).map(r =>
      r.map(v => {
        if (v === null || v === undefined) return "-";
        if (typeof v === "number" && !Number.isInteger(v)) return v.toFixed(3);
        return String(v);
      }),
    );
    return MarkdownSection.createTableSection(rows, matrix[0] as string[]).build();
  }
}

class PerformanceCollector extends PerformanceMain {
  public static readonly DEFAULT_MEASUREMENT_PREFIX = "DM-";
  protected readonly testInfo?: TestInfo;

  public constructor(options?: PerformanceOptions, testInfo?: TestInfo) {
    super(options);
    this.testInfo = testInfo;
  }

  public getDefaultMeasurementName(): string {
    if (!this.testInfo) {
      throw new Error("This method is not available in worker context.");
    }
    return PerformanceCollector.DEFAULT_MEASUREMENT_PREFIX + [...this.testInfo.titlePath].splice(1).join("/");
  }

  @step("Start measurement")
  public startMeasurement(): void {
    this.sampleStart(this.getDefaultMeasurementName());
  }

  @step("End measurement")
  public endMeasurement(): number {
    const measurement = this.getDefaultMeasurementName();
    this.sampleEnd(measurement);
    return this.getSampleTime(measurement);
  }

  @step("End measurement")
  public endMeasurementAndAssert(thresholdMs: number): number {
    const time = this.endMeasurement();
    setMetadata({ perfExpectedMs: thresholdMs }, this.testInfo);
    if (time > thresholdMs) {
      throw new Error(`Performance threshold exceeded. Measured time: ${time} ms, Threshold: ${thresholdMs} ms.`);
    }
    return time;
  }

  public async readCurrentPerfReport(): Promise<PerfReport | undefined> {
    try {
      const strContent = await readFile(
        path.join(options.performanceResultsDirectoryName, options.performanceResultsFileName + ".json"),
        { encoding: "utf-8" },
      );
      const entries = JSON.parse(strContent);
      if (!Array.isArray(entries)) {
        return undefined;
      }
      return new PerfReport(JSON.parse(strContent));
    } catch (e) {
      return undefined;
    }
  }

  public saveReportToDescription(report: PerfReport, includeFields?: ResultKey[]): void {
    if (!this.testInfo) return;
    setMetadata(
      {
        description: report.asMarkdownTable(includeFields),
      },
      this.testInfo,
    );
  }

  public recordMeasurement(timeMs: number): void {
    setMetadata(
      {
        perfMs: timeMs,
      },
      this.testInfo,
    );
  }
}

function extendPlaywrightPerformance(customOptions: PerformanceOptions = {}): any {
  const performance = async ({ browserName }: any, use: (arg0: PerformanceCollector) => any, testInfo: TestInfo) => {
    const performance = new PerformanceCollector(undefined, testInfo);

    await use(performance);
    const measuredTime = performance.getSampleTime(performance.getDefaultMeasurementName());
    await performance.finalizeTest(browserName, testInfo);

    if (measuredTime) {
      performance.recordMeasurement(measuredTime);
    }
  };

  const worker = async ({ performanceOptions }: any, use: any, workerInfo: WorkerInfo) => {
    const performance = new PerformanceCollector(performanceOptions as PerformanceOptions);

    await performance.initialize();

    await use();

    await performance.analyzeResults(workerInfo.workerIndex);
  };

  return {
    performance: performance,
    performanceOptions: [customOptions, { scope: "worker" }],
    performanceWorker: [worker, { scope: "worker", auto: true }],
  };
}

export type PlaywrightPerformance = {
  performance: PerformanceCollector;
};

export type PerformanceWorker = {
  worker: PerformanceCollector;
};

export const performanceTest = test.extend<PlaywrightPerformance, PerformanceOptions & PerformanceWorker>(
  extendPlaywrightPerformance(options),
);
