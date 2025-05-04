import { defineConfig, devices, PlaywrightTestConfig } from "@playwright/test";
import * as dotenv from 'dotenv';
import * as path from 'path';
import * as env from 'env-var';
import { ApplicationConfig } from '@common/config';

dotenv.config({ path: path.resolve(__dirname, '.env') });

const isCI = env.get("CI").asBool();

export const applicationConfig: ApplicationConfig = {
  emailClient: {
    provider: env.get("EMAIL_CLIENT").default("").asString(),
    serverUrl: env.get("EMAIL_CLIENT_SERVER_URL").asString(),
  }
}

const defaultUseOptions: PlaywrightTestConfig["use"] = {
  // Emulates the user locale.
  locale: "en-US",

  ...devices["Desktop Chrome"],
  /* Maximum time each action such as `click()` can take. Defaults to 0 (no limit). */
  actionTimeout: 15 * 1000,
  /* Base URL to use in actions like `await page.goto('/')`. */
  baseURL: env.get("BASE_URL").required().asString(),

  /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
  trace: "retain-on-failure",
  video: "retain-on-failure",
  screenshot: "only-on-failure",
  viewport: { width: 1920, height: 1080 },
};

export default defineConfig({
  testDir: "./src/tests",
  testMatch: "*spec.ts",
  /* Maximum time one test can run for. */
  timeout: 3 * 60 * 1000,
  expect: {
    /**
     * Maximum time expect() should wait for the condition to be met.`
     * For example in `await expect(locator).toHaveText();`
     */
    timeout: 15000,
  },
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: isCI,
  /* Retry on CI only */
  retries: isCI ? 2 : 1,
  /* Opt out of parallel tests on CI. */
  workers: env.get("PARALLEL_WORKERS").default("3").asIntPositive(),
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "report" }],
    [
      "monocart-reporter",
      {
        name: "Theta Base QA Automation Report",
        outputFile: "./report/index.html",
        customFieldsInComments: true,
        trend: "./report/index.json",
        tags: {
          smoke: {
            style: { background: "#6F9913" },
            description: "Part of the smoke test suite.",
          },
        },
        columns: defaultColumns => {
          // insert custom columns before a Duration column
          const durationColIdx = defaultColumns.findIndex(column => column.id === "duration");
          defaultColumns[durationColIdx].sortable = true; // make Duration column sortable
          defaultColumns.splice(
            durationColIdx,
            0,
            {
              id: "tc",
              name: "Test Case",
              searchable: true,
              formatter: (v, rowItem, columnItem) => {
                const key = v.replace("C", "");
                return `<a href="https://cchangelabs.testrail.io/index.php?/cases/view/${key}/" target="_blank">${v}</a>`;
              },
            },
            {
              id: "perfMs",
              name: "Perf Duration",
              searchable: false,
              sortable: true,
              formatter: (v, rowItem, columnItem) => {
                if (!v) return "";
                if (typeof v === "number") return `${(v / 1000).toFixed(2)} s`;
                return v;
              },
            },
            {
              id: "perfExpectedMs",
              name: "Perf Expected",
              searchable: false,
              sortable: true,
              formatter: (v, rowItem, columnItem) => {
                if (!v) return "";
                if (typeof v === "number") return `${(v / 1000).toFixed(2)} s`;
                return v;
              },
            },
          );
          defaultColumns.push({
            id: "description",
            name: "Description",
            searchable: false,
            markdown: true,
            detailed: true,
          });
        },
        mermaid: {
          scriptSrc: "https://cdn.jsdelivr.net/npm/mermaid@latest/dist/mermaid.min.js",
          // mermaid config: https://mermaid.js.org/config/schema-docs/config.html
          config: {
            startOnLoad: false,
          },
        },
      },
    ],
  ],
  metadata: {
    product: "My Product name",
    runningOnCi: isCI,
    env: env.get("TARGET_ENV").asString(),
    applicationUrl: env.get("BASE_URL").required().asString(),
  },
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  globalSetup: "./src/common/global-setup.ts",
  globalTeardown: "./src/common/global-teardown.ts",
  tsconfig: "./tsconfig.json",
  projects: [
    {
      name: "Functional Tests",
      use: { ...defaultUseOptions, ...devices["Desktop Chrome"] },
      metadata: {
        type: "Regression",
      },
    },
    {
      name: "Performance Tests",
      testDir: "./src/performance-tests",
      testMatch: "*spec.ts",
      teardown: "Performance Summary",
      use: { ...defaultUseOptions, ...devices["Desktop Chrome"] },
      repeatEach: env.get("PERF_NUM_REPEATS").default(5).asIntPositive(),
      metadata: {
        type: "Performance Tests",
      },
      retries: 0,
    },
    {
      name: "Performance Summary",
      testDir: "./src/performance-tests",
      testMatch: "*.summary.ts",
      use: { ...defaultUseOptions, ...devices["Desktop Chrome"] },
      metadata: {
        type: "Performance Tests",
      },
      retries: 0,
    },
  ],
  outputDir: "outputs/",
});
