import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function AutoRenewal() {
  return (
    <Alert>
      <AlertCircle className="h-4 w-4" />
      <AlertTitle>Renovación automática</AlertTitle>
      <AlertDescription>
        Al finalizar tu período, te enviaremos instrucciones para renovar. No haremos cobros automáticos sin tu autorización previa de un medio de pago.
      </AlertDescription>
    </Alert>
  );
}
