export function sanitizeNationalMobileInput(value: string): string {
  return value.replace(/\D/g, "").slice(0, 11);
}

export function isValidNationalMobileNumber(value: string): boolean {
  return /^0[789]\d{9}$/.test(value);
}
