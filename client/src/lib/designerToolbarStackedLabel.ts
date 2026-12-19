/**
 * Split a Designer toolbar label onto at most two lines so multi-word
 * controls stay narrow while every button keeps the same 48px height.
 *
 * "Multi-Unit" -> ["Multi", "Unit"]
 * "Auto-Design" -> ["Auto", "Design"]
 * "Edit window" -> ["Edit", "window"]
 * "Plan" -> ["Plan"]
 */
export function designerToolbarLabelLines(label: string): string[] {
  const trimmed = label.replace(/\s+/g, " ").trim();
  if (!trimmed) return [];

  const words = trimmed.split(/[\s-]+/).filter(Boolean);
  const tokens: string[] = [];
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index]!;
    if (word === "&" && index + 1 < words.length) {
      tokens.push(`& ${words[index + 1]}`);
      index += 1;
      continue;
    }
    tokens.push(word);
  }

  if (tokens.length <= 1) return [trimmed];
  if (tokens.length === 2) return tokens;

  const mid = Math.ceil(tokens.length / 2);
  return [tokens.slice(0, mid).join(" "), tokens.slice(mid).join(" ")];
}
