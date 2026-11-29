import { createContext, useContext } from 'react'

export const StaffContext = createContext(null)

export function StaffProvider({ value, children }) {
  return <StaffContext.Provider value={value}>{children}</StaffContext.Provider>
}

export function useStaff() {
  return useContext(StaffContext) || {}
}
