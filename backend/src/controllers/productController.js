const pool = require('../config/database');

// Simple CSV parser supporting quoted fields & comma/semicolon delimiter
function parseCsvText(csvText) {
  const clean = csvText.replace(/^\uFEFF/, '').trim();
  if (!clean) return [];
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const firstLine = lines[0];
  const delimiter = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';

  const splitLine = (line) => {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const headers = splitLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, '_'));
  return lines.slice(1).map((line, index) => {
    const values = splitLine(line);
    const obj = { _row: index + 2 };
    headers.forEach((h, i) => {
      obj[h] = values[i] !== undefined ? values[i] : '';
    });
    return obj;
  });
}

// GET /api/products
const getAll = async (req, res) => {
  try {
    const { search, category_id, stock_status, include_inactive } = req.query;
    const conditions = [];
    const params = [];

    if (!include_inactive) {
      conditions.push('p.is_active = 1');
    }
    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      conditions.push('(p.code LIKE ? OR p.name LIKE ? OR c.name LIKE ?)');
      params.push(q, q, q);
    }
    if (category_id) {
      conditions.push('p.category_id = ?');
      params.push(category_id);
    }
    if (stock_status === 'habis') {
      conditions.push('p.stock <= 0');
    } else if (stock_status === 'menipis') {
      conditions.push('p.stock > 0 AND p.stock <= p.min_stock_alert');
    } else if (stock_status === 'tersedia') {
      conditions.push('p.stock > p.min_stock_alert');
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await pool.query(`
      SELECT p.*, c.name AS category_name, c.code AS category_code,
             u.name AS base_unit_name, u.code AS base_unit_code,
        CASE
          WHEN p.stock <= 0 THEN 'habis'
          WHEN p.stock <= p.min_stock_alert THEN 'menipis'
          ELSE 'tersedia'
        END AS stock_status
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN units u ON p.base_unit_id = u.id
      ${where}
      ORDER BY p.name ASC
    `, params);

    if (rows.length > 0) {
      const productIds = rows.map((r) => r.id);
      const [unitRows] = await pool.query(`
        SELECT pu.*, u.name AS unit_name, u.code AS unit_code
        FROM product_units pu
        LEFT JOIN units u ON pu.unit_id = u.id
        WHERE pu.product_id IN (?)
        ORDER BY pu.is_base_unit DESC, pu.conversion_factor DESC
      `, [productIds]);

      const unitMap = {};
      for (const u of unitRows) {
        if (!unitMap[u.product_id]) unitMap[u.product_id] = [];
        unitMap[u.product_id].push(u);
      }
      for (const r of rows) {
        r.product_units = unitMap[r.id] || [];
      }
    }

    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/products/:id
const getOne = async (req, res) => {
  try {
    const [products] = await pool.query(`
      SELECT p.*, c.name AS category_name, c.code AS category_code,
             u.name AS base_unit_name, u.code AS base_unit_code,
        CASE
          WHEN p.stock <= 0 THEN 'habis'
          WHEN p.stock <= p.min_stock_alert THEN 'menipis'
          ELSE 'tersedia'
        END AS stock_status
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN units u ON p.base_unit_id = u.id
      WHERE p.id = ?
    `, [req.params.id]);
    if (products.length === 0) return res.status(404).json({ success: false, message: 'Produk tidak ditemukan' });

    const [units] = await pool.query(`
      SELECT pu.*, u.name AS unit_name, u.code AS unit_code
      FROM product_units pu
      LEFT JOIN units u ON pu.unit_id = u.id
      WHERE pu.product_id = ?
      ORDER BY pu.is_base_unit DESC, pu.conversion_factor DESC
    `, [req.params.id]);

    return res.json({ success: true, data: { ...products[0], product_units: units } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/products
const create = async (req, res) => {
  const { code, name, category_id, base_unit_id, stock, min_stock_alert, is_active, product_units } = req.body;
  if (!code || !name || !category_id || !base_unit_id) {
    return res.status(400).json({ success: false, message: 'Kode, nama, kategori, dan satuan dasar wajib diisi' });
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.query(
      'INSERT INTO products (code, name, category_id, base_unit_id, stock, min_stock_alert, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        code.trim().toUpperCase(),
        name.trim(),
        category_id,
        base_unit_id,
        parseFloat(stock || 0),
        parseFloat(min_stock_alert !== undefined ? min_stock_alert : 5),
        is_active === false || is_active === 0 ? 0 : 1,
      ]
    );
    const productId = result.insertId;

    const unitsToInsert = Array.isArray(product_units) && product_units.length > 0
      ? product_units
      : [{ unit_id: base_unit_id, conversion_factor: 1, sell_price: 0, is_base_unit: true }];

    for (const pu of unitsToInsert) {
      if (!pu.unit_id) continue;
      await conn.query(
        'INSERT INTO product_units (product_id, unit_id, conversion_factor, sell_price, is_base_unit) VALUES (?, ?, ?, ?, ?)',
        [productId, pu.unit_id, parseFloat(pu.conversion_factor || 1), parseFloat(pu.sell_price || 0), pu.is_base_unit ? 1 : 0]
      );
    }

    await conn.query(
      'INSERT INTO activity_logs (user_id, action, details, ip_address) VALUES (?, ?, ?, ?)',
      [req.user.id, 'create_product', JSON.stringify({ product_id: productId, code: code.trim().toUpperCase(), name: name.trim() }), req.ip]
    );

    await conn.commit();
    return res.status(201).json({ success: true, message: 'Produk berhasil dibuat', data: { id: productId } });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Kode produk atau satuan ganda sudah digunakan' });
    return res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
};

// PUT /api/products/:id
const update = async (req, res) => {
  const { code, name, category_id, base_unit_id, min_stock_alert, is_active, product_units } = req.body;
  const productId = parseInt(req.params.id, 10);
  if (!code || !name || !category_id || !base_unit_id) {
    return res.status(400).json({ success: false, message: 'Kode, nama, kategori, dan satuan dasar wajib diisi' });
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [upd] = await conn.query(
      'UPDATE products SET code=?, name=?, category_id=?, base_unit_id=?, min_stock_alert=?, is_active=? WHERE id=?',
      [
        code.trim().toUpperCase(),
        name.trim(),
        category_id,
        base_unit_id,
        parseFloat(min_stock_alert !== undefined ? min_stock_alert : 5),
        is_active === false || is_active === 0 ? 0 : 1,
        productId,
      ]
    );
    if (upd.affectedRows === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Produk tidak ditemukan' });
    }

    if (Array.isArray(product_units)) {
      const [existingUnits] = await conn.query('SELECT id, unit_id FROM product_units WHERE product_id = ?', [productId]);
      const existingByUnitId = new Map(existingUnits.map((u) => [Number(u.unit_id), u.id]));
      const incomingUnitIds = new Set();

      for (const pu of product_units) {
        if (!pu.unit_id) continue;
        const unitId = Number(pu.unit_id);
        incomingUnitIds.add(unitId);

        if (existingByUnitId.has(unitId)) {
          await conn.query(
            'UPDATE product_units SET conversion_factor=?, sell_price=?, is_base_unit=? WHERE id=?',
            [parseFloat(pu.conversion_factor || 1), parseFloat(pu.sell_price || 0), pu.is_base_unit ? 1 : 0, existingByUnitId.get(unitId)]
          );
        } else {
          await conn.query(
            'INSERT INTO product_units (product_id, unit_id, conversion_factor, sell_price, is_base_unit) VALUES (?, ?, ?, ?, ?)',
            [productId, unitId, parseFloat(pu.conversion_factor || 1), parseFloat(pu.sell_price || 0), pu.is_base_unit ? 1 : 0]
          );
        }
      }

      for (const existing of existingUnits) {
        if (!incomingUnitIds.has(Number(existing.unit_id))) {
          const [[refCount]] = await conn.query('SELECT COUNT(*) AS cnt FROM sale_items WHERE product_unit_id = ?', [existing.id]);
          if (refCount.cnt === 0) {
            await conn.query('DELETE FROM product_units WHERE id = ?', [existing.id]);
          }
        }
      }
    }

    await conn.query(
      'INSERT INTO activity_logs (user_id, action, details, ip_address) VALUES (?, ?, ?, ?)',
      [req.user.id, 'update_product', JSON.stringify({ product_id: productId, code: code.trim().toUpperCase(), name: name.trim() }), req.ip]
    );

    await conn.commit();
    return res.json({ success: true, message: 'Produk berhasil diupdate' });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Kode produk sudah digunakan' });
    return res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
};

// DELETE /api/products/:id (soft delete)
const remove = async (req, res) => {
  try {
    const [result] = await pool.query('UPDATE products SET is_active=0 WHERE id=?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ success: false, message: 'Produk tidak ditemukan' });
    await pool.query(
      'INSERT INTO activity_logs (user_id, action, details, ip_address) VALUES (?, ?, ?, ?)',
      [req.user.id, 'delete_product', JSON.stringify({ product_id: req.params.id }), req.ip]
    );
    return res.json({ success: true, message: 'Produk berhasil dinonaktifkan' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/products/import-template
const downloadTemplate = (req, res) => {
  const csv = [
    'kode,nama,kode_kategori,kode_satuan_dasar,stok_awal,min_stok,harga_jual_dasar,satuan_tambahan',
    'PRD-011,Cat Kayu Avian 1kg,CP,PCS,30,5,65000,',
    'PRD-012,Semen Tiga Roda 50kg,BK,SAK,80,10,78000,KG:0.02:2000',
    'PRD-013,Paku Kayu 5cm,BH,KG,45,10,22000,DUS:5:105000',
  ].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="template_impor_barang.csv"');
  return res.send('\uFEFF' + csv);
};

// POST /api/products/import (FR-07 Impor data awal)
const importProducts = async (req, res) => {
  let rows = [];
  if (req.file) {
    rows = parseCsvText(req.file.buffer.toString('utf8'));
  } else if (Array.isArray(req.body.rows)) {
    rows = req.body.rows;
  } else if (typeof req.body.csv === 'string') {
    rows = parseCsvText(req.body.csv);
  }

  if (!rows || rows.length === 0) {
    return res.status(400).json({ success: false, message: 'Data CSV kosong atau format tidak valid' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [catList] = await conn.query('SELECT id, code, name FROM categories');
    const [unitList] = await conn.query('SELECT id, code, name FROM units');

    const catByCode = new Map(catList.map((c) => [c.code.toUpperCase(), c.id]));
    const catByName = new Map(catList.map((c) => [c.name.toLowerCase(), c.id]));
    const unitByCode = new Map(unitList.map((u) => [u.code.toUpperCase(), u.id]));
    const unitByName = new Map(unitList.map((u) => [u.name.toLowerCase(), u.id]));

    let created = 0;
    let updated = 0;
    const errors = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const rowNum = r._row || i + 2;
      const code = (r.kode || r.code || '').trim().toUpperCase();
      const name = (r.nama || r.name || '').trim();
      const catKey = (r.kode_kategori || r.kategori || r.category_code || '').trim();
      const unitKey = (r.kode_satuan_dasar || r.satuan_dasar || r.base_unit_code || '').trim();

      if (!code || !name || !catKey || !unitKey) {
        errors.push(`Baris ${rowNum}: kode, nama, kode_kategori, dan kode_satuan_dasar wajib diisi`);
        continue;
      }

      let categoryId = catByCode.get(catKey.toUpperCase()) || catByName.get(catKey.toLowerCase());
      if (!categoryId) {
        const autoCatCode = catKey.toUpperCase().slice(0, 10);
        const [insCat] = await conn.query('INSERT INTO categories (code, name) VALUES (?, ?)', [autoCatCode, catKey]);
        categoryId = insCat.insertId;
        catByCode.set(autoCatCode, categoryId);
      }

      let baseUnitId = unitByCode.get(unitKey.toUpperCase()) || unitByName.get(unitKey.toLowerCase());
      if (!baseUnitId) {
        const autoUnitCode = unitKey.toUpperCase().slice(0, 10);
        const [insUnit] = await conn.query('INSERT INTO units (code, name) VALUES (?, ?)', [autoUnitCode, unitKey]);
        baseUnitId = insUnit.insertId;
        unitByCode.set(autoUnitCode, baseUnitId);
      }

      const stock = parseFloat(r.stok_awal || r.stock || 0) || 0;
      const minStock = parseFloat(r.min_stok || r.min_stock_alert || 5) || 5;
      const sellPrice = parseFloat(r.harga_jual_dasar || r.sell_price || 0) || 0;

      const [existing] = await conn.query('SELECT id FROM products WHERE code = ? LIMIT 1', [code]);
      let productId;

      if (existing.length > 0) {
        productId = existing[0].id;
        await conn.query(
          'UPDATE products SET name=?, category_id=?, base_unit_id=?, stock=?, min_stock_alert=?, is_active=1 WHERE id=?',
          [name, categoryId, baseUnitId, stock, minStock, productId]
        );
        updated++;
      } else {
        const [insProd] = await conn.query(
          'INSERT INTO products (code, name, category_id, base_unit_id, stock, min_stock_alert, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)',
          [code, name, categoryId, baseUnitId, stock, minStock]
        );
        productId = insProd.insertId;
        created++;
      }

      // Upsert base unit
      const [existBasePu] = await conn.query(
        'SELECT id FROM product_units WHERE product_id=? AND unit_id=?',
        [productId, baseUnitId]
      );
      if (existBasePu.length > 0) {
        await conn.query(
          'UPDATE product_units SET conversion_factor=1, sell_price=?, is_base_unit=1 WHERE id=?',
          [sellPrice, existBasePu[0].id]
        );
      } else {
        await conn.query(
          'INSERT INTO product_units (product_id, unit_id, conversion_factor, sell_price, is_base_unit) VALUES (?, ?, 1, ?, 1)',
          [productId, baseUnitId, sellPrice]
        );
      }

      // Optional extra units format: "KG:0.02:2000|DUS:5:105000"
      const extraRaw = (r.satuan_tambahan || '').trim();
      if (extraRaw) {
        for (const chunk of extraRaw.split('|')) {
          const [uCode, convStr, priceStr] = chunk.split(':').map((s) => s.trim());
          if (!uCode) continue;
          let extraUnitId = unitByCode.get(uCode.toUpperCase()) || unitByName.get(uCode.toLowerCase());
          if (!extraUnitId) {
            const [insU] = await conn.query('INSERT INTO units (code, name) VALUES (?, ?)', [uCode.toUpperCase().slice(0, 10), uCode]);
            extraUnitId = insU.insertId;
            unitByCode.set(uCode.toUpperCase().slice(0, 10), extraUnitId);
          }
          const conv = parseFloat(convStr || 1) || 1;
          const ePrice = parseFloat(priceStr || 0) || 0;
          const [existExtra] = await conn.query('SELECT id FROM product_units WHERE product_id=? AND unit_id=?', [productId, extraUnitId]);
          if (existExtra.length > 0) {
            await conn.query('UPDATE product_units SET conversion_factor=?, sell_price=?, is_base_unit=0 WHERE id=?', [conv, ePrice, existExtra[0].id]);
          } else {
            await conn.query('INSERT INTO product_units (product_id, unit_id, conversion_factor, sell_price, is_base_unit) VALUES (?, ?, ?, ?, 0)', [productId, extraUnitId, conv, ePrice]);
          }
        }
      }
    }

    await conn.query(
      'INSERT INTO activity_logs (user_id, action, details, ip_address) VALUES (?, ?, ?, ?)',
      [req.user.id, 'import_products', JSON.stringify({ created, updated, error_count: errors.length }), req.ip]
    );

    await conn.commit();
    return res.json({
      success: true,
      message: `Impor selesai: ${created} barang baru, ${updated} diperbarui`,
      data: { created, updated, errors },
    });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
};

module.exports = { getAll, getOne, create, update, remove, downloadTemplate, importProducts };
