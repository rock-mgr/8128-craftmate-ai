import { atom, useAtom } from 'jotai'

const cartAtom = atom([])

export const useCart = () => {
  const [cart, setCart] = useAtom(cartAtom)

  const addToCart = (product, quantity = 1) => {
    setCart(currentCart => {
      const existingItem = currentCart.find(item => item.product_id === product.id)

      if (!existingItem) {
        const newItem = { ...product, id: product.id, product_id: product.id, quantity }
        return [...currentCart, newItem]
      }

      return currentCart.map(item => item.product_id === product.id
        ? { ...item, quantity: item.quantity + quantity }
        : item)
    })
  }

  const modifyQuantity = (productId, quantity) => {
    if (quantity < 1) return
    setCart(currentCart => currentCart.map(item => item.product_id === productId
      ? { ...item, quantity }
      : item))
  }

  const removeFromCart = productId => {
    setCart(currentCart => currentCart.filter(item => item.product_id !== productId))
  }

  const clearCart = () => setCart([])
  const getCartTotal = () => cart.reduce((total, item) => total + item.price * item.quantity, 0)

  return { cart, addToCart, modifyQuantity, removeFromCart, clearCart, getCartTotal }
}
