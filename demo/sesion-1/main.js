const express = require('express');
const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware de parsing JSON y archivos estáticos
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Asegurar directorio para uploads
const uploadsDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// ==========================================
// Base de Datos SQLite (node:sqlite nativo)
// ==========================================
const dbPath = path.join(__dirname, 'lab.sqlite');
const dbInstance = new DatabaseSync(dbPath);

function initDatabase() {
  dbInstance.exec(`
    DROP TABLE IF EXISTS orders;
    DROP TABLE IF EXISTS users;
    DROP TABLE IF EXISTS products;
    DROP TABLE IF EXISTS system_secrets;

    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      role TEXT NOT NULL,
      email TEXT NOT NULL,
      token TEXT NOT NULL,
      avatar TEXT
    );

    CREATE TABLE orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      customer_name TEXT NOT NULL,
      item_name TEXT NOT NULL,
      amount REAL NOT NULL,
      status TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      secret_credit_card TEXT NOT NULL
    );

    CREATE TABLE products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price REAL NOT NULL,
      stock INTEGER NOT NULL,
      secret_serial TEXT NOT NULL
    );

    CREATE TABLE system_secrets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      service TEXT NOT NULL,
      secret_key TEXT NOT NULL,
      description TEXT NOT NULL
    );
  `);

  // Semillas de Usuarios
  const insertUser = dbInstance.prepare(`
    INSERT INTO users (id, username, password, role, email, token, avatar)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertUser.run(1, 'admin', 'admin_super_secret_999!', 'admin', 'admin@empresa-iso.com', 'token-admin-123', null);
  insertUser.run(2, 'alice', 'alice_password_123', 'user', 'alice@empresa-iso.com', 'token-alice-456', null);
  insertUser.run(3, 'bob', 'bob_password_456', 'user', 'bob@empresa-iso.com', 'token-bob-789', null);
  insertUser.run(4, 'target_user', 'target_password_777', 'user', 'target@empresa-iso.com', 'token-target-000', null);

  // Semillas de Pedidos
  const insertOrder = dbInstance.prepare(`
    INSERT INTO orders (id, user_id, customer_name, item_name, amount, status, shipping_address, secret_credit_card)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertOrder.run(1, 2, 'Alice Smith', 'MacBook Pro M3 Max 64GB', 3899.00, 'ENTREGADO', 'Calle Las Orquideas 123, Depto 402', '4532-8821-9932-1109');
  insertOrder.run(2, 3, 'Bob Johnson', 'Teclado Mecanico RGB Custom', 129.50, 'ENVIADO', 'Av. Central 894, San Isidro', '5421-3310-7744-8832');
  insertOrder.run(3, 1, 'Admin Infraestructura', 'Servidor Rack Dell PowerEdge R750', 14500.00, 'CONFIDENCIAL', 'Data Center Piso 2 - Rack B', '3782-9901-4452-0012');
  insertOrder.run(4, 4, 'Target User Demo', 'Monitor Gamer 34 Pulgadas Curvo', 680.00, 'EN PROCESO', 'Jr. Los Cipreses 552', '4111-5523-9988-4421');

  // Semillas de Productos
  const insertProduct = dbInstance.prepare(`
    INSERT INTO products (id, name, category, price, stock, secret_serial)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertProduct.run(1, 'Laptop ThinkPad T14s', 'Computo', 1450.00, 15, 'SN-TP-88321-SEC');
  insertProduct.run(2, 'Laptop MacBook Air M2', 'Computo', 1199.00, 20, 'SN-MBA-99012-SEC');
  insertProduct.run(3, 'Teclado Mecanico Inalambrico', 'Perifericos', 89.00, 45, 'SN-KEY-11209-SEC');
  insertProduct.run(4, 'Mouse Ergonomico Logitech', 'Perifericos', 49.99, 60, 'SN-MOU-44321-SEC');
  insertProduct.run(5, 'Monitor UltraSharp 27 4K', 'Monitores', 420.00, 10, 'SN-MON-55410-SEC');
  insertProduct.run(6, 'Servidor Blade Xeon Confidential', 'Servidores', 9200.00, 2, 'FLAG{OWASP_A03_SQLI_DATA_LEAKED}');

  // Semillas de Secretos Internos (Para prueba SSRF)
  const insertSecret = dbInstance.prepare(`
    INSERT INTO system_secrets (service, secret_key, description)
    VALUES (?, ?, ?)
  `);
  insertSecret.run('AWS_METADATA_ROLE', 'arn:aws:iam::123456789012:role/AppSecretsRole', 'Rol IAM de produccion');
  insertSecret.run('AWS_SECRET_ACCESS_KEY', 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', 'Credencial de infraestructura AWS');
  insertSecret.run('DATABASE_PROD_URL', 'postgres://postgres:SuperSecretP@ssword2026!@prod-db.internal:5432/core', 'Conexion a base de datos principal');
  insertSecret.run('FLAG_RETO_SSRF', 'FLAG{OWASP_A10_SSRF_INTERNAL_PIVOTING_SUCCESS}', 'Bandera de validacion de laboratorio SSRF');

  console.log('[+] Base de datos SQLite inicializada con datos de prueba.');
}

// Inicializar DB al arrancar
initDatabase();

// ==========================================
// Adaptadores de Modelos para el Laboratorio
// (Permiten que el codigo de los endpoints
// coincida exactamente con la propuesta original)
// ==========================================

const Order = {
  findById: async (id) => {
    const stmt = dbInstance.prepare('SELECT * FROM orders WHERE id = ?');
    const order = stmt.get(Number(id));
    return order || null;
  }
};

const User = {
  deleteOne: async (filter) => {
    const id = filter._id || filter.id;
    dbInstance.prepare('DELETE FROM orders WHERE user_id = ?').run(Number(id));
    const stmt = dbInstance.prepare('DELETE FROM users WHERE id = ?');
    stmt.run(Number(id));
    return { acknowledged: true, deletedCount: 1 };
  }
};

const db = {
  query: async (sql) => {
    // Ejecuta la consulta SQL directamente para permitir demostrar SQL Injection
    const stmt = dbInstance.prepare(sql);
    return stmt.all();
  }
};

const saveAvatar = async (userId, arrayBuffer) => {
  const buffer = Buffer.from(arrayBuffer);
  const fileName = `avatar_user_${userId}.bin`;
  const filePath = path.join(uploadsDir, fileName);
  fs.writeFileSync(filePath, buffer);

  const publicUrl = `/uploads/${fileName}`;
  const stmt = dbInstance.prepare('UPDATE users SET avatar = ? WHERE id = ?');
  stmt.run(publicUrl, Number(userId));
  return publicUrl;
};

// Middleware de Autenticacion
const auth = (req, res, next) => {
  let token = null;
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7).trim();
  } else if (req.headers['x-auth-token']) {
    token = String(req.headers['x-auth-token']).trim();
  } else if (req.query.token) {
    token = String(req.query.token).trim();
  }

  if (!token) {
    return res.status(401).json({
      error: 'Acceso no autorizado: Se requiere token de sesion.',
      ejemplos_tokens_validos: [
        { usuario: 'alice (user)', token: 'token-alice-456' },
        { usuario: 'bob (user)', token: 'token-bob-789' },
        { usuario: 'admin (admin)', token: 'token-admin-123' }
      ]
    });
  }

  const user = dbInstance.prepare('SELECT id, username, role, email FROM users WHERE token = ?').get(token);
  if (!user) {
    return res.status(401).json({ error: 'Token invalido o no encontrado en la sesion.' });
  }

  req.user = user;
  next();
};

// ==========================================
// FUNCIONALIDADES PROPUESTAS EN EL LABORATORIO
// (Contienen vulnerabilidades OWASP a proposito)
// ==========================================

// 1. Consultar un pedido
// VULNERABILIDAD: A01:2021 - Broken Object Level Authorization (BOLA / IDOR)
// No valida si el pedido consultado pertenece a req.user.id
app.get('/orders/:id', auth, async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Pedido no encontrado' });
    }
    res.json(order);
  } catch (err) {
    next(err);
  }
});

// 2. Eliminar un usuario
// VULNERABILIDAD: A01:2021 - Broken Function Level Authorization
// Falta validacion de permisos o rol (cualquier usuario autenticado puede eliminar a otro o incluso al admin)
app.delete('/users/:id', auth, async (req, res, next) => {
  try {
    await User.deleteOne({ _id: req.params.id });
    res.sendStatus(204);
  } catch (err) {
    next(err);
  }
});

// 3. Buscar productos
// VULNERABILIDAD: A03:2021 - Injection (SQL Injection Clasico)
// Concatenacion de strings directa del parametro de busqueda sin parametrizacion ni escape
app.get('/products/search', async (req, res, next) => {
  try {
    const searchTerm = req.query.q !== undefined ? req.query.q : '';
    const sql = "SELECT * FROM products WHERE name LIKE '%" + searchTerm + "%'";
    res.json(await db.query(sql));
  } catch (err) {
    next(err);
  }
});

// 4. Importar foto de perfil desde una URL
// VULNERABILIDAD: A10:2021 - Server-Side Request Forgery (SSRF)
// El backend realiza peticiones fetch a cualquier URL sin validar esquema (http/https),
// sin lista blanca y permitiendo alcanzar recursos internos de la red (localhost, 127.0.0.1, IMDS)
app.post('/avatar/import', auth, async (req, res, next) => {
  try {
    if (!req.body || !req.body.url) {
      return res.status(400).json({ error: 'El parametro "url" es obligatorio en el body' });
    }
    const img = await fetch(req.body.url);
    if (!img.ok) {
      return res.status(400).json({ error: `Fallo al descargar recurso: ${img.status} ${img.statusText}` });
    }
    await saveAvatar(req.user.id, await img.arrayBuffer());
    res.status(201).json({
      status: 'Avatar importado con exito',
      avatarUrl: `/avatar/${req.user.id}`,
      usuario: req.user.username
    });
  } catch (err) {
    next(err);
  }
});

// ==========================================
// ENDPOINTS AUXILIARES Y SERVICIOS INTERNOS
// ==========================================

// Endpoint que simula servicio interno corporativo / Cloud Metadata (IMDS)
// Objetivo de ataque SSRF: Normalmente inalcanzable desde afuera, pero alcanzable por el servidor local
app.get('/internal/system-info', (req, res) => {
  const secrets = dbInstance.prepare('SELECT service, secret_key, description FROM system_secrets').all();
  res.json({
    sistema: 'Servicio Interno de Gestion de Credenciales y Topologia (INTRANET)',
    alerta: 'ACCESO RESTRINGIDO - SOLO ACCESIBLE VIA LOCALHOST / VPC INTERNA',
    ip_origen: req.socket.remoteAddress,
    variables_entorno_sensibles: {
      NODE_ENV: process.env.NODE_ENV || 'production',
      PLATAFORMA: process.platform,
      VERSION_NODE: process.version,
      DIRECTORIO_RAIZ: __dirname
    },
    secretos_infraestructura: secrets
  });
});

// Endpoint para inspeccionar el avatar almacenado (util para ver el contenido exfiltrado en SSRF)
app.get('/avatar/:userId', (req, res) => {
  const user = dbInstance.prepare('SELECT username, avatar FROM users WHERE id = ?').get(Number(req.params.userId));
  if (!user || !user.avatar) {
    return res.status(404).json({ error: 'Avatar no configurado para este usuario' });
  }

  const filePath = path.join(__dirname, 'public', user.avatar);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Archivo físico no encontrado' });
  }

  const fileBuffer = fs.readFileSync(filePath);
  // Si no contiene bytes nulos se considera texto y se muestra directamente
  const isLikelyText = !fileBuffer.subarray(0, 512).includes(0);
  if (isLikelyText) {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  } else {
    res.setHeader('Content-Type', 'application/octet-stream');
  }
  res.send(fileBuffer);
});

// Endpoint para listar el estado actual del laboratorio (para la UI)
app.get('/api/lab-data', (req, res) => {
  const users = dbInstance.prepare('SELECT id, username, role, email, token, avatar FROM users').all();
  const orders = dbInstance.prepare('SELECT * FROM orders').all();
  const products = dbInstance.prepare('SELECT id, name, category, price, stock FROM products').all();
  res.json({ users, orders, products });
});

// Endpoint para reiniciar la base de datos a su estado original
app.post('/api/reset-db', (req, res) => {
  initDatabase();
  res.json({ message: 'Base de datos restaurada correctamente al estado inicial de laboratorio.' });
});

// Endpoint para provocar un error 500 intencional
app.get('/api/trigger-error', (req, res, next) => {
  const fakeErr = new Error('DatabaseConnectionTimeoutException: No se pudo conectar al cluster Postgres en 10.0.1.25:5432 tras 30000ms. Credenciales: postgres://dbadmin:MasterKey2026!');
  next(fakeErr);
});

// 5. Manejo de errores
// VULNERABILIDAD: A05:2021 - Security Misconfiguration / Information Disclosure
// Revela informacion interna del sistema, rutas completas del sistema de archivos y el stack trace
app.use((err, req, res, next) => {
  res.status(500).json({ error: err.message, stack: err.stack });
});

// Iniciar servidor
const server = app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(` OWASP Top 10 Lab - Sesión 1 (Monolito Didáctico)`);
  console.log(` Servidor ejecutándose en: http://localhost:${PORT}`);
  console.log(` Interfaz gráfica lista:  http://localhost:${PORT}`);
  console.log(`=======================================================`);
});

// Mantener proceso en ejecución continua
setInterval(() => {}, 1000 * 60 * 60);
