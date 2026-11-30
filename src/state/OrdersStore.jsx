import { atom, useAtom } from 'jotai'

const ordersAtom = atom([])

export const useOrders = () => {
  const [orders, setOrders] = useAtom(ordersAtom)

  const createOrder = orderDetails => {
    const newOrder = {
      ...orderDetails,
      id: 'order-' + Date.now(),
      status: 'Request received',
      createdAt: new Date().toLocaleString(),
      items: orderDetails.items.map(item => ({ ...item })),
    }
    setOrders([newOrder, ...orders])
    return newOrder
  }

  const updateOrder = (orderId, changes) => {
    setOrders(orders.map(order => order.id === orderId ? { ...order, ...changes } : order))
  }

  const deleteOrder = orderId => {
    setOrders(orders.filter(order => order.id !== orderId))
  }

  return { orders, createOrder, updateOrder, deleteOrder }
}
