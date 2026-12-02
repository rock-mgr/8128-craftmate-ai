import axios from 'axios'
import { atom, useAtom } from 'jotai'

export const ordersAtom = atom([])

export const useOrders = () => {
  const [orders, setOrders] = useAtom(ordersAtom)

  const createOrder = async orderDetails => {
    const response = await axios.post('/api/orders', orderDetails)
    const newOrder = response.data
    setOrders(currentOrders => [newOrder, ...currentOrders])
    return newOrder
  }

  const updateOrder = async (orderId, changes) => {
    const response = await axios.put('/api/orders/' + orderId, changes)
    const updatedOrder = response.data
    setOrders(currentOrders => currentOrders.map(order => order.id === updatedOrder.id ? updatedOrder : order))
    return updatedOrder
  }

  const deleteOrder = async orderId => {
    await axios.delete('/api/orders/' + orderId)
    setOrders(currentOrders => currentOrders.filter(order => order.id !== Number(orderId)))
  }

  return { orders, setOrders, createOrder, updateOrder, deleteOrder }
}
