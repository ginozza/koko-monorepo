export const STRONG_PASSWORD_MIN = 12;

export const STRONG_PASSWORD_HINT =
  "Usa al menos 12 caracteres con mayúscula, minúscula, número y símbolo.";

export const validateStrongPassword = (value: string): string | null => {
  if (value.length < STRONG_PASSWORD_MIN) {
    return "La contraseña debe tener al menos 12 caracteres.";
  }

  const hasUpper = /[A-Z]/.test(value);
  const hasLower = /[a-z]/.test(value);
  const hasDigit = /\d/.test(value);
  const hasSymbol = /[^A-Za-z0-9]/.test(value);

  if (!hasUpper || !hasLower || !hasDigit || !hasSymbol) {
    return "La contraseña debe incluir mayúscula, minúscula, número y símbolo.";
  }

  return null;
};
