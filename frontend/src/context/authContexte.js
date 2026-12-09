import { createContext } from 'react'

// Contexte d'authentification, fourni par <AuthProvider> (AuthContext.jsx)
// et lu avec le hook useAuth (useAuth.js).
export const AuthContext = createContext(null)
