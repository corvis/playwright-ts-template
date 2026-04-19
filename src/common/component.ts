import { Locator, Page } from "playwright";
import { BasePageObject, PageObjectOptions } from "@common/page-object";

/**
 * Represents a base component in the application.
 */
export abstract class BaseComponent extends BasePageObject {
  protected readonly root: Locator;

  /**
   * Represents a base component in the application.
   */
  public constructor(componentRoot: Locator, page: Page, options?: PageObjectOptions) {
    super(page, options);
    this.root = componentRoot;
  }

  /**
   * Returns the root locator of the component, which can be used to perform actions or assertions on the entire component.
   */
  get container(): Locator {
    return this.root;
  }
}
