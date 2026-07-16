import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const ERROR_TRANSLATIONS: Record<string, string> = {
  "invalid credentials": "Credenciales invalidas. Revisa tu correo y contraseña.",
  "credenciales invalidas": "Credenciales invalidas. Revisa tu correo y contraseña.",
  "invalid username": "El nombre de usuario no es valido. Usa entre 3 y 40 caracteres: letras, numeros, punto, guion o guion bajo.",
  "email already registered": "Este correo ya esta registrado. Usa otro o inicia sesion.",
  "email already exists": "Este correo ya esta registrado.",
  "username already taken": "Este nombre de usuario ya esta en uso.",
  "no autorizado": "No tienes autorizacion. Inicia sesion nuevamente.",
  "acceso denegado": "No tienes permiso para realizar esta accion.",
  "usuario no autenticado": "Sesion no encontrada. Inicia sesion nuevamente.",
  "datos invalidos": "Los datos enviados no son validos. Revisa el formulario.",
  "limite invalido": "El numero de resultados solicitado no es valido.",
  "pagina invalida": "La pagina solicitada no es valida.",
  "tamano de pagina invalido": "El tamano de pagina no es valido.",
  "curso no encontrado": "El curso solicitado no existe.",
  "csrf token": "Error de seguridad. Recarga la pagina e intenta de nuevo.",
  "token csrf": "Error de seguridad. Recarga la pagina e intenta de nuevo.",
  "rol insuficiente": "No tienes el rol necesario para esta accion.",
  "tu suscripcion ha expirado": "Tu suscripcion ha expirado. Renuevala para continuar.",
  "account disabled": "Tu cuenta esta desactivada. Contacta a soporte.",
  "not found": "El recurso solicitado no existe.",
  "token expired or invalid": "El enlace de recuperacion expiro o no es valido. Solicita uno nuevo.",
  "demasiadas peticiones": "Has hecho demasiadas solicitudes. Espera un momento.",
  "missing message": "El mensaje no puede estar vacio.",
  "post not found": "La publicacion no existe o fue eliminada.",
  "already booked": "Ya tienes un cupo reservado en esta sesion.",
  "session is full": "La sesion esta llena. Intenta con otra.",
  "session not found": "La sesion no existe o fue cancelada.",
  "cannot modify past session": "No se puede modificar una sesion pasada.",
  "poll already voted": "Ya votaste en esta encuesta.",
  "poll not found": "La encuesta no existe o fue cerrada.",
  "badge already exists": "La insignia ya existe.",
  "badge class not found": "La insignia no existe.",
  "insufficient credits": "No tienes creditos suficientes.",
  "execution timeout": "La ejecucion excedio el tiempo limite.",
  "payment required": "Se requiere un metodo de pago.",
  "rate limit exceeded": "Has excedido el limite. Intenta de nuevo mas tarde.",
};

export function translateApiError(english: string | undefined | null): string {
  if (!english) return "Ocurrio un error inesperado. Intenta de nuevo.";
  const lower = english.toLowerCase().trim();
  for (const [key, translation] of Object.entries(ERROR_TRANSLATIONS)) {
    if (lower.includes(key)) return translation;
  }
  // Fallback: keep it in Spanish but still user-friendly
  return "Error: " + english;
}

export async function extractApiError(response: Response): Promise<string> {
  try {
    const body = await response.json() as { error?: string };
    return translateApiError(body?.error);
  } catch {
    return translateApiError(null);
  }
}
