const express = require('express');
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const SESSION_FILE = path.join(__dirname, 'outlook-session.json');
const PORT = 3001;
const SCREENSHOTS_DIR = path.join(__dirname, 'screenshots');
if (!fs.existsSync(SCREENSHOTS_DIR)) fs.mkdirSync(SCREENSHOTS_DIR);

let browser = null;
let context = null;
let mainPage = null;

// URL completa con login_hint (la que te funcionó)
const OUTLOOK_URL = 'https://outlook.office.com/mail/?deeplink=mail%2F&login_hint=O.CiQ4ODg3OWVjMi1jZTVlLTQzYTctYTI2NS1kZTAwYTQzZTJjOTkSJDQ2YmIyMmI4LTRjMmMtNDBmZi04MzYwLTdiNjMzNDgyMTI3ORoVNDYyOTUxODJAY2xhcm8uY29tLmNvIGo%3D';

// Captura inicial de sesión (usando lanzamiento directo de Edge)
async function capturarSesion() {
  console.log('🔐 No hay sesión guardada. Abriendo Edge para login manual...');
  try {
    // Lanzar Edge visible (no headless)
    const browserTemp = await chromium.launch({
      channel: 'msedge',
      headless: false,
      args: ['--start-maximized']
    });
    const contextTemp = await browserTemp.newContext();
    const page = await contextTemp.newPage();
    
    console.log('⏳ Navegando a Outlook...');
    // Navegar con un timeout alto y esperar a que cargue el contenido
    await page.goto(OUTLOOK_URL, { waitUntil: 'networkidle', timeout: 120000 });
    console.log('✅ Página cargada. Ahora inicia sesión manualmente.');
    console.log('⏳ Esperando 120 segundos para que completes el login...');
    await page.waitForTimeout(120000);
    
    // Verificar que la sesión sea válida (buscar el botón "Correo nuevo")
    await page.waitForSelector('[aria-label="Correo nuevo"]', { timeout: 10000 });
    await contextTemp.storageState({ path: SESSION_FILE });
    console.log('✅ Sesión guardada correctamente.');
    await browserTemp.close();
    return true;
  } catch (error) {
    console.error('❌ Error al capturar sesión:', error.message);
    return false;
  }
}

// Inicializar navegador con la sesión guardada
async function initBrowser() {
  if (browser && context && mainPage) return;
  console.log('🌐 Iniciando Edge con sesión guardada...');
  try {
    browser = await chromium.launch({
      channel: 'msedge',
      headless: false,
      args: ['--start-maximized']
    });
    context = await browser.newContext({ storageState: SESSION_FILE });
    mainPage = await context.newPage();
    await mainPage.goto(OUTLOOK_URL, { waitUntil: 'networkidle' });
    console.log('✅ Edge listo y autenticado.');
  } catch (error) {
    console.error('❌ Error al iniciar navegador:', error.message);
    throw error;
  }
}

// --- El resto de funciones (rellenarPara, rellenarAsunto, etc.) son iguales ---
// (Las copio desde la versión anterior para que estén completas)

async function clickCorreoNuevo(page) {
  const selectores = [
    'text="Correo nuevo"',
    'button:has-text("Correo nuevo")',
    'a:has-text("Correo nuevo")',
    '[aria-label="Correo nuevo"]'
  ];
  for (const selector of selectores) {
    try {
      const locator = page.locator(selector).first();
      if (await locator.count() > 0) {
        await locator.click({ timeout: 5000 });
        console.log(`✅ Clic en "Correo nuevo" con: ${selector}`);
        return true;
      }
    } catch (e) {}
  }
  throw new Error('No se encontró el botón "Correo nuevo"');
}

async function rellenarPara(page, emails) {
  if (!emails || emails.length === 0) return;
  const paraInput = await page.waitForSelector('[aria-label="Para"], input[aria-label="Para"]', { timeout: 10000 });
  await paraInput.click();
  await paraInput.fill('');
  await page.waitForTimeout(500);
  for (let i = 0; i < emails.length; i++) {
    const email = emails[i];
    await paraInput.fill(email);
    await page.waitForTimeout(500);
    await paraInput.press('Enter');
    console.log(`📧 Añadido destinatario ${i+1}: ${email}`);
    await page.waitForTimeout(800);
  }
  await paraInput.press('Tab');
  await page.waitForTimeout(500);
  console.log(`✅ Total destinatarios añadidos: ${emails.length}`);
}

async function rellenarAsunto(page, subject) {
  const asuntoInput = await page.waitForSelector('[aria-label="Agregar un asunto"], input[aria-label="Asunto"]', { timeout: 5000 });
  await asuntoInput.fill(subject);
  await asuntoInput.press('Tab');
  console.log(`📝 Asunto: ${subject}`);
}

async function rellenarCuerpo(page, htmlContent) {
  await page.waitForTimeout(2000);
  let editor = null;
  const selectoresEditor = [
    'div[contenteditable="true"][aria-label*="Cuerpo"]',
    'div[contenteditable="true"][aria-label*="message body"]',
    'div[contenteditable="true"][role="textbox"]',
    'iframe[aria-label*="editor"]',
    'iframe[title*="editor"]'
  ];
  for (const selector of selectoresEditor) {
    if (selector.includes('iframe')) {
      const iframe = await page.$(selector);
      if (iframe) {
        const frame = await iframe.contentFrame();
        if (frame) {
          editor = await frame.$('body');
          if (editor) break;
        }
      }
    } else {
      editor = await page.$(selector);
      if (editor) break;
    }
  }
  if (!editor) {
    editor = await page.$('div[contenteditable="true"]');
  }
  if (!editor) {
    const screenshot = path.join(SCREENSHOTS_DIR, `no_editor_${Date.now()}.png`);
    await page.screenshot({ path: screenshot, fullPage: true });
    throw new Error(`No se encontró el editor. Captura: ${screenshot}`);
  }
  await editor.evaluate(el => el.innerHTML = '');
  await editor.evaluate((el, content) => el.innerHTML = content, htmlContent);
  console.log(`✏️ Contenido HTML insertado.`);
}

// Envío completo
async function enviarCorreo({ to, subject, html }) {
  if (!mainPage) await initBrowser();
  const page = mainPage;
  try {
    // Asegurar que estamos en la bandeja principal
    if (!page.url().includes('outlook.office.com/mail')) {
      await page.goto(OUTLOOK_URL, { waitUntil: 'networkidle' });
    }
    await page.waitForTimeout(2000);
    await clickCorreoNuevo(page);
    await page.waitForTimeout(3000);
    if (to) await rellenarPara(page, to);
    await rellenarAsunto(page, subject);
    await rellenarCuerpo(page, html);
    const enviarBtn = await page.waitForSelector('button[aria-label="Enviar"], button:has-text("Enviar")', { timeout: 5000 });
    await enviarBtn.click();
    console.log(`✅ Clic en Enviar`);
    await page.waitForTimeout(4000);
    console.log(`✅ Correo enviado a ${to.length} destinatarios.`);
    return { success: true };
  } catch (error) {
    const screenshot = path.join(SCREENSHOTS_DIR, `error_${Date.now()}.png`);
    await page.screenshot({ path: screenshot, fullPage: true });
    console.error(`❌ Error: ${error.message}. Captura: ${screenshot}`);
    throw new Error(`Error: ${error.message}`);
  }
}

// Servidor Express
const app = express();
app.use(express.json());

app.post('/enviar-correo', async (req, res) => {
  const { to, subject, html } = req.body;
  if (!to || !subject || !html) {
    return res.status(400).json({ error: 'Faltan to, subject, html' });
  }
  try {
    const resultado = await enviarCorreo({ to, subject, html });
    res.json({ message: 'Correo enviado', ...resultado });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/health', (req, res) => {
  res.json({ status: 'OK', sessionExists: fs.existsSync(SESSION_FILE) });
});

// Arranque
(async () => {
  try {
    if (!fs.existsSync(SESSION_FILE)) {
      const ok = await capturarSesion();
      if (!ok) {
        console.error('❌ No se pudo capturar la sesión. Saliendo.');
        process.exit(1);
      }
    }
    await initBrowser();
    app.listen(PORT, () => {
      console.log(`\n🚀 API lista en http://localhost:${PORT}`);
      console.log(`📬 POST /enviar-correo`);
      console.log(`🖥️  Edge con Outlook abierto - NO CIERRES LA VENTANA.`);
    });
  } catch (error) {
    console.error('❌ Error crítico:', error.message);
    process.exit(1);
  }
})();

process.on('SIGINT', async () => {
  console.log('\n🔴 Cerrando navegador...');
  if (browser) await browser.close();
  process.exit(0);
});