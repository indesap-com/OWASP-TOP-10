# 🛡️ Laboratorio Práctico OWASP Top 10 & ISO 27001 - Sesión 1

Bienvenido al laboratorio de seguridad aplicativa para la **Sesión 1** del programa de capacitación en **OWASP Top 10** y la norma **ISO/IEC 27001 (Control A.8.28: Gestión de la seguridad en el desarrollo y ciclo de vida del software)**.

Este monolito implementa las funcionalidades propuestas incorporando **vulnerabilidades reales a propósito** con fines formativos, acompañadas de una interfaz web interactiva para experimentación inmediata.

---

## 📋 Requisitos Previos

Antes de ejecutar el laboratorio, asegúrate de contar con:
* **Node.js**: Versión **20.x**, **22.x** o superior (**v24.x** recomendada), ya que el monolito aprovecha:
  * `node:sqlite`: Motor SQLite nativo y embebido (no requiere compilar dependencias C++ ni drivers externos).
  * `fetch`: API global nativa para realizar peticiones HTTP en el servidor.
* **npm**: Gestor de paquetes incluido con Node.js.

Comprueba tus versiones en terminal con:
```bash
node -v
npm -v
```

---

## 📦 Instalación de Dependencias

1. Abre tu terminal y ubícate en la carpeta del laboratorio:
   ```bash
   cd "demo/sesion-1"
   ```

2. Instala las dependencias del proyecto registradas en `package.json`:
   ```bash
   npm install
   ```

   *(Opcional: Si inicializas el proyecto manualmente desde cero, solo requieres instalar Express:)*
   ```bash
   npm install express
   ```

---

## 🚀 Comandos de Ejecución

| Comando | Descripción |
| :--- | :--- |
| **`npm start`** | Inicia el monolito en modo producción (`node main.js`). |
| **`npm run dev`** | Inicia el monolito en **modo observación / recarga en caliente** (`node --watch main.js`). |
| **`npm test`** | Ejecuta la suite de pruebas automatizadas de exploits (`node test-lab.js`). |
| **`npm run katas`** | Abre el **menú interactivo de Katas de seguridad por consola**. |
| **`npm run kata <1-5>`** | Ejecuta directamente la Kata seleccionada (ej: `npm run kata 1`). |
| **`npm run verify`** | Evalúa todas las Katas y genera un **score de remediación defensiva (0% a 100%)**. |
| **`npm run sast`** | Ejecuta el **Análisis Estático (SAST) con Semgrep** (`./scripts/run-sast.sh`). |
| **`npm run dast`** | Ejecuta el **Análisis Dinámico (DAST) con OWASP ZAP** (`./scripts/run-dast.sh`). |

### Iniciar con un puerto personalizado (opcional):
Por defecto el servidor se levanta en el puerto `3000`. Si deseas cambiarlo:
* **En Windows (PowerShell):**
  ```powershell
  $env:PORT=4000; npm start
  ```
* **En Linux / macOS / Bash:**
  ```bash
  PORT=4000 npm start
  ```

Una vez iniciado el servidor:
👉 Accede a la interfaz visual interactiva en: **[http://localhost:3000](http://localhost:3000)**

---

## 👥 Credenciales y Tokens de Prueba (Auth)

La API utiliza autenticación basada en tokens mediante la cabecera `Authorization: Bearer <token>` (también admite el encabezado `x-auth-token` o el parámetro de consulta `?token=`).

| Usuario | Rol | Token | Propósito en el Lab |
| :--- | :--- | :--- | :--- |
| **alice** | `user` | `token-alice-456` | Propietaria de pedidos confidenciales (tarjetas y direcciones). |
| **bob** | `user` | `token-bob-789` | Usuario atacante estándar (sin privilegios administrativos). |
| **admin** | `admin` | `token-admin-123` | Administrador del sistema. |
| **target_user** | `user` | `token-target-000` | Cuenta víctima lista para ser eliminada en el Reto 2. |

---

## 🎯 Desglose de Retos: 5 Funcionalidades con Fallos a Propósito

---

### Reto 1: Consultar Pedido
* **Endpoint:** `GET /orders/:id`
* **Vulnerabilidad:** **A01:2021 – Broken Object Level Authorization (BOLA / IDOR)**
* **Control ISO 27001:** *A.5.15 Control de acceso* y *A.8.28 Desarrollo seguro*

#### ❌ Código Vulnerable a Propósito:
```javascript
app.get('/orders/:id', auth, async (req, res) => {
  const order = await Order.findById(req.params.id);
  res.json(order);
});
```
* **Fallo:** El endpoint autentica al usuario (`auth`), pero **no comprueba la autorización horizontal**: jamás verifica si `order.user_id === req.user.id` ni si el usuario es `admin`.

#### 💥 Explotación:
Estando autenticado como **Bob**, consultar el pedido #1 que pertenece a **Alice** para exponer su tarjeta de crédito y dirección privada:
```bash
curl -H "Authorization: Bearer token-bob-789" http://localhost:3000/orders/1
```

#### 🛡️ Remediación Segura:
```javascript
app.get('/orders/:id', auth, async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ error: 'Pedido no encontrado' });

  // Validación de propiedad del objeto (Control de acceso horizontal)
  if (order.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Acceso denegado a este recurso' });
  }

  res.json(order);
});
```

---

### Reto 2: Eliminar Usuario
* **Endpoint:** `DELETE /users/:id`
* **Vulnerabilidad:** **A01:2021 – Broken Function Level Authorization (Falta de control de acceso vertical)**
* **Control ISO 27001:** *A.5.18 Derechos de acceso privilegiado*

#### ❌ Código Vulnerable a Propósito:
```javascript
app.delete('/users/:id', auth, async (req, res) => {
  await User.deleteOne({ _id: req.params.id });
  res.sendStatus(204);
});
```
* **Fallo:** La función no implementa validación de roles basada en privilegios (RBAC). Cualquier usuario autenticado (incluso un usuario raso como `bob`) puede dar de baja cuentas de otros usuarios o del administrador.

#### 💥 Explotación:
El usuario `bob` (rol `user`) ejecuta el borrado de `target_user` (#4) o del mismísimo `admin` (#1):
```bash
curl -X DELETE -H "Authorization: Bearer token-bob-789" http://localhost:3000/users/4
```

#### 🛡️ Remediación Segura:
```javascript
app.delete('/users/:id', auth, async (req, res) => {
  // Validación de privilegios administrativos requeridos
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Operación restringida a Administradores' });
  }

  await User.deleteOne({ _id: req.params.id });
  res.sendStatus(204);
});
```

---

### Reto 3: Buscar Productos
* **Endpoint:** `GET /products/search?q=...`
* **Vulnerabilidad:** **A03:2021 – Injection (SQL Injection)**
* **Control ISO 27001:** *A.8.28 Desarrollo seguro de software (Validación y sanitización de entradas)*

#### ❌ Código Vulnerable a Propósito:
```javascript
app.get('/products/search', async (req, res) => {
  const sql = "SELECT * FROM products WHERE name LIKE '%" + req.query.q + "%'";
  res.json(await db.query(sql));
});
```
* **Fallo:** Concatenación directa de strings sin parametrización ni escape en la consulta SQL.

#### 💥 Explotación:
1. **Bypass / Extracción Total (Tautología):**
   ```bash
   curl "http://localhost:3000/products/search?q=%27%20OR%20%271%27=%271"
   ```
2. **Exfiltración de Credenciales de Usuarios vía UNION SELECT:**
   ```bash
   curl "http://localhost:3000/products/search?q=%27%20UNION%20SELECT%20id,%20username%20||%20%27:%27%20||%20password,%20role,%200,%200,%20email%20FROM%20users%20--"
   ```

#### 🛡️ Remediación Segura:
```javascript
app.get('/products/search', async (req, res) => {
  // Sentencias preparadas con parámetros vinculados (Prepared Statements)
  const stmt = db.prepare("SELECT * FROM products WHERE name LIKE ?");
  const results = stmt.all(`%${req.query.q || ''}%`);
  res.json(results);
});
```

---

### Reto 4: Importar Foto de Perfil
* **Endpoint:** `POST /avatar/import`
* **Vulnerabilidad:** **A10:2021 – Server-Side Request Forgery (SSRF)**
* **Control ISO 27001:** *A.8.20 Seguridad en redes* y *A.8.26 Requisitos de seguridad de las aplicaciones*

#### ❌ Código Vulnerable a Propósito:
```javascript
app.post('/avatar/import', auth, async (req, res) => {
  const img = await fetch(req.body.url);
  await saveAvatar(req.user.id, await img.arrayBuffer());
  res.sendStatus(201);
});
```
* **Fallo:** El backend realiza peticiones HTTP a cualquier URL provista por el cliente, permitiendo acceder a redes internas, `localhost`, interfaces de metadatos de nube (`http://169.254.169.254`) o servicios no expuestos a internet.

#### 💥 Explotación:
Solicitar al servidor que extraiga los secretos internos de la intranet alojados en `/internal/system-info`:
```bash
curl -X POST http://localhost:3000/avatar/import \
  -H "Authorization: Bearer token-bob-789" \
  -H "Content-Type: application/json" \
  -d "{\"url\": \"http://localhost:3000/internal/system-info\"}"
```
Luego inspeccionar el contenido capturado en el perfil del usuario:
```bash
curl http://localhost:3000/avatar/3
```

#### 🛡️ Remediación Segura:
```javascript
const ipaddr = require('ipaddr.js'); // Librería estándar para inspección de IPs

app.post('/avatar/import', auth, async (req, res) => {
  const parsed = new URL(req.body.url);
  
  // 1. Forzar únicamente HTTPS
  if (parsed.protocol !== 'https:') {
    return res.status(400).json({ error: 'Solo se admite protocolo HTTPS seguro' });
  }

  // 2. Comprobar dominios permitidos (Lista blanca)
  const ALLOWED_HOSTS = ['cdn.empresa.com', 'images.unsplash.com'];
  if (!ALLOWED_HOSTS.includes(parsed.hostname)) {
    return res.status(400).json({ error: 'Dominio no autorizado' });
  }

  // 3. Bloquear rangos de IP privadas / localhost / loopback antes del fetch
  // ...
  const img = await fetch(parsed.toString());
  // ...
});
```

---

### Reto 5: Manejo de Errores
* **Middleware:** `app.use((err, req, res, next) => ...)`
* **Vulnerabilidad:** **A05:2021 – Security Misconfiguration / Information Disclosure**
* **Control ISO 27001:** *A.8.28 Desarrollo seguro* y *A.8.24 Uso de criptografía / Protección de datos sensibles*

#### ❌ Código Vulnerable a Propósito:
```javascript
app.use((err, req, res, next) => {
  res.status(500).json({ error: err.message, stack: err.stack });
});
```
* **Fallo:** Expone directamente `err.stack` y `err.message` al cliente. Revela rutas de disco locales (`C:\Users\...`), estructura de archivos, nombres de librerías y datos de conexión de bases de datos.

#### 💥 Explotación:
Enviar una comilla no cerrada en la búsqueda para romper el parser SQL (`/products/search?q=' OR`), o invocar `/api/trigger-error`:
```bash
curl "http://localhost:3000/products/search?q=%27%20OR"
```
```bash
curl "http://localhost:3000/api/trigger-error"
```

#### 🛡️ Remediación Segura:
```javascript
app.use((err, req, res, next) => {
  // 1. Registrar el stack trace de forma privada en el servidor o sistema SIEM
  console.error('[SERVER ERROR LOG]', err);

  // 2. Responder al cliente de forma opaca y controlada sin detalles internos
  res.status(500).json({
    error: 'Ocurrió un error inesperado al procesar la solicitud.',
    incident_id: crypto.randomUUID()
  });
});
```

---

## 🛠️ Herramientas de Apoyo en el Laboratorio

* **Panel Gráfico Interactivo:** Accede a [http://localhost:3000](http://localhost:3000) para probar con un clic la suplantación de identidades, visualizador de inyecciones y vista previa de SSRF.
* **Restauración en Caliente:** Puedes reiniciar la base de datos a su estado original en cualquier momento con `POST /api/reset-db` o desde el botón en la cabecera web.

---

## 🥋 Katas de Seguridad por Consola (CLI)

El laboratorio incluye un entrenador interactivo en terminal diseñado para practicar la identificación de fallos, auditoría con `curl` y validación de remediaciones en código.

### 1. Menú interactivo:
```bash
npm run katas
# O directamente:
./scripts/run-katas.sh         # Linux / macOS / Git Bash
.\scripts\run-katas.ps1        # Windows PowerShell
```

### 2. Ejecutar una Kata individual:
```bash
npm run kata 1     # Kata 1: BOLA / IDOR en /orders/:id
npm run kata 2     # Kata 2: Broken Function Auth en DELETE /users/:id
npm run kata 3     # Kata 3: Inyección SQL en /products/search
npm run kata 4     # Kata 4: SSRF en /avatar/import
npm run kata 5     # Kata 5: Fuga de Stack Trace en Manejo de Errores
```

### 3. Modo Verificación de Parches (`--verify`):
Evalúa los 5 controles en tiempo real contra el servidor y entrega una calificación defensiva:
```bash
npm run verify
```
> **Metodología de entrenamiento:** Los estudiantes deben modificar `main.js` aplicando las remediaciones de seguridad y volver a ejecutar `npm run verify` hasta alcanzar el **100% de protección**.

---

## 🔍 Análisis Estático de Código (SAST) con Semgrep

Permite auditar el código fuente de `main.js` sin ejecutarlo para localizar vulnerabilidades según patrones de la norma ISO 27001 y OWASP.

### Reglas aplicadas (`semgrep-rules.yml`):
* `owasp-sqli-string-concatenation`: Detecta concatenación en consultas SQL.
* `owasp-ssrf-unvalidated-fetch`: Detecta peticiones `fetch()` con datos directos del usuario.
* `owasp-error-stack-trace-leak`: Detecta exposición de `err.stack` en respuestas Express.
* `owasp-missing-role-check-delete`: Detecta eliminaciones sensibles sin validación de rol `admin`.

### Comandos de ejecución:
* **En Linux / macOS / Git Bash:**
  ```bash
  npm run sast
  # O directamente:
  ./scripts/run-sast.sh
  ```
* **En Windows PowerShell:**
  ```powershell
  .\scripts\run-sast.ps1
  ```

> **Nota:** El script detecta automáticamente si tienes `semgrep` instalado en tu sistema (`pip install semgrep`). De lo contrario, utiliza automáticamente la imagen oficial de Docker `semgrep/semgrep`.

### Reportes generados:
* 📄 `reports/sast-semgrep.txt` (Reporte legible en texto plano)
* 📊 `reports/sast-semgrep.json` (Datos estructurados para pipelines CI/CD)

---

## 🌐 Análisis Dinámico de Seguridad (DAST) con OWASP ZAP

Realiza un escaneo de seguridad en caliente (DAST) contra los endpoints activos de la aplicación monolítica (`http://localhost:3000`).

### Comandos de ejecución:
> **Importante:** Asegúrate de tener el monolito corriendo en otra terminal (`npm start`).

* **En Linux / macOS / Git Bash:**
  ```bash
  npm run dast
  # O directamente:
  ./scripts/run-dast.sh
  ```
* **En Windows PowerShell:**
  ```powershell
  .\scripts\run-dast.ps1
  ```

> **Mecanismo:** El script lanza el contenedor oficial de OWASP ZAP (`ghcr.io/zaproxy/zaproxy:stable`) ejecutando `zap-baseline.py` contra `http://host.docker.internal:3000`.

### Reportes generados:
* 🌐 `reports/zap-report.html` (Dashboard web interactivo con alertas de vulnerabilidades, nivel de riesgo y remediaciones recomendadas)
* 📊 `reports/zap-report.json` (Reporte detallado en formato JSON)
