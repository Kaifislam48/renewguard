export async function equalSecret(candidate: string, expected: string) {
  const encode = new TextEncoder();
  const [left, right] = await Promise.all([candidate, expected].map(
    value => crypto.subtle.digest("SHA-256", encode.encode(value)),
  ));
  const a = new Uint8Array(left!);
  const b = new Uint8Array(right!);
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a[i]! ^ b[i]!;
  return mismatch === 0;
}
