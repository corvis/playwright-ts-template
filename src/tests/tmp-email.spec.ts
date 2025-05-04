import { test } from "@common/base";

test.describe("Email Client Demo", async () => {
  test("Get recent 5 emails", async ({ emailClient }) => {
    const emails = await emailClient.findEmails(null, 0, 5);
    console.log("Recent 5 emails:", emails);
  });
});
