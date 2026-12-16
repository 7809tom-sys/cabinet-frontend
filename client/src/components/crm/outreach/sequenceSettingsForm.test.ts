import { describe, expect, it } from "vitest";
import {
  formFromSequenceConfig,
  sequenceSettingsInput,
  sequenceSettingsProblem,
} from "./sequenceSettingsForm";

describe("sequence settings form", () => {
  it("defaults the cadence off and the daily cap to 30", () => {
    const form = formFromSequenceConfig(null);
    expect(form.cadenceEnabled).toBe(false);
    expect(form.cadenceDailyCap).toBe("30");
    expect(sequenceSettingsInput(form)).toEqual({
      cabinetdealzLine: null,
      demoLink: null,
      cadenceEnabled: false,
      cadenceDailyCap: 30,
    });
  });

  it("keeps a saved off switch off and blanks empty text", () => {
    const input = sequenceSettingsInput(formFromSequenceConfig({
      cabinetdealzLine: "  ",
      demoLink: "",
      cadenceEnabled: false,
      cadenceDailyCap: 30,
    }));
    expect(input).toEqual({
      cabinetdealzLine: null,
      demoLink: null,
      cadenceEnabled: false,
      cadenceDailyCap: 30,
    });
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

  it("sends the phone line and demo link only when they are filled in", () => {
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
