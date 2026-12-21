// Feature flag for the Auto Design subscription + phone gate.
// Default OFF: the gate ships dark. Turn it on per environment with
// VITE_AUTO_DESIGN_SUBSCRIPTION_GATE=on (also accepts 1/true/yes) once the
// backend procedures listed in docs/auto-design-subscription-gate.md exist.
// There is no other feature-flag system in this repo; VITE_* env is the pattern.

const TRUE_VALUES = new Set(["1", "true", "on", "yes"]);

export function parseAutoDesignGateFlag(raw: unknown): boolean {
  return typeof raw === "string" && TRUE_VALUES.has(raw.trim().toLowerCase());
}

export function autoDesignSubscriptionGateEnabled(): boolean {
  return parseAutoDesignGateFlag(import.meta.env.VITE_AUTO_DESIGN_SUBSCRIPTION_GATE);
}
