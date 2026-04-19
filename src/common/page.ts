import { Page } from "playwright";
import { BasePageObject } from "@common/page-object";

/**
 * Represents a base page in the application.
 */
export abstract class BasePage extends BasePageObject {
  public pageUrl: string;

  /**
   * Constructs a new BasePage.
   * @param page - The Playwright page instance.
   * @param pageUrl - The URL of the page.
   */
  protected constructor(page: Page, pageUrl: string) {
    super(page);
    this.pageUrl = pageUrl;
  }

  /**
   * Factory method to create an instance of the exact derived class and navigate to it.
   * @param page - The Playwright page instance.
   * @param options - Optional configuration object.
   * @param options.pageUrl - Optional URL to override the default page URL.
   * @param options.params - Optional URL parameters to append to the page URL.
   * @returns A promise that resolves to an instance of the specific page class.
   * @example
   * const loginPage = await LoginPage.createAndNavigate(page);
   * const dashboardPage = await DashboardPage.createAndNavigate(page, { params: { tab: 'settings' } });
   * const customPage = await SomePage.createAndNavigate(page, { pageUrl: '/custom-path', params: { id: '123' } });
   */
  public static async createAndNavigate<T extends BasePage>(
    this: new (page: Page, ...args: any[]) => T,
    page: Page,
    options?: { pageUrl?: string; params?: Record<string, string> },
  ): Promise<T> {
    const instance = new this(page);

    // Use provided URL or fall back to instance's default pageUrl
    let url = options?.pageUrl ?? instance.pageUrl;

    // Build URL with query parameters if provided
    if (options?.params && Object.keys(options.params).length > 0) {
      const queryString = new URLSearchParams(options.params).toString();
      url = `${url}?${queryString}`;
    }

    // Navigate to the page
    await page.goto(url);
    await instance.waitForPageLoad();

    return instance;
  }

  /**
   * Opens the page using the provided URL.
   * @throws Error if the pageUrl is not set.
   */
  public async open(timeout?: number): Promise<void> {
    if (this.pageUrl) {
      await this.page.goto(this.pageUrl, { timeout: timeout });
      await this.waitForPageLoad();
    } else {
      throw new Error("pageUrl is not set for " + this.constructor.name);
    }
  }

  async waitForPageLoad(): Promise<void> {
    // This method should be overridden in the derived classes
  }
}
