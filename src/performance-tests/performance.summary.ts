import { performanceTest } from "@common/performance";

performanceTest("Collect Performance Summary", { tag: ["@summary"] }, async ({ performance }, testInfo) => {
  const report = await performance.readCurrentPerfReport();
  performance.saveReportToDescription(report);
});
