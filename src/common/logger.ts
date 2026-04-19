import * as env from "env-var";

const loggers: Record<string, Logger> = {};
const DEFAULT_LOGGER_NAME = "_ROOT_";

export function getLogger(name?: string, testName: string = ""): Logger {
  const loggerName = name ?? DEFAULT_LOGGER_NAME;
  const cacheKey = loggerName + "@@" + testName;
  if (!loggers[cacheKey]) {
    loggers[cacheKey] = new Logger(loggerName, testName);
  }
  return loggers[cacheKey];
}

export class Logger {
  private readonly name: string;
  private readonly testName: string;
  public readonly includeTestName: boolean = env.get("LOGGER_INCLUDE_TEST_NAME").default("false").asBool();

  constructor(name?: string, testName: string = "") {
    this.name = name ?? DEFAULT_LOGGER_NAME;
    this.testName = testName;
  }

  public static getLogger(name?: string): Logger {
    return getLogger(name);
  }

  private get displayLoggerName(): string {
    if (this.testName && this.includeTestName) {
      return `[${this.name} - ${this.testName}]: `;
    }
    return `[${this.name}]: `;
  }

  public log(...messages: unknown[]): void {
    console.log(this.displayLoggerName, ...messages);
  }

  public info(...messages: unknown[]): void {
    console.log(this.displayLoggerName, ...messages);
  }

  public debug(...messages: unknown[]): void {
    console.debug(this.displayLoggerName, ...messages);
  }

  public skipLine(): void {
    this.debug("-------------------------------------");
  }

  public warning(...messages: unknown[]): void {
    console.warn(this.displayLoggerName, ...messages);
  }

  public error(...messages: unknown[]): void {
    console.error(this.displayLoggerName, ...messages);
  }
}
