import { getClassByPath } from "@common/utils";
import { Class } from "@common/types";

/**
 * Interface representing email attachment.
 */
export interface EmailAttachment {
  name: string;
  size: number;
  mimeType: string;
  data?: Int8Array;
}

/**
 * Interface representing an email with basic information.
 */
export interface EmailMetadata {
  id: string;
  subject: string;
  sender: string;
  to: string[];
  from: string;
  cc: string[];
  bcc: string[];
  timestamp: Date;
  hasAttachments: boolean;
  isRead?: boolean;
}

/**
 * Interface representing an email with full details including attachments.
 */
export interface Email extends EmailMetadata {
  attachments: EmailAttachment[];
  body: string;
}

/**
 * Interface representing an email filter.
 */
export interface EmailFilter {
  id?: string;
  sinceDate?: Date;
  untilDate?: Date;
  subjectContains?: string;
  sender?: string;
  recipient?: string;
  cc?: string;
  bcc?: string;
}

/**
 * Abstract class representing an email parser.
 * This class is used to parse email content into a specific data structure. It must be implemented for each email type.
 */
export abstract class EmailParser<T> {
  /**
   * Parses the email content and returns a specific data structure.
   * Returns parsed object if given email matches expected format, otherwise returns null.
   * @param email - The email to be parsed.
   */
  abstract parseEmail(email: EmailMetadata): T | null;
}

/**
 * Interface representing an email client configuration.
 */
export interface EmailClientConfig {
  provider: string;
  serverUrl: string;
  username?: string;
  password?: string;
  apikey?: string;
}

/**
 * Abstract class representing an email client.
 */
export abstract class EmailClient {
  protected static readonly DEFAULT_WAIT_TIME = 30000; // 30 seconds

  /**
   * Finds emails based on the provided filter.
   * @param filter - The filter to apply when searching for emails, see EmailFilter.
   * @param skip - The number of emails to skip (for pagination).
   * @param limit - The maximum number of emails to return.
   */
  abstract findEmails(filter?: EmailFilter, skip?: number, limit?: number): Promise<EmailMetadata[]>;

  /**
   * Gets a full email object with all details including attachments by its ID.
   * @param id - The ID of the email to retrieve.
   * @param withAttachments - Whether to include attachments in the response.
   * @returns The email with full details or null if not found.
   */
  abstract getEmailById(id: string, withAttachments?: boolean): Promise<Email | null>;

  /**
   * Waits for an email to arrive that matches the provided filter.
   * @param filter - The filter to apply when searching for emails, see EmailFilter.
   * @param maxWaitTimeMs - The maximum time to wait for the email to arrive, in milliseconds.
   */
  abstract waitForEmail(filter: EmailFilter, maxWaitTimeMs: number): Promise<EmailMetadata | null>;

  /**
   * Reads emails from the inbox and parses them using the provided parser.
   * Completes when the email is found (parser returns result) or the timeout is reached.
   * @param parser - The parser to use for parsing the email, see EmailParser.
   * @param filter - The filter to apply when searching for emails, see EmailFilter.
   * @param maxWaitTimeMs - The maximum time to wait for the email to arrive, in milliseconds.
   */
  abstract waitAndParseEmail<T>(
    parser: EmailParser<T>,
    filter?: EmailFilter,
    maxWaitTimeMs?: number,
  ): Promise<T | null>;

  static fromConfig(config: EmailClientConfig): EmailClient {
    throw new Error("fromConfig method must be implemented");
  }
}

type TEmailClient = typeof EmailClient;

export class AlwaysFailEmailClient extends EmailClient {
  async findEmails(filter?: EmailFilter, skip?: number, limit?: number): Promise<EmailMetadata[]> {
    throw new Error("Email client is not configured");
  }

  async getEmailById(id: string, withAttachments: boolean = false): Promise<Email | null> {
    throw new Error("Email client is not configured");
  }

  async waitAndParseEmail<T>(parser: EmailParser<T>, filter?: EmailFilter, maxWaitTimeMs?: number): Promise<T | null> {
    throw new Error("Email client is not configured");
  }

  async waitForEmail(filter: EmailFilter, maxWaitTimeMs: number): Promise<EmailMetadata | null> {
    throw new Error("Email client is not configured");
  }

  static fromConfig(config: EmailClientConfig): EmailClient {
    return new AlwaysFailEmailClient();
  }
}

export class EmailClientFactory {
  static async createEmailClient(config: EmailClientConfig): Promise<EmailClient> {
    if (!config?.provider) {
      return new AlwaysFailEmailClient();
    }
    // @ts-ignore
    const clientClass: TEmailClient = await getClassByPath<EmailClient>(config.provider);
    return clientClass.fromConfig(config);
  }
}
