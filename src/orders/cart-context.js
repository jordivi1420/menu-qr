import { createContext, useContext } from 'react'

export const OrderCartContext = createContext(null)

export function useOrderCart() {
  return useContext(OrderCartContext)
}
