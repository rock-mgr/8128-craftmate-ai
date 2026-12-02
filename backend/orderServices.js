import pool from './database.js'

function serviceError(message, statusCode) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function parseTags(value) {
  if (Array.isArray(value)) return value
  try {
    return JSON.parse(value || '[]')
  } catch {
    return []
  }
}

function formatOrders(rows) {
  const ordersById = new Map()

  rows.forEach(row => {
    if (!ordersById.has(row.order_id)) {
      ordersById.set(row.order_id, {
        id: Number(row.order_id),
        customerName: row.customer_name,
        notes: row.notes || '',
        status: row.status,
        createdAt: new Date(row.created_at).toLocaleString(),
        total: Number(row.total),
        items: [],
      })
    }

    if (row.product_id !== null) {
      ordersById.get(row.order_id).items.push({
        id: Number(row.product_id),
        product_id: Number(row.product_id),
        name: row.product_name,
        description: row.description,
        price: Number(row.unit_price),
        imagePosition: row.image_position,
        tags: parseTags(row.tags),
        quantity: Number(row.quantity),
      })
    }
  })

  return [...ordersById.values()]
}

async function readOrders(connection, orderId) {
  const whereClause = orderId ? 'WHERE o.id = ?' : ''
  const values = orderId ? [orderId] : []
  const [rows] = await connection.execute(
    `SELECT o.id AS order_id, o.customer_name, o.notes, o.status, o.created_at, o.total,
            oi.product_id, oi.quantity, oi.unit_price,
            p.name AS product_name, p.description, p.image_position, p.tags
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       LEFT JOIN products p ON p.id = oi.product_id
       ${whereClause}
       ORDER BY o.created_at DESC, o.id DESC, oi.id`,
    values,
  )
  return formatOrders(rows)
}

async function prepareItems(connection, items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw serviceError('An order must contain at least one material.', 400)
  }

  const quantitiesByProductId = new Map()
  items.forEach(item => {
    const productId = Number(item.product_id ?? item.id)
    const quantity = Number(item.quantity)
    if (!Number.isInteger(productId) || productId < 1 || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      throw serviceError('Each material needs a valid product and a quantity from 1 to 20.', 400)
    }
    quantitiesByProductId.set(productId, (quantitiesByProductId.get(productId) || 0) + quantity)
  })

  for (const quantity of quantitiesByProductId.values()) {
    if (quantity > 20) throw serviceError('A material quantity cannot exceed 20.', 400)
  }

  const productIds = [...quantitiesByProductId.keys()]
  const placeholders = productIds.map(() => '?').join(', ')
  const [products] = await connection.execute(
    `SELECT id, name, price FROM products WHERE id IN (${placeholders})`,
    productIds,
  )
  if (products.length !== productIds.length) {
    throw serviceError('One or more selected materials are not in the catalogue.', 400)
  }

  const productsById = new Map(products.map(product => [Number(product.id), product]))
  return productIds.map(productId => ({
    product: productsById.get(productId),
    quantity: quantitiesByProductId.get(productId),
  }))
}

async function insertItems(connection, orderId, preparedItems) {
  for (const item of preparedItems) {
    await connection.execute(
      'INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)',
      [orderId, item.product.id, item.quantity, item.product.price],
    )
  }
}

/**
 * Reads all saved material requests, including their order items.
 * @returns {Promise<Array<{id: number, customerName: string, notes: string, status: string, createdAt: string, total: number, items: Array<object>}>>}
 */
export async function getAllOrders() {
  return readOrders(pool)
}

/**
 * Saves a material request and its items as one database transaction.
 * @param {{customerName: string, notes?: string, items: Array<{product_id?: number, id?: number, quantity: number}>}} orderDetails
 * @returns {Promise<object>} The saved order with its database ID and catalogue items.
 */
export async function createOrder(orderDetails) {
  const customerName = String(orderDetails.customerName || '').trim()
  const notes = String(orderDetails.notes || '').trim()
  if (!customerName || customerName.length > 80) {
    throw serviceError('Enter a name using no more than 80 characters.', 400)
  }
  if (notes.length > 2000) throw serviceError('Project notes must be 2,000 characters or fewer.', 400)

  const connection = await pool.getConnection()
  try {
    await connection.beginTransaction()
    const preparedItems = await prepareItems(connection, orderDetails.items)
    const total = preparedItems.reduce((sum, item) => sum + Number(item.product.price) * item.quantity, 0)
    const [result] = await connection.execute(
      'INSERT INTO orders (customer_name, notes, total) VALUES (?, ?, ?)',
      [customerName, notes || null, total],
    )
    await insertItems(connection, result.insertId, preparedItems)
    await connection.commit()
    return (await readOrders(connection, result.insertId))[0]
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}

/**
 * Replaces an existing order's customer details and material list.
 * @param {number|string} orderId The database ID of the order to update.
 * @param {{customerName: string, notes?: string, items: Array<{product_id?: number, id?: number, quantity: number}>}} changes
 * @returns {Promise<object|null>} The updated order, or null when it does not exist.
 */
export async function updateOrder(orderId, changes) {
  const id = Number(orderId)
  const customerName = String(changes.customerName || '').trim()
  const notes = String(changes.notes || '').trim()
  if (!Number.isInteger(id) || id < 1) throw serviceError('Invalid order ID.', 400)
  if (!customerName || customerName.length > 80) {
    throw serviceError('Enter a name using no more than 80 characters.', 400)
  }
  if (notes.length > 2000) throw serviceError('Project notes must be 2,000 characters or fewer.', 400)

  const connection = await pool.getConnection()
  try {
    await connection.beginTransaction()
    const [existingOrders] = await connection.execute('SELECT id FROM orders WHERE id = ? FOR UPDATE', [id])
    if (existingOrders.length === 0) {
      await connection.rollback()
      return null
    }
    const preparedItems = await prepareItems(connection, changes.items)
    const total = preparedItems.reduce((sum, item) => sum + Number(item.product.price) * item.quantity, 0)
    await connection.execute(
      'UPDATE orders SET customer_name = ?, notes = ?, total = ? WHERE id = ?',
      [customerName, notes || null, total, id],
    )
    await connection.execute('DELETE FROM order_items WHERE order_id = ?', [id])
    await insertItems(connection, id, preparedItems)
    await connection.commit()
    return (await readOrders(connection, id))[0] || null
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}

/**
 * Deletes an order; the database removes its order items through the foreign key.
 * @param {number|string} orderId The database ID of the order to delete.
 * @returns {Promise<boolean>} True if an order was deleted.
 */
export async function deleteOrder(orderId) {
  const id = Number(orderId)
  if (!Number.isInteger(id) || id < 1) throw serviceError('Invalid order ID.', 400)
  const [result] = await pool.execute('DELETE FROM orders WHERE id = ?', [id])
  return result.affectedRows > 0
}
