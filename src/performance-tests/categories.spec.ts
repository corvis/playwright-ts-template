import { expect } from "playwright/test";
import { HomePage } from "../pages/products";
import { readObjectListFromYaml } from "@common/data";
import { performanceTest } from "@common/performance";

interface CategoryTestCase {
  category: string;
  subcategory: string;
  pageTitle: string;
}

performanceTest.describe("Home Page", async () => {
  const EXPECTED_THRESHOLD_MS = 2000;

  performanceTest.describe("Open Category Pages", async () => {
    let homePage: HomePage;

    performanceTest.beforeAll(async ({ browser, envInfo }) => {
      homePage = new HomePage(await browser.newPage());
    });

    const categories = readObjectListFromYaml<CategoryTestCase>("categories.yaml");

    for (let c of categories) {
      const testName = `Open '${c.category} -> ${c.subcategory}' category`;
      performanceTest(testName, async ({ performance }) => {
        await homePage.open();
        performance.startMeasurement();
        await homePage.selectSubcategory(c.category, c.subcategory);
        await expect(homePage.mainTitle).toHaveText(c.pageTitle);
        performance.endMeasurementAndAssert(EXPECTED_THRESHOLD_MS);
      });
    }
  });
});
