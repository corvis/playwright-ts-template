import { test } from "playwright/test";
import * as Mustache from "mustache";
import * as moment from "moment";
import * as env from "env-var";
import { Class } from "@common/types";

const loggerLogSteps = env.get("LOGGER_LOG_STEPS").default("false").asBool();

/**
 * Decorator function to wrap a method in a Playwright test step.
 * @param stepName - The name of the step (optional). Step name can be a template string in this case function arguments
 * will be available in context by index. E.g. {{0}}, {{1}}, etc. If argument is an object, its properties can be accessed
 * by name. E.g. {{0.name}} - property name of the first argument.
 * @returns A decorator function.
 */
export function step(stepName?: string) {
  return function (target: Function, context: ClassMethodDecoratorContext) {
    return function replacementMethod(...args: any): any {
      let finalStepName = stepName;
      if (stepName) {
        const params = Object.assign({}, args);
        params.this = this;
        finalStepName = renderTemplate(stepName, params);
      }
      let name = (finalStepName || this.constructor.name + "." + (context.name as string)).trim();
      const stepPrefix = this?.stepLoggerPrefix || this?.stepPrefix;
      if (name && stepPrefix) {
        name = `[${stepPrefix}] ${name}`;
      }
      if (this?.logger && this?.logger?.log && loggerLogSteps) {
        this?.logger.log(`Step: ${name}`);
      }
      return test.step(name, async () => {
        return await target.call(this, ...args);
      });
    };
  };
}

/**
 * Generates a random string of the specified length.
 * @param length - The length of the random string.
 * @returns A random string.
 */
export function generateRandomString(length: number): string {
  const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  const charactersLength = characters.length;
  for (let i = 0; i < length; i++) {
    result += characters.charAt(Math.floor(Math.random() * charactersLength));
  }
  return result;
}

/**
 * Renders a Mustache template with the provided data.
 * @param template - The Mustache template.
 * @param data - The data to render the template with.
 * @returns The rendered template.
 */
export function renderTemplate(template: string, data: object): string {
  return Mustache.render(template, data);
}

/**
 * Ensures the input is a Date object.
 * @param date - The input date, either as a Date object or a string.
 * @param format - The format to parse the date string (optional). If not provided, ISO format will be used.
 * @returns A Date object.
 */
export function ensureDate(date: Date | string, format?: string): Date {
  if (date instanceof Date) {
    return date;
  } else {
    return format ? moment(date, format).toDate() : new Date(date);
  }
}

/**
 * Loads a class from a module using its qualified path.
 * @param path - The qualified path to the class, e.g. "./path/to/module.ClassName".
 */
export async function getClassByPath<T>(path: string): Promise<Class<T>> {
  const lastDot = path.lastIndexOf(".");
  if (lastDot === -1) {
    throw new Error(`Invalid qualified path "${path}". Expected format: "./path/to/module.ClassName"`);
  }
  const modulePath = path.slice(0, lastDot);
  const className = path.slice(lastDot + 1);
  try {
    const module = await require(modulePath);
    const ServiceClass = module[className];
    if (!ServiceClass) {
      throw new Error(`Class "${className}" not found in module "${modulePath}".`);
    }
    return ServiceClass;
  } catch (err) {
    throw new Error(`Failed to load service "${path}": ${(err as Error).message}`);
  }
}
