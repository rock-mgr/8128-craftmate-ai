import { atom, useAtom } from 'jotai'

const cartAtom = atom([])

export const getCartItemKey = product => String(product?.name || '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim()

export const useCart = () => {
  const [cart, setCart] = useAtom(cartAtom)

  const addToCart = (product, quantity = 1) => {
    const cartKey = getCartItemKey(product)
    if (!cartKey) return

    setCart(currentCart => {
      const existingItem = currentCart.find(item => (item.cartKey || getCartItemKey(item)) === cartKey)

      if (!existingItem) {
        const newItem = { ...product, id: product.id, product_id: product.id, cartKey, quantity }
        return [...currentCart, newItem]
      }

      return currentCart.map(item => (item.cartKey || getCartItemKey(item)) === cartKey
        ? { ...item, quantity: item.quantity + quantity }
        : item)
    })
  }

  const modifyQuantity = (cartKey, quantity) => {
    if (quantity < 1) return
    setCart(currentCart => currentCart.map(item => (item.cartKey || getCartItemKey(item)) === cartKey
      ? { ...item, quantity }
      : item))
  }

  const removeFromCart = cartKey => {
    setCart(currentCart => currentCart.filter(item => (item.cartKey || getCartItemKey(item)) !== cartKey))
  }

  const clearCart = () => setCart([])
  const getCartTotal = () => cart.reduce((total, item) => total + item.price * item.quantity, 0)

  return { cart, addToCart, modifyQuantity, removeFromCart, clearCart, getCartTotal }
}
