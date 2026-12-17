import { Navigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import type { ReactNode } from "react";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  
  // Enquanto o sistema está verificando o token, mostra uma tela de carregamento
  if (loading) {
    return <div className="p-8 text-center text-gray-500">Verificando sessão...</div>;
  }
  
  // Se não houver usuário logado, redireciona para o login
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Se estiver logado, permite ver a tela (children)
  return <>{children}</>;
}