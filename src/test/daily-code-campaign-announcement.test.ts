import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const component = readFileSync("src/components/DailyCodeCampaignAnnouncement.tsx", "utf8");

describe("daily code one-day campaign announcement", () => {
  it("explains the three-code exception, schedule, and return to one per day", () => {
    expect(component).toContain("dois dias em que os códigos não foram publicados");
    expect(component).toContain("às 12h e às 15h");
    expect(component).toContain("A partir de amanhã, volta a ser publicado um código por dia.");
    expect(component).toContain('"2026-12-01"');
  });

  it("automatically hides the announcement after the campaign date in Brasília", () => {
    expect(component).toContain("America/Sao_Paulo");
    expect(component).toContain("saoPauloDate(now) !== CAMPAIGN_DATE");
    expect(component).toContain("30_000");
  });
});
