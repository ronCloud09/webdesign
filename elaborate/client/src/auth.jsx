import { createContext, useContext } from 'react';
export const AuthCtx = createContext({ user: null });
export const useAuth = () => useContext(AuthCtx);
export const isStaff = u => ['admin', 'technician'].includes(u?.role);
