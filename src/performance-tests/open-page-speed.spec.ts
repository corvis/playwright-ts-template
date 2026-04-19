import { performanceTest } from "@common/performance";
import { BasePage } from "@common/page";
import { HomePage } from "../pages/products";
import { Page } from "playwright";

performanceTest.describe("Open Various pages", () => {
  const pagesToOpen: { pageCls: new (page: Page) => BasePage; name: string }[] = [
    { pageCls: HomePage, name: "Home Page" },
  ];

  for (const pageInfo of pagesToOpen) {
    performanceTest(`Opening: ${pageInfo.name}`, async ({ performance, page }) => {
      const targetPage = new pageInfo.pageCls(page);
      performance.startMeasurement();
      await targetPage.open();
      await targetPage.waitForPageLoad();
      performance.endMeasurementAndAssert(2500);
    });
  }
});
