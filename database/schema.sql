CREATE DATABASE IF NOT EXISTS craftmate;
USE craftmate;

CREATE TABLE IF NOT EXISTS products (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  image_position VARCHAR(40) NOT NULL DEFAULT 'center',
  tags JSON NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  customer_name VARCHAR(80) NOT NULL,
  notes TEXT,
  status VARCHAR(40) NOT NULL DEFAULT 'Request received',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  total DECIMAL(10, 2) NOT NULL DEFAULT 0.00
);

CREATE TABLE IF NOT EXISTS order_items (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id INT UNSIGNED NOT NULL,
  product_id INT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  unit_price DECIMAL(10, 2) NOT NULL,
  CONSTRAINT uq_order_product UNIQUE (order_id, product_id),
  CONSTRAINT fk_order_items_order FOREIGN KEY (order_id)
    REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_order_items_product FOREIGN KEY (product_id)
    REFERENCES products(id) ON DELETE RESTRICT
);

INSERT INTO products (id, name, description, price, image_position, tags) VALUES
  (1, 'Evergreen Felt & Wooden Base Pack', 'Layered green felt sheets with small wooden bases for tabletop decorations.', 8.50, 'top-left', JSON_ARRAY('felt', 'green', 'tree', 'wood', 'christmas')),
  (2, 'Mini Ornament Bead Set', 'Red and pearl-style beads to decorate handmade festive projects.', 4.20, 'top-left', JSON_ARRAY('beads', 'red', 'pearl', 'ornament', 'christmas')),
  (3, 'Natural Jute Twine', 'A natural twine roll for wrapping, hanging and adding rustic details.', 3.40, 'top-left', JSON_ARRAY('twine', 'string', 'jute', 'christmas')),
  (4, 'Cardstock & Cutout Bundle', 'Cream and red cardstock with ready-to-layer paper shapes for greeting cards.', 5.80, 'top-right', JSON_ARRAY('paper', 'card', 'cardstock', 'greeting')),
  (5, 'Ribbon & Sticker Set', 'Festive ribbon and decorative stickers to finish cards and gift crafts.', 3.90, 'top-right', JSON_ARRAY('ribbon', 'sticker', 'card', 'decoration')),
  (6, 'Colorful Bead Assortment', 'A bright selection of smooth beads for keychains and small accessories.', 5.20, 'bottom-left', JSON_ARRAY('beads', 'keychain', 'colour', 'color')),
  (7, 'Key Ring & Elastic Cord Pack', 'Metal key rings and stretch cord to assemble your own beaded keychain.', 3.60, 'bottom-left', JSON_ARRAY('keyring', 'key ring', 'cord', 'keychain')),
  (8, 'Bright Felt Sheets & Floral Stems', 'Assorted felt colors and flexible green stems for handmade flowers.', 7.40, 'bottom-right', JSON_ARRAY('felt', 'flower', 'floral', 'stems')),
  (9, 'Flower Centers & Satin Ribbon', 'Decorative flower centers and soft ribbon for finishing a felt bouquet.', 4.10, 'bottom-right', JSON_ARRAY('flower', 'ribbon', 'bouquet', 'stamen'))
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  description = VALUES(description),
  price = VALUES(price),
  image_position = VALUES(image_position),
  tags = VALUES(tags);
