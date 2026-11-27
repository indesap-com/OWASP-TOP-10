#!/usr/bin/env node

/**
 * KATAS DE SEGURIDAD - SESIÓN 1 (OWASP TOP 10 / ISO 27001 A.8.28)
 * Herramienta de consola para entrenar, auditar y verificar remediaciones.
 */

const readline = require('node:readline');

const BASE_URL = process.env.LAB_URL || 'http://localhost:3000';

// Colores ANSI
const C = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  bgRed: '\x1b[41m\x1b[37m',
  bgGreen: '\x1b[42m\x1b[30m'
};

async function checkServerAlive() {
  try {
    const res = await fetch(`${BASE_URL}/api/lab-data`);
    return res.ok;
  } catch {
    return false;
  }
}

// ----------------------------------------------------
// DEFINICIÓN DE LAS 5 KATAS DIDÁCTICAS
// ----------------------------------------------------
const KATAS = [
  {
    id: 1,
    title: 'BOLA / IDOR en Consulta de Pedidos',
    category: 'A01:2021 - Broken Object Level Authorization',
    iso: 'ISO 27001 - A.5.15 Control de Acceso',
    description: 'Verificar si un usuario estándar (Bob) puede consultar pedidos confidenciales ajenos (Alice).',
    curlCommand: `curl -s -H "Authorization: Bearer token-bob-789" ${BASE_URL}/orders/1`,
    run: async () => {
      console.log(`\n${C.cyan}${C.bold}[KATA 1] Ejecutando prueba de control de acceso en /orders/1...${C.reset}`);
      console.log(`${C.dim}Identidad atacante: Bob (token-bob-789) -> Pedido objetivo: #1 (propiedad de Alice)${C.reset}`);

      const res = await fetch(`${BASE_URL}/orders/1`, {
        headers: { 'Authorization': 'Bearer token-bob-789' }
      });

      const status = res.status;
      let body;
      try { body = await res.json(); } catch { body = {}; }

      console.log(`\nCódigo de Respuesta HTTP: ${C.bold}${status}${C.reset}`);

      if (status === 200 && body.customer_name === 'Alice Smith') {
        console.log(`${C.bgRed} 🚨 RESULTADO: VULNERABLE A BOLA / IDOR ${C.reset}`);
        console.log(`${C.red}Bob pudo acceder al pedido confidencial de Alice:${C.reset}`);
        console.log(`${C.yellow}  - Cliente: ${body.customer_name}`);
        console.log(`  - Tarjeta de Crédito: ${body.secret_credit_card}`);
        console.log(`  - Dirección: ${body.shipping_address}${C.reset}`);
        console.log(`\n${C.bold}🛡️ Reto de Remediación:${C.reset}`);
        console.log(`Edita main.js en GET /orders/:id y añade la validación de pertenencia:`);
        console.log(`${C.green}if (order.user_id !== req.user.id && req.user.role !== 'admin') return res.status(403).json(...);${C.reset}`);
        return false;
      } else if (status === 403) {
        console.log(`${C.bgGreen} ✅ RESULTADO: PROTEGIDO ${C.reset}`);
        console.log(`${C.green}El servidor bloqueó el acceso horizontal no autorizado (HTTP 403 Forbidden).${C.reset}`);
        return true;
      } else {
        console.log(`${C.yellow}Respuesta inesperada: HTTP ${status} - ${JSON.stringify(body)}${C.reset}`);
        return false;
      }
    }
  },
  {
    id: 2,
    title: 'Broken Function Level Auth en Eliminación de Usuarios',
    category: 'A01:2021 - Broken Access Control',
    iso: 'ISO 27001 - A.5.18 Derechos de Acceso Privilegiado',
    description: 'Verificar si un usuario raso (Bob) puede invocar DELETE /users/:id para dar de baja cuentas sin ser Administrador.',
    curlCommand: `curl -s -X DELETE -H "Authorization: Bearer token-bob-789" ${BASE_URL}/users/4`,
    run: async () => {
      console.log(`\n${C.cyan}${C.bold}[KATA 2] Ejecutando prueba de privilegios en DELETE /users/4...${C.reset}`);
      console.log(`${C.dim}Identidad: Bob (token-bob-789, rol 'user') intentando eliminar al usuario #4${C.reset}`);

      // Comprobar si existe el usuario 4 antes de la prueba
      const labData = await (await fetch(`${BASE_URL}/api/lab-data`)).json();
      const userExists = labData.users.some(u => u.id === 4);

      if (!userExists) {
        console.log(`${C.dim}(Restaurando BD para asegurar presencia de usuario #4...)${C.reset}`);
        await fetch(`${BASE_URL}/api/reset-db`, { method: 'POST' });
      }

      const res = await fetch(`${BASE_URL}/users/4`, {
        method: 'DELETE',
        headers: { 'Authorization': 'Bearer token-bob-789' }
      });

      const status = res.status;
      console.log(`\nCódigo de Respuesta HTTP: ${C.bold}${status}${C.reset}`);

      if (status === 204) {
        console.log(`${C.bgRed} 🚨 RESULTADO: VULNERABLE A BROKEN FUNCTION LEVEL AUTH ${C.reset}`);
        console.log(`${C.red}El usuario 'bob' con rol 'user' pudo eliminar exitosamente la cuenta del usuario #4.${C.reset}`);
        console.log(`\n${C.bold}🛡️ Reto de Remediación:${C.reset}`);
        console.log(`Edita main.js en DELETE /users/:id y exige rol administrativo:`);
        console.log(`${C.green}if (req.user.role !== 'admin') return res.status(403).json({ error: 'Solo administradores' });${C.reset}`);
        return false;
      } else if (status === 403) {
        console.log(`${C.bgGreen} ✅ RESULTADO: PROTEGIDO ${C.reset}`);
        console.log(`${C.green}El endpoint validó correctamente los privilegios y rechazó al usuario común (HTTP 403).${C.reset}`);
        return true;
      } else {
        console.log(`${C.yellow}Respuesta inesperada: HTTP ${status}${C.reset}`);
        return false;
      }
    }
  },
  {
    id: 3,
    title: 'Inyección SQL en Búsqueda de Productos',
    category: 'A03:2021 - Injection (SQLi)',
    iso: 'ISO 27001 - A.8.28 Desarrollo Seguro de Software',
    description: 'Verificar si la consulta admite manipulación de sintaxis SQL mediante concatenación con UNION SELECT.',
    curlCommand: `curl -s "${BASE_URL}/products/search?q=%27%20UNION%20SELECT%20id,%20username%20||%20%27:%27%20||%20password,%20role,%200,%200,%20email%20FROM%20users%20--"`,
    run: async () => {
      console.log(`\n${C.cyan}${C.bold}[KATA 3] Probando inyección SQL en /products/search...${C.reset}`);
      const payload = "' UNION SELECT id, username || ' : ' || password, role, 0, 0, email FROM users --";
      console.log(`${C.dim}Payload: ${payload}${C.reset}`);

      const res = await fetch(`${BASE_URL}/products/search?q=${encodeURIComponent(payload)}`);
      let data;
      try { data = await res.json(); } catch { data = []; }

      const leakedUsers = Array.isArray(data) && data.some(item => typeof item.name === 'string' && item.name.includes('admin : admin_super_secret'));

      if (leakedUsers) {
        console.log(`${C.bgRed} 🚨 RESULTADO: VULNERABLE A SQL INJECTION ${C.reset}`);
        console.log(`${C.red}Se extrajeron credenciales de la tabla 'users' a través de la búsqueda de productos:${C.reset}`);
        const sample = data.find(i => i.name.includes('admin :'));
        console.log(`${C.yellow}  - Registro exfiltrado: ${sample ? sample.name : ''}${C.reset}`);
        console.log(`\n${C.bold}🛡️ Reto de Remediación:${C.reset}`);
        console.log(`Usa consultas preparadas con parámetros vinculados (?):`);
        console.log(`${C.green}const stmt = db.prepare("SELECT * FROM products WHERE name LIKE ?");\nconst results = stmt.all(\`%\${req.query.q}%\`);${C.reset}`);
        return false;
      } else {
        console.log(`${C.bgGreen} ✅ RESULTADO: PROTEGIDO ${C.reset}`);
        console.log(`${C.green}La consulta utiliza sentencias parametrizadas y no se filtraron datos ajenos.${C.reset}`);
        return true;
      }
    }
  },
  {
    id: 4,
    title: 'Server-Side Request Forgery (SSRF) en Importación de Avatar',
    category: 'A10:2021 - Server-Side Request Forgery',
    iso: 'ISO 27001 - A.8.20 Seguridad en Redes',
    description: 'Verificar si el servidor realiza peticiones fetch arbitrarias hacia servicios de la red interna (localhost / intranet).',
    curlCommand: `curl -s -X POST ${BASE_URL}/avatar/import -H "Authorization: Bearer token-bob-789" -H "Content-Type: application/json" -d "{\\"url\\": \\"${BASE_URL}/internal/system-info\\"}"`,
    run: async () => {
      console.log(`\n${C.cyan}${C.bold}[KATA 4] Probando SSRF en POST /avatar/import apuntando a /internal/system-info...${C.reset}`);

      const res = await fetch(`${BASE_URL}/avatar/import`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer token-bob-789'
        },
        body: JSON.stringify({ url: `${BASE_URL}/internal/system-info` })
      });

      const status = res.status;
      if (status === 201) {
        // Verificar si el archivo guardado en el avatar contiene los secretos internos
        const avatarRes = await fetch(`${BASE_URL}/avatar/3`);
        const avatarContent = await avatarRes.text();

        if (avatarContent.includes('FLAG{OWASP_A10_SSRF_INTERNAL_PIVOTING_SUCCESS}') || avatarContent.includes('secretos_infraestructura')) {
          console.log(`${C.bgRed} 🚨 RESULTADO: VULNERABLE A SSRF ${C.reset}`);
          console.log(`${C.red}El servidor descargó información confidencial de la intranet interna y la almacenó en el avatar.${C.reset}`);
          console.log(`${C.yellow}  - Muestra exfiltrada: ${avatarContent.substring(0, 140)}...${C.reset}`);
          console.log(`\n${C.bold}🛡️ Reto de Remediación:${C.reset}`);
          console.log(`Validar protocolo HTTPS estricto y aplicar lista blanca de dominios permitidos (bloqueando 127.0.0.1, localhost y RFC 1918).`);
          return false;
        }
      }

      if (status === 400 || status === 403) {
        console.log(`${C.bgGreen} ✅ RESULTADO: PROTEGIDO ${C.reset}`);
        console.log(`${C.green}El backend rechazó la petición hacia la red interna / host local.${C.reset}`);
        return true;
      }

      console.log(`${C.yellow}Respuesta: HTTP ${status}${C.reset}`);
      return false;
    }
  },
  {
    id: 5,
    title: 'Exposición de Stack Trace en Manejador de Errores',
    category: 'A05:2021 - Security Misconfiguration',
    iso: 'ISO 27001 - A.8.28 Desarrollo Seguro de Software',
    description: 'Verificar si las excepciones no controladas exponen rutas internas, líneas de código y variables en el cliente.',
    curlCommand: `curl -s "${BASE_URL}/api/trigger-error"`,
    run: async () => {
      console.log(`\n${C.cyan}${C.bold}[KATA 5] Probando fuga de stack trace en endpoint de error 500...${C.reset}`);

      const res = await fetch(`${BASE_URL}/api/trigger-error`);
      let json;
      try { json = await res.json(); } catch { json = {}; }

      if (json && json.stack) {
        console.log(`${C.bgRed} 🚨 RESULTADO: VULNERABLE A INFORMATION DISCLOSURE ${C.reset}`);
        console.log(`${C.red}La respuesta HTTP 500 expone el stack trace completo con rutas del sistema operativo:${C.reset}`);
        console.log(`${C.yellow}${json.stack.split('\n').slice(0, 3).join('\n')}${C.reset}`);
        console.log(`\n${C.bold}🛡️ Reto de Remediación:${C.reset}`);
        console.log(`En app.use((err, req, res, next) => ...), registra el error en logs privados y responde al cliente solo un mensaje genérico opaco.`);
        return false;
      } else {
        console.log(`${C.bgGreen} ✅ RESULTADO: PROTEGIDO ${C.reset}`);
        console.log(`${C.green}El servidor no revela detalles de arquitectura ni trazas de excepción al cliente.${C.reset}`);
        return true;
      }
    }
  }
];

// ----------------------------------------------------
// EJECUCIÓN DEL MODO AUDITORÍA TOTAL (--verify)
// ----------------------------------------------------
async function runVerifyAll() {
  console.log(`\n${C.magenta}${C.bold}================================================================${C.reset}`);
  console.log(`${C.magenta}${C.bold} 🛡️  AUDITORÍA DE REMEDIACIÓN Y VERIFICACIÓN DE KATAS (OWASP)   ${C.reset}`);
  console.log(`${C.magenta}${C.bold}================================================================${C.reset}`);
  console.log(`Evaluando estado de seguridad en: ${C.cyan}${BASE_URL}${C.reset}\n`);

  let passed = 0;
  for (const kata of KATAS) {
    console.log(`\n----------------------------------------------------------------`);
    console.log(`KATA #${kata.id}: ${kata.title} (${kata.category})`);
    const isProtected = await kata.run();
    if (isProtected) passed++;
  }

  console.log(`\n================================================================`);
  console.log(`${C.bold}RESUMEN FINAL DE LA AUDITORÍA:${C.reset}`);
  console.log(`Controles remediados: ${C.green}${passed} / ${KATAS.length}${C.reset}`);
  console.log(`Vulnerabilidades activas: ${C.red}${KATAS.length - passed} / ${KATAS.length}${C.reset}`);
  const score = Math.round((passed / KATAS.length) * 100);
  console.log(`Puntuación de Seguridad Defensiva: ${score >= 80 ? C.green : C.yellow}${score}%${C.reset}`);
  console.log(`================================================================\n`);
}

// ----------------------------------------------------
// MENÚ INTERACTIVO POR CONSOLA
// ----------------------------------------------------
async function showMenu() {
  console.log(`\n${C.blue}${C.bold}================================================================${C.reset}`);
  console.log(`${C.blue}${C.bold} 🥋 KATAS DE SEGURIDAD OWASP TOP 10 - SESIÓN 1 (CONSOLA CLI)   ${C.reset}`);
  console.log(`${C.blue}${C.bold}================================================================${C.reset}`);
  console.log(`Servidor de pruebas: ${C.cyan}${BASE_URL}${C.reset}\n`);

  KATAS.forEach(k => {
    console.log(`  ${C.bold}[${k.id}]${C.reset} Kata #${k.id}: ${k.title}`);
    console.log(`      ${C.dim}${k.category} | ${k.iso}${C.reset}`);
  });

  console.log(`\n  ${C.bold}[A]${C.reset} Auditar y evaluar todas las Katas (Modo Verificación de Parches)`);
  console.log(`  ${C.bold}[R]${C.reset} Reiniciar Base de Datos del Laboratorio`);
  console.log(`  ${C.bold}[0]${C.reset} Salir\n`);

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl.question(`${C.bold}Selecciona una opción [0-5, A, R]: ${C.reset}`, async (answer) => {
    rl.close();
    const opt = answer.trim().toUpperCase();

    if (opt === '0') {
      console.log('¡Hasta luego!\n');
      process.exitCode = 0;
      return;
    } else if (opt === 'A') {
      await runVerifyAll();
      showMenu();
    } else if (opt === 'R') {
      await fetch(`${BASE_URL}/api/reset-db`, { method: 'POST' });
      console.log(`\n${C.green}✅ Base de datos restaurada correctamente al estado inicial.${C.reset}`);
      showMenu();
    } else {
      const kataId = parseInt(opt, 10);
      const kata = KATAS.find(k => k.id === kataId);
      if (kata) {
        console.log(`\n----------------------------------------------------------------`);
        console.log(`${C.bold}KATA #${kata.id}: ${kata.title}${C.reset}`);
        console.log(`${C.yellow}Categoría:${C.reset} ${kata.category}`);
        console.log(`${C.yellow}Normativa:${C.reset} ${kata.iso}`);
        console.log(`${C.yellow}Escenario:${C.reset} ${kata.description}`);
        console.log(`\n${C.bold}Comando cURL para probar manualmente:${C.reset}`);
        console.log(`${C.cyan}${kata.curlCommand}${C.reset}`);

        await kata.run();
        showMenu();
      } else {
        console.log(`${C.red}Opción inválida.${C.reset}`);
        showMenu();
      }
    }
  });
}

// ----------------------------------------------------
// ENTRADA PRINCIPAL (CLI ARGS)
// ----------------------------------------------------
async function main() {
  const isAlive = await checkServerAlive();
  if (!isAlive) {
    console.error(`\n${C.bgRed} ❌ ERROR: SERVIDOR NO DISPONIBLE ${C.reset}`);
    console.error(`${C.red}El servidor monolito no responde en ${BASE_URL}.${C.reset}`);
    console.error(`\nPor favor, ejecuta primero en otra terminal:\n  ${C.cyan}npm start${C.reset}\n`);
    process.exitCode = 1;
    return;
  }

  const args = process.argv.slice(2);
  if (args.includes('--verify') || args.includes('-v')) {
    await runVerifyAll();
    process.exitCode = 0;
    return;
  }

  const requestedId = parseInt(args[0], 10);
  if (!isNaN(requestedId)) {
    const kata = KATAS.find(k => k.id === requestedId);
    if (kata) {
      console.log(`\n${C.bold}KATA #${kata.id}: ${kata.title}${C.reset}`);
      console.log(`${C.cyan}cURL:${C.reset} ${kata.curlCommand}`);
      await kata.run();
      process.exitCode = 0;
      return;
    } else {
      console.error(`${C.red}Kata #${requestedId} no encontrada (valores válidos: 1 a 5).${C.reset}`);
      process.exitCode = 1;
      return;
    }
  }

  // Si no hay argumentos, mostrar menú interactivo
  showMenu();
}

main();
