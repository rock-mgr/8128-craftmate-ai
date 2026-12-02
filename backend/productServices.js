import pool from './database.js'

const parseTags = value => {
  if (Array.isArray(value)) return value
  try {
    return JSON.parse(value || '[]')
  } catch {
    return []
  }
}

const formatProduct = row => ({
  id: Number(row.id),
  name: row.name,
  description: row.description,
  price: Number(row.price),
  imagePosition: row.image_position,
  tags: parseTags(row.tags),
})

/**
 * Reads every material in the catalogue.
 * @returns {Promise<Array<{id: number, name: string, description: string, price: number, imagePosition: string, tags: string[]}>>}
 */
export async function getAllProducts() {
  const [rows] = await pool.execute(
    'SELECT id, name, description, price, image_position, tags FROM products ORDER BY id',
  )
  return rows.map(formatProduct)
}
