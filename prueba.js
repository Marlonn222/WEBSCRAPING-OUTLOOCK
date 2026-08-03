const http = require('http');

const destinatarios = [
  'luis.barraganm.ext@claro.com.co',
  'ian.cardona@claro.com.co',
  'lubian.villada@claro.com.co',
  'marlon.abellob.ext@claro.com.co'
];

const asunto = 'Prueba Comunicado ATLAS Mundial';

const contenido = `
⚽⚠️ SEGUIMIENTO TRANSMISIÓN MUNDIAL FIFA 2026 ⚠️⚽

📋 Evento: Partido Mundial FIFA 2026
⚽ Partido: [Equipo A] vs [Equipo B]
⏰ Fecha / Hora: [dd/mm/2026 – hh:mm COT]
🏆 Competencia: Mundial FIFA 2026 – [Fase (Grupos / Octavos / etc.)]
📡 Canal / Señal: [Caracol TV / Canal RCN]
📶 Tipo de prioridad: [Normal / Alto impacto / Partido Colombia / Crítico nacional]
👤 Responsable monitoreo: [Nombre / Área]

📊 INDICADORES DE TRÁFICO Y CALIDAD
📈 Pico de tráfico total: [xx] Gbps
📈 Pico CDN Akamai: [xx] Gbps / [xx]%
📈 Pico Broadpeak Soledad: [xx] Gbps
📈 Pico Broadpeak OCI: [xx] Gbps
📈 Tráfico Global CDN Broadpeak: [xx] Gbps
📈 Tráfico Akamai Global: [xx] Gbps

⚠️ EVENTOS RELEVANTES
🔸 Errores 4xx/5xx: [Sí / No]
📝 Calidad señal A/V: [Normal / Degradada / Recuperada]
`;

// Convertir saltos de línea a <br> y espacios a &nbsp; (opcional) para mantener formato en HTML
const htmlContent = contenido
  .replace(/\n/g, '<br>')           // saltos de línea
  .replace(/ /g, '&nbsp;')          // espacios fijos (opcional, para que no se colapsen)
  .replace(/⚠️/g, '⚠️')   // aseguramos emojis
  .replace(/⚽/g, '⚽')
  .replace(/📋/g, '📋')
  .replace(/⏰/g, '⏰')
  .replace(/🏆/g, '🏆')
  .replace(/📡/g, '📡')
  .replace(/📶/g, '📶')
  .replace(/👤/g, '👤')
  .replace(/📊/g, '📊')
  .replace(/📈/g, '📈')
  .replace(/⚠️/g, '⚠️')
  .replace(/🔸/g, '🔸')
  .replace(/📝/g, '📝');

const postData = JSON.stringify({
  to: destinatarios,
  subject: asunto,
  html: `<div style="font-family: Arial, sans-serif;">${htmlContent}</div>`
});

const options = {
  hostname: 'localhost',
  port: 3001,
  path: '/enviar-correo',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(postData)
  }
};

const req = http.request(options, (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    console.log(`📡 Código: ${res.statusCode}`);
    try {
      const json = JSON.parse(data);
      console.log('📨 Respuesta:', json);
    } catch(e) {
      console.log('Respuesta raw:', data);
    }
  });
});

req.on('error', (e) => {
  console.error('❌ Error de conexión:', e.message);
  console.error('¿Está el servidor de correo (app.js) ejecutándose en el puerto 3001?');
});

req.write(postData);
req.end();