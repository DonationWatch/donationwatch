export type Messages = { [key: string]: string | Messages };

export function flattenMessages(
  messages: Messages,
  prefix = "",
): Array<[key: string, value: string]> {
  return Object.entries(messages).flatMap(([name, value]) => {
    const key = prefix ? `${prefix}.${name}` : name;
    return typeof value === "string"
      ? [[key, value]]
      : flattenMessages(value, key);
  });
}
