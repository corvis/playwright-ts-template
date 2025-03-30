import { test as base, mergeTests } from "@playwright/test";
import * as env from "env-var";
import { UserManager } from "@common/user-management";
import { AuthPage } from "../pages/auth";
import {
  FileGlobalStateManager,
  GlobalStateManager,
  InMemoryGlobalStateManager,
  NoopGlobalStateManager,
} from "@common/global-state";

/**
 * Interface representing environment information.
 */
interface EnvInfo {
  name: string;
  testRunId: string;
  testRunIdShort: string;
}

/**
 * Type representing a fixture that is aware of the environment.
 */
type EnvironmentAwareFixture = {
  envInfo: EnvInfo;
};

/**
 * Type representing a fixture that is aware of the user manager.
 */
type UserManagerAwareFixture = {
  userManager: UserManager;
};

type GlobalstateAwareFixture = {
  globalStateManager: GlobalStateManager;
};

/**
 * Extends the base test with environment information.
 */
export const envAwareTest = base.extend<EnvironmentAwareFixture>({
  envInfo: async ({}, use) => {
    const e = {
      name: env.get("TARGET_ENV").required().asString(),
      testRunIdShort: env.get("_TR_TEST_RUN_SHORT_ID").required().asString(),
      testRunId: env.get("_TR_TEST_RUN_UUID").required().asString(),
    } as EnvInfo;
    await use(e);
  },
});

export const globalStateManagerAwareTest = envAwareTest.extend<GlobalstateAwareFixture>({
  globalStateManager: async ({}, use) => {
    let gsm: GlobalStateManager = new NoopGlobalStateManager();
    if (process.env.GLOBAL_STATE_MANAGER === "file") {
      gsm = new FileGlobalStateManager(process.env.GLOBAL_STATE_FILE || ".global-state.json");
    } else if (process.env.GLOBAL_STATE_MANAGER === "memory") {
      gsm = new InMemoryGlobalStateManager();
    } else if (process.env.GLOBAL_STATE_MANAGER === "none" || process.env.GLOBAL_STATE_MANAGER === "noop") {
      gsm = new NoopGlobalStateManager();
    } else {
      throw new Error(
        `Invalid global state manager: ${process.env.GLOBAL_STATE_MANAGER}. Valid values are: file, memory, none`,
      );
    }
    await use(gsm);
  },
});

/**
 * Extends the environment-aware test with user manager information.
 */
export const userManagerAwareTest = globalStateManagerAwareTest.extend<UserManagerAwareFixture>({
  userManager: async ({ page, envInfo, globalStateManager }, use) => {
    const authPage = new AuthPage(page);
    const um = new UserManager(page, authPage, envInfo.name, globalStateManager);
    await use(um);
  },
});

export const test = mergeTests(userManagerAwareTest);
