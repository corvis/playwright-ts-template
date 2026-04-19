import { Locator, Page } from "playwright";
import { expect } from "@playwright/test";
import { step } from "@common/utils";
import { TestInfo } from "playwright/test";
import { Logger, getLogger } from "@common/logger";

export interface PageObjectOptions {
  loggerName?: string;
  stepPrefix?: string;
  testInfo?: TestInfo;
}

export abstract class BasePageObject {
  protected stepPrefix?: string;
  protected testInfo?: TestInfo;
  protected logger: Logger;

  protected constructor(
    protected readonly page: Page,
    options?: PageObjectOptions,
  ) {
    options = { loggerName: this.constructor.name, ...(options || {}) };
    this.stepPrefix = options.stepPrefix;
    this.testInfo = options.testInfo;
    this.logger = getLogger(options.loggerName || this.constructor.name, this.testInfo?.title || "");
  }

  @step("Verify button is clickable")
  async verifyButtonIsClickable(locator: Locator): Promise<boolean> {
    try {
      const element = locator.first();
      await expect(element).toBeVisible({ timeout: 15000 });
      await expect(element).toBeEnabled({ timeout: 15000 });
      return true;
    } catch {
      return false;
    }
  }
}
