import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import * as path from "node:path";

export abstract class GlobalStateManager {
  /**
   * Read a value from the global state. Return null if the value is not found.
   * @param name
   * @param defaultVal
   * @param forceReload
   */
  abstract get<T>(name: string, defaultVal?: T | null, forceReload?: boolean): Promise<T | null>;

  /**
   * Set a value in the global state.
   * @param name
   * @param value
   */
  abstract set<T>(name: string, value: T | null): Promise<void>;

  /**
   * Clear the global state.
   *
   */
  abstract clear(): Promise<void>;
}

export class InMemoryGlobalStateManager extends GlobalStateManager {
  private state: Record<string, unknown> = {};

  constructor(state?: Record<string, unknown> | null) {
    super();
    if (state) {
      this.state = state;
    }
  }

  async get<T>(name: string, defaultVal?: T | null, forceReload: boolean = false): Promise<T | null> {
    return (this.state[name] as T) ?? (defaultVal || null);
  }

  async set<T>(name: string, value: T | null): Promise<void> {
    this.state[name] = value;
  }

  async clear(): Promise<void> {
    this.state = {};
  }

  getState(): Record<string, unknown> {
    return this.state;
  }
}

export class NoopGlobalStateManager extends GlobalStateManager {
  async get<T>(name: string, defaultVal?: T | null, forceReload: boolean = false): Promise<T | null> {
    return defaultVal || null;
  }

  async set<T>(name: string, value: T | null): Promise<void> {
    return;
  }

  async clear(): Promise<void> {
    return;
  }
}

export class FileGlobalStateManager extends GlobalStateManager {
  private readonly filePath: string;
  private inMemoryStorage: InMemoryGlobalStateManager;

  constructor(filePath: string) {
    super();
    this.filePath = filePath;
    this.forceReload();
  }

  forceReload(): void {
    this.ensureFile();
    this.inMemoryStorage = new InMemoryGlobalStateManager(JSON.parse(readFileSync(this.filePath, "utf-8")));
  }

  persist(): void {
    this.ensureFile();
    writeFileSync(this.filePath, JSON.stringify(this.inMemoryStorage.getState(), null, 2));
  }

  async clear(): Promise<void> {
    this.inMemoryStorage = new InMemoryGlobalStateManager();
    this.persist();
    return null;
  }

  async get<T>(name: string, defaultVal?: T | null, forceReload: boolean = false): Promise<T | null> {
    if (forceReload) {
      this.forceReload();
    }
    return await this.inMemoryStorage.get(name, defaultVal);
  }

  async set<T>(name: string, value: T | null): Promise<void> {
    await this.inMemoryStorage.set(name, value);
    this.persist();
  }

  private ensureFile(): void {
    if (!existsSync(this.filePath)) {
      mkdirSync(path.dirname(this.filePath), { recursive: true });
      writeFileSync(this.filePath, "{}");
    }
  }
}
