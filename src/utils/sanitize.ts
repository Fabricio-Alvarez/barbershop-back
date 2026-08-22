export function cleanText(value: string): string {
  return (
    value
      .replace(/[<>]/g, '')
      // Control characters never belong in names, phone numbers, or search text.
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u001F\u007F]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
  );
}
