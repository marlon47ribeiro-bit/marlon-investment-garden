import { describe, expect, it } from "vitest";
import { render } from "@react-email/render";
import { SignupEmail } from "@/lib/email-templates/signup";

describe("email parser dependency compatibility", () => {
  it("renders HTML and converts entities to plain text through the installed parsers", async () => {
    const email = <SignupEmail
      siteName="Example & Test"
      siteUrl="https://example.test"
      recipient="customer@example.test"
      confirmationUrl="https://example.test/confirm"
    />;
    const html = await render(email);
    const text = await render(email, { plainText: true });

    expect(html).toContain("Example &amp; Test");
    expect(text).toContain("Example & Test");
    expect(text).not.toContain("&amp;");
    expect(text).toContain("https://example.test/confirm");
  });
});