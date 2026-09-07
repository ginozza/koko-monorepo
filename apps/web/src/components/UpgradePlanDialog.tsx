import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const isTrialLearner = (user: { plan: string; role: string } | null) =>
  user?.plan === "free_trial" && user.role !== "admin" && user.role !== "instructor";

export function UpgradePlanDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Mejora tu plan para continuar</DialogTitle>
        <DialogDescription>La prueba gratuita incluye la primera clase completa de Fundamentos de C (lecturas, quizzes y práctica de código). Para continuar con las siguientes clases y acceder a todos los cursos y parciales de Koko Lab, adquiere un plan.</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>Volver</Button>
        <Button asChild><Link to="/billing">Mejorar mi plan</Link></Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}

// Guard all Lab routes before mounting a page or requesting its content.
export function RequireLabPlan({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  if (loading || !user) return null;
  if (isTrialLearner(user)) return <UpgradePlanDialog open onOpenChange={(open) => { if (!open) navigate("/dashboard"); }} />;
  return <>{children}</>;
}
