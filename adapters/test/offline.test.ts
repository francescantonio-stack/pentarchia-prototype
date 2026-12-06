import { describe, expect, it } from "vitest";
import { OfflineProvider, adattatori } from "../src/index";

describe("adattatore offline", () => {
  it("fornisce i mazzi senza alcuna catena", async () => {
    const p = new OfflineProvider();
    const acc = await p.connetti();
    expect((await p.mazziDisponibili()).length).toBe(2);
    expect((await p.collezione(acc!.account)).length).toBe(80);
    expect(adattatori().map((a) => a.id)).toContain("offline");
  });
});
