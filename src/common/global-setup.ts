import { FullConfig } from "playwright/test";
import { generateRandomString } from "@common/utils";
import { v4 as uuidv4 } from "uuid";
import * as path from "node:path";

export default function globalSetup(config: FullConfig) {
  process.env._TR_TEST_RUN_SHORT_ID = generateRandomString(8);
  process.env._TR_TEST_RUN_UUID = uuidv4();
  process.env.GLOBAL_STATE_FILE =
    process.env.GLOBAL_STATE_FILE || path.join(path.dirname(config.configFile), "tmp", ".global-state.json");
  process.env.GLOBAL_STATE_MANAGER = process.env.GLOBAL_STATE_MANAGER || "none";
}
