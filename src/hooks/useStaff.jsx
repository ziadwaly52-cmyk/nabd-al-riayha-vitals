import { createContext, useContext } from 'react'

export const StaffContext = createContext({})

export function StaffProvider({ value, children }) {
  const safeValue = value && typeof value === 'object' ? value : {}
  return <StaffContext.Provider value={safeValue}>{children}</StaffContext.Provider>
}

export function useStaff() {
  const ctx = useContext(StaffContext)
  return ctx && typeof ctx === 'object' ? ctx : {}
}
