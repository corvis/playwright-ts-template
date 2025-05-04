import { Email, EmailClient, EmailClientConfig, EmailFilter, EmailMetadata, EmailParser } from "@common/emailMetadata";

export class MailpitEmailClient extends EmailClient {
  protected static readonly API_BASE_PATH = "/api";

  protected serverUrl: string;

  constructor(serverUrl: string) {
    super();
    this.serverUrl = serverUrl
      .replace(/\/1$/, "")
      .replace(/\/v1$/, "")
      .replace(/\/api$/, "");
    this.serverUrl += MailpitEmailClient.API_BASE_PATH;
  }

  static fromConfig(config: EmailClientConfig): EmailClient {
    return new MailpitEmailClient(config.serverUrl);
  }

  public async findEmails(filter?: EmailFilter, skip: number = 0, limit: number = 50): Promise<EmailMetadata[]> {
    const searchParams = new URLSearchParams();
    searchParams.append("start", skip.toString());
    searchParams.append("limit", limit.toString());

    if (filter) {
      const queryParts: string[] = [];

      if (filter.id) {
        queryParts.push(`id:${filter.id}`);
      }
      if (filter.subjectContains) {
        queryParts.push(`subject:"${filter.subjectContains}"`);
      }
      if (filter.sender) {
        queryParts.push(`from:"${filter.sender}"`);
      }
      if (filter.recipient) {
        queryParts.push(`to:"${filter.recipient}"`);
      }
      if (filter.cc) {
        queryParts.push(`cc:"${filter.cc}"`);
      }
      if (filter.bcc) {
        queryParts.push(`bcc:"${filter.bcc}"`);
      }
      if (filter.sinceDate) {
        queryParts.push(`after:${filter.sinceDate.toISOString().split("T")[0]}`);
      }
      if (filter.untilDate) {
        queryParts.push(`before:${filter.untilDate.toISOString().split("T")[0]}`);
      }

      if (queryParts.length > 0) {
        searchParams.append("query", queryParts.join(" "));
      }
    }
    let response: Response;
    if (searchParams.get("query")) {
      searchParams.append("tz", "UTC");
      response = await this.apiCall(`/v1/search?${searchParams.toString()}`);
    } else {
      response = await this.apiCall(`/v1/messages?${searchParams.toString()}`);
    }
    const data = await response.json();

    return data.messages.map((msg: any) => this.mapMailpitMessageToEmail(msg));
  }

  public async getEmailById(id: string, withAttachments: boolean = false): Promise<Email | null> {
    const response = await this.apiCall(`/v1/message/${id}`);
    if (response.status === 404) {
      return null;
    }
    const msg = await response.json();
    let rawAttachments = [];
    if (msg && msg.Attachments) {
      for (const attachmentMeta of msg.Attachments) {
        const attachmentResponse = await this.apiCall(`/v1/message/${id}/part/${attachmentMeta.PartID}`);
        if (attachmentResponse.status === 200) {
          rawAttachments.push(await attachmentResponse.json());
        }
      }
    }
    return this.mapMailpitMessageToEmailWithDetails(msg, rawAttachments);
  }

  public async waitAndParseEmail<T>(
    parser: EmailParser<T>,
    filter?: EmailFilter,
    maxWaitTimeMs: number = EmailClient.DEFAULT_WAIT_TIME,
  ): Promise<T | null> {
    const startTime = Date.now();
    const checkInterval = 1000; // Check every second
    const batchSize = 20; // Process emails in batches

    while (Date.now() - startTime < maxWaitTimeMs) {
      const emails = await this.findEmails(filter, 0, batchSize);

      for (const email of emails) {
        const parsed = parser.parseEmail(email);
        if (parsed !== null) {
          return parsed;
        }
      }

      // If we got fewer emails than batch size, we've reached the end
      if (emails.length < batchSize) {
        await new Promise(resolve => setTimeout(resolve, checkInterval));
      }
    }

    return null;
  }

  public async waitForEmail(
    filter: EmailFilter,
    maxWaitTimeMs: number = EmailClient.DEFAULT_WAIT_TIME,
  ): Promise<EmailMetadata | null> {
    const startTime = Date.now();
    const checkInterval = 1000; // Check every second

    while (Date.now() - startTime < maxWaitTimeMs) {
      const emails = await this.findEmails(filter);

      if (emails.length > 0) {
        return emails[0];
      }

      await new Promise(resolve => setTimeout(resolve, checkInterval));
    }

    return null;
  }

  protected async apiCall(path: string, method: string = "GET", body?: any): Promise<Response> {
    if (!path.startsWith("/")) {
      path = "/" + path;
    }
    const response = await fetch(`${this.serverUrl}${path}`, {
      method: method,
      body: body ? JSON.stringify(body) : undefined,
      headers: { "Content-Type": "application/json" },
      credentials: "omit",
      signal: AbortSignal.timeout(5000),
    });
    // body = await response.text();
    if (!response.ok && response.status !== 404) {
      throw new Error(`API call failed: ${response.status} ${response.statusText}`);
    }

    return response;
  }

  protected mapMailpitMessageToEmail(msg: any): EmailMetadata {
    return {
      id: msg.MessageID,
      subject: msg.Subject,
      sender: msg.From.Address,
      to: msg.To.map((to: any) => to.Address),
      from: msg.From.Address,
      cc: msg.Cc?.map((cc: any) => cc.Address) || [],
      bcc: msg.Bcc?.map((bcc: any) => bcc.Address) || [],
      timestamp: new Date(msg.Created),
      hasAttachments: msg.Attachments > 0,
      isRead: msg.Read,
    };
  }

  protected mapMailpitMessageToEmailWithDetails(msg: any, attachments: any[]): Email {
    const baseEmail = this.mapMailpitMessageToEmail(msg);
    return {
      ...baseEmail,
      body: msg.Text,
      attachments:
        msg.Attachments?.map((att: any) => ({
          name: att.Filename,
          size: att.Size,
          mimeType: att.ContentType,
        })) || [],
    };
  }
}
