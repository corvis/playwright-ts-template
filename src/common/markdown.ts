export class MarkdownSection {
  public title?: string;
  public content: string = "";
  public level: number = 1;

  public constructor(title?: string, content: string = "", level: number = 1) {
    this.title = title;
    this.content = content;
    this.level = this.normalizeLevel(level);
  }

  /**
   * Normalize level to a valid Markdown heading level (1-6).
   * Clamps the value to the range [1, 6] and coerces to an integer.
   *
   * @param level The level to normalize
   * @returns A valid heading level between 1 and 6
   */
  private normalizeLevel(level: number): number {
    // Coerce to integer and clamp to valid range [1, 6]
    const normalized = Math.floor(level);
    return Math.max(1, Math.min(6, normalized));
  }

  private static sanitizeTableCell(cell: unknown): string {
    const cellStr = String(cell ?? "");
    // Escape pipe characters and normalize newlines/tabs to spaces
    return cellStr
      .replace(/\|/g, "\\|")
      .replace(/[\n\r\t]+/g, " ")
      .trim();
  }

  public static createTableSection(rows: unknown[][], headers?: string[], title?: string, level = 1): MarkdownSection {
    if (rows.length === 0) {
      return new MarkdownSection(title, "", level);
    }

    let tableContent = "";

    // Add headers if provided
    if (headers && headers.length > 0) {
      const sanitizedHeaders = headers.map(h => this.sanitizeTableCell(h));
      tableContent += `| ${sanitizedHeaders.join(" | ")} |\n`;
      tableContent += `| ${sanitizedHeaders.map(() => "---").join(" | ")} |\n`;
    }

    // Add rows
    for (const row of rows) {
      const stringRow = row.map(cell => this.sanitizeTableCell(cell));
      tableContent += `| ${stringRow.join(" | ")} |\n`;
    }

    return new MarkdownSection(title, tableContent.trim(), level);
  }

  public build(): string {
    const heading = this.title ? `${"#".repeat(this.level)} ${this.title}\n\n` : "";
    return `${heading}${this.content}`;
  }
}

export class MarkdownBuilder {
  public sections: MarkdownSection[] = [];

  public addContent(content: string): MarkdownBuilder {
    this.addSection(undefined, content);
    return this;
  }

  public add(section: MarkdownSection): MarkdownBuilder {
    this.sections.push(section);
    return this;
  }

  public addSection(title?: string, content: string = "", level = 1): MarkdownSection {
    const section = new MarkdownSection(title, content, level);
    this.add(section);
    return section;
  }

  public createTable(rows: unknown[][], headers?: string[]): string {
    return MarkdownSection.createTableSection(rows, headers).content;
  }

  public addTable(rows: unknown[][], headers?: string[], title?: string, level = 1): MarkdownBuilder {
    if (rows.length === 0) {
      return this;
    }

    const section = MarkdownSection.createTableSection(rows, headers, title, level);
    return this.add(section);
  }

  public createImage(url: string, title?: string, altText: string = ""): string {
    return `![${altText}](${url}${title ? ` "${title}"` : ""})`;
  }

  public addImage(url: string, title?: string, altText: string = ""): MarkdownBuilder {
    return this.addContent(this.createImage(url, title, altText));
  }

  get lastSection(): MarkdownSection | undefined {
    return this.sections.length > 0 ? this.sections[this.sections.length - 1] : undefined;
  }

  public build(): string {
    return this.sections.map(section => section.build()).join("\n\n");
  }
}
