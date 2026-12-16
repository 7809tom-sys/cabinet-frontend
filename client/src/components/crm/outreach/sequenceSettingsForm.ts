import { CADENCE_CAP, normalizeCadenceCap } from "@shared/crmSequenceDates";

export type SequenceSettingsForm = {
  cabinetdealzLine: string;
  demoLink: string;
  cadenceEnabled: boolean;
  /** Raw input so a half-typed value can be validated instead of clamped. */
  cadenceDailyCap: string;
};

export type SequenceSettingsInput = {
  cabinetdealzLine: string | null;
  demoLink: string | null;
  cadenceEnabled: boolean;
  cadenceDailyCap: number;
};

export const EMPTY_SEQUENCE_SETTINGS_FORM: SequenceSettingsForm = {
  cabinetdealzLine: "",
  demoLink: "",
  cadenceEnabled: false,
  cadenceDailyCap: String(CADENCE_CAP.default),
};

type ConfigLike = {
  cabinetdealzLine?: string | null;
  demoLink?: string | null;
  cadenceEnabled?: boolean | number | null;
  cadenceDailyCap?: number | null;
};

/** Saved on only when the server says so. A missing flag stays off. */
export function savedCadenceEnabled(value: boolean | number | null | undefined): boolean {
  return value === true || value === 1;
}

export function formFromSequenceConfig(config: ConfigLike | null | undefined): SequenceSettingsForm {
  if (!config) return { ...EMPTY_SEQUENCE_SETTINGS_FORM };
  const cap = config.cadenceDailyCap;
  const capText = cap == null ? String(CADENCE_CAP.default) : String(normalizeCadenceCap(cap));
  return {
    cabinetdealzLine: config.cabinetdealzLine ?? "",
    demoLink: config.demoLink ?? "",
    cadenceEnabled: savedCadenceEnabled(config.cadenceEnabled),
    cadenceDailyCap: capText,
  };
}

export function sequenceSettingsProblem(form: SequenceSettingsForm): string | null {
  if (form.cabinetdealzLine.trim().length > 64) return "Cabinetdealz phone line must be 64 characters or fewer.";
  if (form.demoLink.trim().length > 512) return "Demo link must be 512 characters or fewer.";
  const capText = form.cadenceDailyCap.trim();
  if (!/^\d+$/.test(capText)) return `Daily send cap must be a whole number from ${CADENCE_CAP.min} to ${CADENCE_CAP.max}.`;
  const cap = Number(capText);
  if (cap < CADENCE_CAP.min || cap > CADENCE_CAP.max) {
    return `Daily send cap must be a whole number from ${CADENCE_CAP.min} to ${CADENCE_CAP.max}.`;
  }
  return null;
}

/** Null when the form is not valid. Never invents a phone line, a link, or an on switch. */
export function sequenceSettingsInput(form: SequenceSettingsForm): SequenceSettingsInput | null {
  if (sequenceSettingsProblem(form)) return null;
  return {
    cabinetdealzLine: form.cabinetdealzLine.trim() || null,
    demoLink: form.demoLink.trim() || null,
    cadenceEnabled: form.cadenceEnabled === true,
    cadenceDailyCap: Number(form.cadenceDailyCap.trim()),
  };
}
