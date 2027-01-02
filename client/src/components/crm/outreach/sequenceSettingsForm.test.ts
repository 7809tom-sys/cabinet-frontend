import { describe, expect, it } from "vitest";
import {
  DEFAULT_CONTACT_LINE,
  formFromSequenceConfig,
  sequenceSettingsInput,
  sequenceSettingsProblem,
} from "./sequenceSettingsForm";

describe("sequence settings form", () => {
  it("defaults the cadence off, the daily cap to 30, and the contact line to the sales address", () => {
    const form = formFromSequenceConfig(null);
    expect(form.cadenceEnabled).toBe(false);
    expect(form.cadenceDailyCap).toBe("30");
    expect(form.cabinetdealzLine).toBe(DEFAULT_CONTACT_LINE);
    expect(sequenceSettingsInput(form)).toEqual({
      cabinetdealzLine: "sales@oldguyscabinetry.com",
      demoLink: null,
      cadenceEnabled: false,
      cadenceDailyCap: 30,
    });
  });

  it("stores the sales address when the saved contact line is empty, and still blanks an empty demo link", () => {
    const missing = formFromSequenceConfig({});
    expect(missing.cabinetdealzLine).toBe("sales@oldguyscabinetry.com");
    const input = sequenceSettingsInput(formFromSequenceConfig({
      cabinetdealzLine: "  ",
      demoLink: "",
      cadenceEnabled: false,
      cadenceDailyCap: 30,
    }));
    expect(input).toEqual({
      cabinetdealzLine: "sales@oldguyscabinetry.com",
      demoLink: null,
      cadenceEnabled: false,
      cadenceDailyCap: 30,
    });
    expect(sequenceSettingsInput({
      cabinetdealzLine: "",
      demoLink: "",
      cadenceEnabled: false,
      cadenceDailyCap: "30",
    })?.cabinetdealzLine).toBe("sales@oldguyscabinetry.com");
  });

  it("keeps a saved email or phone ahead of the default", () => {
    expect(formFromSequenceConfig({ cabinetdealzLine: "(941) 555-0100" }).cabinetdealzLine).toBe("(941) 555-0100");
    expect(formFromSequenceConfig({ cabinetdealzLine: " hello@cabinetdealz.com " }).cabinetdealzLine).toBe("hello@cabinetdealz.com");
    expect(sequenceSettingsProblem({ ...formFromSequenceConfig(null), cabinetdealzLine: "sales@oldguyscabinetry.com" })).toBeNull();
    expect(sequenceSettingsProblem({ ...formFromSequenceConfig(null), cabinetdealzLine: "(941) 555-0100" })).toBeNull();
    const input = sequenceSettingsInput(formFromSequenceConfig({ cabinetdealzLine: "owner@shop.example", cadenceDailyCap: 30 }));
    expect(input?.cabinetdealzLine).toBe("owner@shop.example");
  });

  it("loads a saved on switch without inventing one from a missing flag", () => {
    expect(formFromSequenceConfig({ cadenceEnabled: true, cadenceDailyCap: 40 }).cadenceEnabled).toBe(true);
    expect(formFromSequenceConfig({ cadenceEnabled: 1, cadenceDailyCap: 25 }).cadenceEnabled).toBe(true);
    expect(formFromSequenceConfig({}).cadenceEnabled).toBe(false);
    expect(formFromSequenceConfig({ cadenceDailyCap: 40 }).cadenceDailyCap).toBe("40");
  });

  it("rejects a daily cap outside 20 to 50 and over-long fields", () => {
    expect(sequenceSettingsProblem({ ...formFromSequenceConfig(null), cadenceDailyCap: "19" })).toMatch(/20 to 50/);
    expect(sequenceSettingsProblem({ ...formFromSequenceConfig(null), cadenceDailyCap: "51" })).toMatch(/20 to 50/);
    expect(sequenceSettingsProblem({ ...formFromSequenceConfig(null), cadenceDailyCap: "30.5" })).toMatch(/whole number/);
    expect(sequenceSettingsProblem({ ...formFromSequenceConfig(null), cadenceDailyCap: "" })).toMatch(/whole number/);
    expect(sequenceSettingsInput({ ...formFromSequenceConfig(null), cadenceDailyCap: "10" })).toBeNull();
    expect(sequenceSettingsProblem({ ...formFromSequenceConfig(null), cabinetdealzLine: "x".repeat(65) })).toMatch(/64/);
    expect(sequenceSettingsProblem({ ...formFromSequenceConfig(null), demoLink: "x".repeat(513) })).toMatch(/512/);
  });

  it("sends a saved phone and the demo link when they are filled in", () => {
    const input = sequenceSettingsInput({
      cabinetdealzLine: " (941) 555-0100 ",
      demoLink: " https://cabinetdealz.com/demo ",
      cadenceEnabled: false,
      cadenceDailyCap: "30",
    });
    expect(input).toEqual({
      cabinetdealzLine: "(941) 555-0100",
      demoLink: "https://cabinetdealz.com/demo",
      cadenceEnabled: false,
      cadenceDailyCap: 30,
    });
  });
});
