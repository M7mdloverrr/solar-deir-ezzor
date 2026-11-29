export function translateLabel(t: (k: string) => string, key: string) {
  const v = t(`spec.${key}`);
  return v === `spec.${key}` ? key : v;
}
