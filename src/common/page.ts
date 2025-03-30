import { Page } from "playwright";

/**
 * Represents a base page in the application.
 */
export abstract class BasePage {
  public page: Page;
  public pageUrl: string;

  /**
   * Constructs a new BasePage.
   * @param page - The Playwright page instance.
   * @param pageUrl - The URL of the page.
   */
  protected constructor(page: Page, pageUrl: string) {
    this.page = page;
    this.pageUrl = pageUrl;
  }

  /**
   * Opens the page using the provided URL.
   * @throws Error if the pageUrl is not set.
   */
  public async open(): Promise<void> {
    if (this.pageUrl) {
      await this.page.goto(this.pageUrl);
      await this.waitForPageLoad();
    } else {
      throw new Error("pageUrl is not set for " + this.constructor.name);
    }
  }

  async waitForPageLoad(): Promise<void> {
    // This method should be overridden in the derived classes
  }
}
