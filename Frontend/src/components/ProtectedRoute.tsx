import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    const checkAuthentication = async () => {
      try {
        // Por defecto usar backend en localhost:3000 si no está configurado VITE_API_BASE
        const apiBase = (import.meta.env.VITE_API_BASE || 'http://localhost:3000').replace(/\/$/, '');

  // Intentar primero la autenticación real contra el backend

        // Si la URL contiene ?temp=..., intercambiar el temp por sesión primero
        try {
          const params = new URLSearchParams(window.location.search);
          const temp = params.get('temp');
          if (temp) {
            try {
              const exResp = await fetch(`${apiBase}/auth/exchange-temp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ code: temp })
              });
              if (exResp.ok) {
                // limpiar temp de la URL para no reintentar
                params.delete('temp');
                const newQuery = params.toString();
                const newUrl = window.location.pathname + (newQuery ? `?${newQuery}` : '');
                window.history.replaceState({}, '', newUrl);
              } else {
                const txt = await exResp.text().catch(() => '');
                console.warn('exchange-temp failed', exResp.status, txt);
              }
            } catch (e) {
              console.warn('exchange-temp error', e);
            }
          }
        } catch (e) {
          console.warn('error handling temp param', e);
        }

        let respOk = false;
        try {
          const resp = await fetch(`${apiBase}/auth/me`, { credentials: 'include' });
          if (resp.ok) {
            const contentType = resp.headers.get('content-type') || '';
            if (contentType.includes('application/json')) {
              const data = await resp.json();
              if (data && data.success && data.session) {
                // Guardar company real en localStorage para persistencia
                if (data.user) {
                  localStorage.setItem('authenticated_company', JSON.stringify({ id: data.user.id, name: data.user.name, email: data.user.email }));
                }
                setIsAuthenticated(true);
                return;
              }
            } else {
              // no JSON: posible SPA 200, tratar como no autenticado y seguir a fallback
              console.warn('/auth/me responded with non-JSON body');
            }
          } else {
            // no OK: seguir a fallback
            console.warn('/auth/me returned non-OK', resp.status);
          }
        } catch (err) {
          console.warn('error calling /auth/me', err);
        }

        // Si llegamos aquí, la autenticación con backend no es válida.
        // Usar el demo en localStorage sólo como fallback (no como prioridad).
        try {
          const stored = localStorage.getItem('authenticated_company');
          if (stored) {
            const company = JSON.parse(stored);
            if (company && company.id && (company.name || company.email)) {
              // Si el stored es el demo, permitimos entrar sólo si no hay sesión real.
              setIsAuthenticated(true);
              return;
            }
          }
        } catch (e) {
          // ignore
        }

        setIsAuthenticated(false);
      } catch (error) {
        console.error('Error verificando autenticación:', error);
        setIsAuthenticated(false);
      }
    };

    checkAuthentication();
  }, []);

  // Mostrar loading mientras verifica
  if (isAuthenticated === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Verificando sesión...</p>
        </div>
      </div>
    );
  }

  // Redirigir al login si no está autenticado
  if (!isAuthenticated) {
    return <Navigate to="/oauth/login" replace />;
  }

  // Renderizar contenido protegido
  return <>{children}</>;
} 