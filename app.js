// === UI ===
const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const ctx2d = canvas.getContext('2d');
const btnStart = document.getElementById('btnStart');
const btnStop  = document.getElementById('btnStop');
const statusEl = document.getElementById('status');
const blinkEl  = document.getElementById('blinkCount');
const browEl   = document.getElementById('browCount');
const mouthEl  = document.getElementById('mouthCount');
const apiMsg   = document.getElementById('apiMsg');
document.getElementById('year').textContent = new Date().getFullYear();

// ===== elementos tablero último status =====
const lastUpdateEl = document.getElementById('lastUpdate');
const eyesStateEl  = document.getElementById('eyesState');
const eyesTimeEl   = document.getElementById('eyesTime');
const eyesIdEl     = document.getElementById('eyesId');

const browsStateEl = document.getElementById('browsState');
const browsTimeEl  = document.getElementById('browsTime');
const browsIdEl    = document.getElementById('browsId');

const mouthStateEl = document.getElementById('mouthState');
const mouthTimeEl  = document.getElementById('mouthTime');
const mouthIdEl    = document.getElementById('mouthId');

// === Secciones de reportes (debajo de cámara) ===
const secUltimo    = document.getElementById('sec-ultimo');
const secUltimos5  = document.getElementById('sec-ultimos5');
const secResumen   = document.getElementById('sec-resumen');
const secActividad = document.getElementById('sec-actividad');

// Botones para mostrar secciones
const btnShowUltimo    = document.getElementById('btnShowUltimo');
const btnShowUltimos5  = document.getElementById('btnShowUltimos5');
const btnShowResumen   = document.getElementById('btnShowResumen');
const btnShowActividad = document.getElementById('btnShowActividad');

function showSection(which){
  [secUltimo, secUltimos5, secResumen, secActividad].forEach(s => s.classList.remove('show'));
  if (which === 'ultimo')    secUltimo.classList.add('show');
  if (which === 'ultimos5')  secUltimos5.classList.add('show');
  if (which === 'resumen')   secResumen.classList.add('show');
  if (which === 'actividad') secActividad.classList.add('show');
}

// === Config API (AJUSTA HOST/PUERTO SI CAMBIA) ===
const API_HOST = 'http://127.0.0.1:8015';
const BASE_API = `${API_HOST}/api/v1`;

// Probar /health al cargar
(async function testHealth(){
  try {
    const r = await fetch(`${API_HOST}/health`);
    apiMsg.textContent = r.ok ? 'API lista ✅' : `Health con error (${r.status})`;
  } catch (e) {
    apiMsg.textContent = 'No conecta con la API ❌';
  }
})();

// === Helpers ===
async function postJSON(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type':'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const msg = await res.text().catch(()=> '');
    throw new Error(`HTTP ${res.status} ${msg}`);
  }
  return res.json().catch(()=> ({}));
}
async function getJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
function formatTS(ts) {
  if (!ts) return '—';
  const d = new Date(String(ts).replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return ts;
  return d.toLocaleString();
}
function renderCard(elState, elTime, elId, row) {
  if (!row) {
    elState.textContent = '—';
    elTime.textContent  = '—';
    elId.textContent    = '—';
    return;
  }
  elState.textContent = row.estado ?? '—';
  elTime.textContent  = formatTS(row.fecha_hora);
  elId.textContent    = row.id ?? '—';
}

// --- Helper que prueba múltiples endpoints equivalentes hasta que alguno funcione ---
async function tryEndpoints(paths, paramsQuery = '') {
  let lastErr = null;
  for (const p of paths) {
    const url = `${BASE_API}${p}${paramsQuery}`;
    try {
      const data = await getJSON(url);
      return { url, data };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('No endpoints matched');
}

// ====== Guardar evento específico ======
async function saveEvent(tipo, estado){
  let endpoint = '';
  if (tipo === 'ojos')  endpoint = `${BASE_API}/ojos`;
  if (tipo === 'cejas') endpoint = `${BASE_API}/cejas`;
  if (tipo === 'boca')  endpoint = `${BASE_API}/boca`;
  if (!endpoint) return;

  try {
    apiMsg.textContent = `Guardando ${tipo}:${estado}…`;
    await postJSON(endpoint, { estado, fecha_hora: null }); // BD usa NOW()
    apiMsg.textContent = `OK ${tipo}:${estado} ✔️`;
    fetchLastStatuses();
    fetchLast5All();
  } catch (e) {
    apiMsg.textContent = `Error ${tipo}:${estado}`;
    console.error('API error:', e);
  }
}

// ====== Último status (3 endpoints) ======
async function fetchLastStatuses() {
  try {
    const [ojos, cejas, boca] = await Promise.all([
      getJSON(`${BASE_API}/ojos/ultimo`),
      getJSON(`${BASE_API}/cejas/ultimo`),
      getJSON(`${BASE_API}/boca/ultimo`)
    ]);

    renderCard(eyesStateEl,  eyesTimeEl,  eyesIdEl,  ojos || null);
    renderCard(browsStateEl, browsTimeEl, browsIdEl, cejas || null);
    renderCard(mouthStateEl, mouthTimeEl, mouthIdEl, boca || null);

    lastUpdateEl.textContent = `Actualizado ${new Date().toLocaleTimeString()}`;
  } catch (e) {
    console.warn('No se pudo obtener últimos estados:', e);
    lastUpdateEl.textContent = '—';
  }
}
setInterval(fetchLastStatuses, 5000);
fetchLastStatuses();

// ====== Últimos 5 ======
const list5Ojos  = document.getElementById('list5-ojos');
const list5Cejas = document.getElementById('list5-cejas');
const list5Boca  = document.getElementById('list5-boca');

function renderList5(el, rows) {
  el.innerHTML = '';
  if (!rows || !Array.isArray(rows) || rows.length === 0) {
    el.innerHTML = `<li><span class="small-muted">Sin datos</span></li>`;
    return;
  }
  rows.forEach(r => {
    el.insertAdjacentHTML('beforeend', `
      <li>
        <span class="chip">${(r.estado ?? '—')}</span>
        <span class="small-muted">${formatTS(r.fecha_hora) ?? '—'}</span>
      </li>
    `);
  });
}
async function fetchLast5All(){
  try {
    const ojosRes  = await tryEndpoints(
      ['/ojos/ultimos5', '/ojos/ultimo5', '/ojos/ultimos?n=5', '/ojos/ultimos?n=5&orden=desc']
    );
    const cejasRes = await tryEndpoints(
      ['/cejas/ultimos5','/cejas/ultimo5','/cejas/ultimos?n=5','/cejas/ultimos?n=5&orden=desc']
    );
    const bocaRes  = await tryEndpoints(
      ['/boca/ultimos5', '/boca/ultimo5', '/boca/ultimos?n=5', '/boca/ultimos?n=5&orden=desc']
    );

    renderList5(list5Ojos,  ojosRes.data);
    renderList5(list5Cejas, cejasRes.data);
    renderList5(list5Boca,  bocaRes.data);
  } catch(e){
    console.warn('No se pudieron cargar últimos 5 con ninguna ruta:', e);
    renderList5(list5Ojos,  []);
    renderList5(list5Cejas, []);
    renderList5(list5Boca,  []);
    apiMsg.textContent = 'No se pudo cargar "Últimos 5" (ver consola)';
  }
}
fetchLast5All();
setInterval(fetchLast5All, 7000);

// ====== Resumen del día ======
const repFecha   = document.getElementById('repFecha');
const btnResumen = document.getElementById('btnResumen');
const rOjos   = document.getElementById('r-ojos');
const rCejas  = document.getElementById('r-cejas');
const rBoca   = document.getElementById('r-boca');

function chip(txt){ return `<span class="count-chip">${txt}</span>`; }

async function loadResumenDia(fechaISO){
  if (!fechaISO) return;

  try {
    const { data } = await tryEndpoints(
      ['/reportes/resumen-dia/agrupado', '/reportes/resumen-dia'],
      `?fecha=${encodeURIComponent(fechaISO)}`
    );

    // Normalizar estructura
    const normalize = (objOrArr) => {
      if (Array.isArray(objOrArr)) {
        try { return Object.fromEntries(objOrArr.map(x => [x.estado, x.total])); }
        catch { return {}; }
      }
      return objOrArr || {};
    };

    const ojos  = normalize(data.ojos);
    const cejas = normalize(data.cejas);
    const boca  = normalize(data.boca);

    rOjos.innerHTML  = chip(`<b>Abiertos:</b> ${ojos.abiertos ?? 0}`) + chip(`<b>Cerrados:</b> ${ojos.cerrados ?? 0}`);
    rCejas.innerHTML = chip(`<b>Alzadas:</b> ${cejas.alzadas ?? 0}`) + chip(`<b>Bajadas:</b> ${cejas.bajadas ?? 0}`);
    rBoca.innerHTML  = chip(`<b>Abierta:</b> ${boca.abierta ?? 0}`) + chip(`<b>Cerrada:</b> ${boca.cerrada ?? 0}`);
  } catch(e){
    console.warn('Error resumen día (ninguna ruta respondió):', e);
    rOjos.innerHTML = rCejas.innerHTML = rBoca.innerHTML = '<span class="small-muted">Sin datos</span>';
    apiMsg.textContent = 'No se pudo cargar "Resumen del día" (ver consola)';
  }
}

// seteo de fecha por defecto
(function initFecha(){
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth()+1).padStart(2,'0');
  const dd = String(today.getDate()).padStart(2,'0');
  if (repFecha) repFecha.value = `${yyyy}-${mm}-${dd}`;
})();
btnResumen?.addEventListener('click', ()=> loadResumenDia(repFecha.value));
if (repFecha?.value) loadResumenDia(repFecha.value);

/* ==============  DÍAS CON ACTIVIDAD + EVENTOS DEL DÍA (click)  ============== */

// crea la tarjeta "Días con actividad" y los filtros
function _ensureDaysSummaryCard(){
  if (document.getElementById('daysSummaryCard')) return;

  const main = document.querySelector('main .container') || document.querySelector('main');
  const row = document.createElement('div');
  row.className = 'row mt-4';
  row.innerHTML = `
    <div class="col-12">
      <div class="card p-3" id="daysSummaryCard">
        <div class="d-flex align-items-center justify-content-between mb-2">
          <h5 class="mb-0">Días con actividad</h5>
          <div class="d-flex align-items-center gap-2">
            <input id="daysDesde" type="date" class="form-control form-control-sm" style="width:170px;">
            <input id="daysHasta" type="date" class="form-control form-control-sm" style="width:170px;">
            <button id="daysBuscarBtn" class="btn btn-sm btn-primary">Consultar</button>
          </div>
        </div>
        <hr class="my-2">
        <!-- Aquí pintamos los chips / tabla -->
        <div id="diasActividad"></div>
      </div>
    </div>`;
  main.appendChild(row);

  // tarjeta para VER eventos del día seleccionado
  _ensureEventosDiaCard();

  // por defecto últimos 7 días
  const hoy = new Date();
  const hace7 = new Date(hoy.getTime() - 6*24*60*60*1000);
  document.getElementById('daysHasta').value = hoy.toISOString().slice(0,10);
  document.getElementById('daysDesde').value = hace7.toISOString().slice(0,10);

  document.getElementById('daysBuscarBtn').addEventListener('click', () => {
    const desde = document.getElementById('daysDesde').value || null;
    const hasta = document.getElementById('daysHasta').value || null;
    loadDiasActividad(desde, hasta);
  });
}

// segunda tarjeta: muestra los REGISTROS del día elegido
function _ensureEventosDiaCard(){
  if (document.getElementById('eventosDiaCard')) return;

  const main = document.querySelector('main .container') || document.querySelector('main');
  const row = document.createElement('div');
  row.className = 'row mt-4';
  row.innerHTML = `
    <div class="col-12">
      <div class="card p-3" id="eventosDiaCard">
        <div class="d-flex align-items-center justify-content-between">
          <h5 class="mb-0">Eventos del día</h5>
          <span id="eventosDiaLabel" class="badge rounded-pill bg-secondary">—</span>
        </div>
        <div class="row g-3 mt-2">
          <div class="col-md-4">
            <div class="border rounded p-2 h-100">
              <div class="fw-semibold mb-2">Ojos</div>
              <ul id="evOjos" class="list-unstyled mb-0 small text-muted"><li class="text-muted">—</li></ul>
            </div>
          </div>
          <div class="col-md-4">
            <div class="border rounded p-2 h-100">
              <div class="fw-semibold mb-2">Cejas</div>
              <ul id="evCejas" class="list-unstyled mb-0 small text-muted"><li class="text-muted">—</li></ul>
            </div>
          </div>
          <div class="col-md-4">
            <div class="border rounded p-2 h-100">
              <div class="fw-semibold mb-2">Boca</div>
              <ul id="evBoca" class="list-unstyled mb-0 small text-muted"><li class="text-muted">—</li></ul>
            </div>
          </div>
        </div>
      </div>
    </div>`;
  main.appendChild(row);
}

// helpers
function _dstr(v){ return String(v).slice(0,10); }
function _n(v){ return (typeof v === 'number' && !Number.isNaN(v)) ? v : 0; }

// pinta lista de días (si tu SP devuelve solo fechas -> chips; si trae totales -> tabla con fecha clicable)
function renderDiasActividad(data){
  const box = document.getElementById('diasActividad');
  if (!box) return;

  if (!Array.isArray(data) || data.length === 0){
    box.innerHTML = `<div class="text-muted small">Sin días con actividad</div>`;
    return;
  }

  const row0 = data[0] || {};
  const hasTotals = ('ojos' in row0) || ('cejas' in row0) || ('boca' in row0) || ('total' in row0);

  // ----------- SOLO FECHAS: dibuja chips clicables -----------
  if (!hasTotals){
    box.innerHTML = data.map(r => {
      const dia = _dstr(r.dia || r.fecha || r.day || r.DIA || r);
      return `
        <button
          class="btn btn-light btn-sm me-2 mb-2 border rounded-pill"
          data-dia="${dia}"
          onclick="onSelectDia('${dia}', this)"
        >${dia}</button>`;
    }).join('');
    return;
  }

  // ----------- CON TOTALES: pinta tabla y la fecha es clicable -----------
  const head = `
    <thead>
      <tr>
        <th style="width:160px;">Día</th>
        <th class="text-end">Ojos</th>
        <th class="text-end">Cejas</th>
        <th class="text-end">Boca</th>
        <th class="text-end">Total</th>
      </tr>
    </thead>`;

  const body = data.map(r => {
    const d = _dstr(r.dia);
    const ojos   = _n(r.ojos);
    const cejas  = _n(r.cejas);
    const boca   = _n(r.boca);
    const total  = _n(r.total);
    return `
      <tr>
        <td>
          <button class="btn btn-outline-light btn-sm" onclick="onSelectDia('${d}', this)">${d}</button>
        </td>
        <td class="text-end">${ojos}</td>
        <td class="text-end">${cejas}</td>
        <td class="text-end">${boca}</td>
        <td class="text-end fw-semibold">${total}</td>
      </tr>`;
  }).join('');

  box.innerHTML = `
    <div class="table-responsive">
      <table class="table table-sm table-dark table-striped align-middle mb-0">
        ${head}
        <tbody>${body}</tbody>
      </table>
    </div>`;
}

// estado visual de selección + carga de registros del día
window.onSelectDia = function onSelectDia(fechaISO, btn){
  // resaltar el botón actual (si existe)
  document.querySelectorAll('[data-dia].active').forEach(b => b.classList.remove('active','btn-primary'));
  if (btn && btn.dataset.dia){
    btn.classList.add('active','btn-primary');
  }
  loadEventosDeDia(fechaISO);
};

// pide al backend los registros del día (ojos/cejas/boca con estado/hora/id) y los renderiza
async function loadEventosDeDia(fechaISO){
  const label = document.getElementById('eventosDiaLabel');
  const setEmpty = () => {
    document.getElementById('evOjos').innerHTML  = `<li class="text-muted">—</li>`;
    document.getElementById('evCejas').innerHTML = `<li class="text-muted">—</li>`;
    document.getElementById('evBoca').innerHTML  = `<li class="text-muted">—</li>`;
  };

  label.textContent = fechaISO || '—';
  setEmpty();

  if (!fechaISO) return;

  // intentamos dos rutas posibles; usa la que tengas implementada:
  const urls = [
    `${BASE_API}/reportes/eventos-del-dia?fecha=${fechaISO}`,            // array de {tipo, id, estado, fecha_hora}
    `${BASE_API}/reportes/resumen-dia/detalle?fecha=${fechaISO}`         // alternativa si así la expusiste
  ];

  let data = null;
  for (const u of urls){
    try {
      data = await getJSON(u);
      if (Array.isArray(data)) break;
    } catch (_) { /* intenta la siguiente */ }
  }

  if (!Array.isArray(data) || data.length === 0){
    setEmpty();
    return;
  }

  // agrupa por tipo
  const grupos = { ojos: [], cejas: [], boca: [] };
  for (const r of data){
    const tipo = String(r.tipo || '').toLowerCase();
    if (tipo === 'ojos' || tipo === 'cejas' || tipo === 'boca'){
      grupos[tipo].push(r);
    }
  }

  const pinta = (ulId, items) => {
    const ul = document.getElementById(ulId);
    if (!ul) return;
    if (!items || items.length === 0){
      ul.innerHTML = `<li class="text-muted">—</li>`;
      return;
    }
    ul.innerHTML = items.map(it => {
      const hora = formatTS(it.fecha_hora);
      const est  = it.estado ?? '—';
      const id   = it.id ?? '—';
      return `<li class="mb-1">• <span class="text-light">${est}</span> <span class="text-secondary">(${hora})</span> <span class="text-muted">ID:${id}</span></li>`;
    }).join('');
  };

  pinta('evOjos', grupos.ojos);
  pinta('evCejas', grupos.cejas);
  pinta('evBoca', grupos.boca);
}

// consulta al backend y pinta los días
async function loadDiasActividad(desdeISO, hastaISO){
  const box = document.getElementById('diasActividad');
  if (box) box.innerHTML = `<div class="text-secondary small">Cargando…</div>`;

  try{
    const params = new URLSearchParams();
    if (desdeISO) params.set('desde', desdeISO);
    if (hastaISO) params.set('hasta', hastaISO);

    const url = `${BASE_API}/reportes/resumen-dias` + (params.toString() ? `?${params.toString()}` : '');
    const data = await getJSON(url);
    renderDiasActividad(data);
  }catch(e){
    console.warn('Error cargando días con actividad:', e);
    if (box) box.innerHTML = `<div class="text-danger small">Error al cargar días con actividad</div>`;
  }
}

// === Estado general ===
let stream = null;
let running = false;
let paintLoopId = null;
let mirror = true;
let currentDeviceId = null;

// ====== Controles (selector de cámara + espejo) ======
(function attachControls(){
  document.getElementById('mirrorToggle')?.addEventListener('change', e => { mirror = e.target.checked; });
  populateCameras();
})();

async function populateCameras() {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const cams = devices.filter(d => d.kind === 'videoinput');
    const sel = document.getElementById('cameraSelect');
    if (!sel) return;
    sel.innerHTML = '';
    if (cams.length === 0) {
      sel.innerHTML = `<option value="">No se encontraron cámaras</option>`;
      return;
    }
    cams.forEach((d, i) => {
      const opt = document.createElement('option');
      opt.value = d.deviceId;
      opt.textContent = d.label || `Cámara ${i + 1}`;
      sel.appendChild(opt);
    });
    if (!currentDeviceId) currentDeviceId = cams[0].deviceId;
    sel.value = currentDeviceId;
    sel.onchange = async (e) => {
      currentDeviceId = e.target.value || null;
      if (running) {
        await stopCamera();
        await startCamera();
      }
    };
  } catch (e) {
    console.warn('No se pudieron enumerar cámaras:', e);
  }
}

// ====== MediaPipe FaceMesh ======
const faceMesh = new FaceMesh({
  locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`
});
faceMesh.setOptions({
  maxNumFaces: 1,
  refineLandmarks: true,
  minDetectionConfidence: 0.6,
  minTrackingConfidence: 0.6
});
faceMesh.onResults(onResults);

// ====== LANDMARKS & UTILIDADES ======
const LEFT_EYE  = { left: 33, right: 133, top1: 159, top2: 158, bottom1: 145, bottom2: 153 };
const RIGHT_EYE = { left: 362, right: 263, top1: 386, top2: 385, bottom1: 374, bottom2: 380 };

const LEFT_BROW_POINTS  = [70, 63, 105];
const RIGHT_BROW_POINTS = [300, 293, 334];

const LEFT_EYE_TOP_POINTS  = [159, 158];
const RIGHT_EYE_TOP_POINTS = [386, 385];

const MOUTH_LEFT_CORNER  = 61;
const MOUTH_RIGHT_CORNER = 291;
const MOUTH_TOP_INNER    = 13;
const MOUTH_BOTTOM_INNER = 14;

function dist(a, b){const dx=a.x-b.x,dy=a.y-b.y;return Math.hypot(dx,dy);}
function ear(eye,lm){
  const p1=lm[eye.left],p4=lm[eye.right],p2=lm[eye.top1],p3=lm[eye.top2],p6=lm[eye.bottom1],p5=lm[eye.bottom2];
  return (dist(p2,p6)+dist(p3,p5))/(2*dist(p1,p4));
}
function avgPoint(lm, idxs){
  let x=0,y=0; for(const i of idxs){ x+=lm[i].x; y+=lm[i].y; }
  const n=idxs.length; return {x:x/n,y:y/n};
}
function eyeWidth(lm, eye){ return dist(lm[eye.left], lm[eye.right]); }
function mouthScoreCombined(lm){
  const left=lm[MOUTH_LEFT_CORNER], right=lm[MOUTH_RIGHT_CORNER];
  const top=lm[MOUTH_TOP_INNER], bottom=lm[MOUTH_BOTTOM_INNER];
  const vert = dist(top, bottom);
  const mouthW = dist(left, right);
  const eyesW = (eyeWidth(lm, LEFT_EYE) + eyeWidth(lm, RIGHT_EYE)) * 0.5;
  return 0.5 * (vert/(mouthW+1e-6)) + 0.5 * (vert/(eyesW+1e-6));
}
function browEyeGap(lm){
  const browL = avgPoint(lm, LEFT_BROW_POINTS);
  const eyeTopL = avgPoint(lm, LEFT_EYE_TOP_POINTS);
  const gapL = Math.abs(browL.y - eyeTopL.y) / (eyeWidth(lm, LEFT_EYE) + 1e-6);
  const browR = avgPoint(lm, RIGHT_BROW_POINTS);
  const eyeTopR = avgPoint(lm, RIGHT_EYE_TOP_POINTS);
  const gapR = Math.abs(browR.y - eyeTopR.y) / (eyeWidth(lm, RIGHT_EYE) + 1e-6);
  return (gapL + gapR) / 2;
}

// ====== Estado de detección ======
let smoothEAR=null, smoothBrow=null, smoothMouthScore=null;
const ALPHA = 0.4;
let blinkCount=0,browCount=0,mouthCount=0;
let eyesClosed=false,browsRaised=false,mouthOpen=false;
let browBaseline=null,mouthBaseline=null,baselineFrames=0;
let eyesOpenStable=0,browCooldown=0;
const OPEN_STABLE_FRAMES=4,BROW_COOLDOWN_FRAMES=6;
let mouthOnStable=0,mouthOffStable=0,mouthCooldown=0;

// ====== Cámara ======
async function startCamera() {
  if (running) return;
  try {
    let constraints = {
      video: currentDeviceId
        ? { deviceId: { exact: currentDeviceId } }
        : { facingMode: { ideal: 'user' }, width: { ideal: 960 }, height: { ideal: 540 } },
      audio: false
    };

    // Fallback si falla con deviceId
    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints);
    } catch (e1) {
      constraints = { video: { facingMode: { ideal: 'user' } }, audio: false };
      stream = await navigator.mediaDevices.getUserMedia(constraints);
      currentDeviceId = null;
      populateCameras();
    }

    video.srcObject = stream;
    await new Promise(res => { video.onloadedmetadata = () => res(); });
    await video.play();

    canvas.width  = video.videoWidth  || 960;
    canvas.height = video.videoHeight || 540;

    const camera = new Camera(video, {
      onFrame: async () => { try { await faceMesh.send({ image: video }); } catch {} },
      width: canvas.width, height: canvas.height
    });
    camera.start();

    const paint = () => {
      ctx2d.save();
      if (mirror) { ctx2d.translate(canvas.width, 0); ctx2d.scale(-1, 1); }
      ctx2d.fillStyle = '#000';
      ctx2d.fillRect(0,0,canvas.width,canvas.height);
      if (video.readyState >= 2) ctx2d.drawImage(video, 0, 0, canvas.width, canvas.height);
      ctx2d.restore();
      paintLoopId = requestAnimationFrame(paint);
    };
    paint();

    running = true;
    btnStart.disabled = true;
    btnStop.disabled = false;
    if (statusEl) statusEl.textContent = 'Cámara encendida';
    populateCameras();
  } catch (err) {
    if (statusEl) statusEl.textContent = 'Error al acceder a la cámara';
    console.error(err);
  }
}

async function stopCamera() {
  if (!running) return;
  running=false;
  btnStart.disabled=false;
  btnStop.disabled=true;
  if (statusEl) statusEl.textContent='Cámara apagada';
  if(paintLoopId){cancelAnimationFrame(paintLoopId);paintLoopId=null;}
  if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}
  ctx2d.clearRect(0,0,canvas.width,canvas.height);

  // reset
  browBaseline=mouthBaseline=null;baselineFrames=0;
  smoothEAR=smoothBrow=smoothMouthScore=null;
  eyesOpenStable=0;browCooldown=0;mouthOnStable=0;mouthOffStable=0;mouthCooldown=0;
}

// ====== Resultados ======
function onResults(results){
  if(!(results.multiFaceLandmarks && results.multiFaceLandmarks.length)){
    if (statusEl) statusEl.textContent='Rostro no detectado';
    return;
  }
  const lm=results.multiFaceLandmarks[0];

  const meanEAR=(ear(LEFT_EYE,lm)+ear(RIGHT_EYE,lm))/2;
  const gapBrow=browEyeGap(lm);
  const mouthScore=mouthScoreCombined(lm);
  smoothEAR=(smoothEAR==null)?meanEAR:smoothEAR*(1-ALPHA)+meanEAR*ALPHA;
  smoothBrow=(smoothBrow==null)?gapBrow:smoothBrow*(1-ALPHA)+gapBrow*ALPHA;
  smoothMouthScore=(smoothMouthScore==null)?mouthScore:smoothMouthScore*(1-ALPHA)+mouthScore*ALPHA;

  const earOn=0.19, earOff=earOn+0.04;
  const baseM=(mouthBaseline??0.22);
  const mouthOn=Math.max(baseM*1.35, baseM+0.035, 0.20);
  const mouthOff=mouthOn-0.02;
  const baseB=(browBaseline??0.55);
  const browOn=Math.max(baseB*1.10, baseB+0.015);
  const browOff=browOn*0.92;

  if(smoothEAR<earOn){eyesOpenStable=0;} else if(smoothEAR>earOff){eyesOpenStable++;}
  if(browCooldown>0)browCooldown--;

  if(!eyesClosed && smoothEAR<earOn){
    eyesClosed = true;
    saveEvent('ojos','cerrados');
  }
  if(eyesClosed && smoothEAR>earOff){
    eyesClosed = false;
    blinkCount++; blinkEl.textContent = blinkCount;
    saveEvent('ojos','abiertos');
    browCooldown = BROW_COOLDOWN_FRAMES;
  }

  if(baselineFrames<30 && eyesOpenStable>=OPEN_STABLE_FRAMES && smoothMouthScore<mouthOn*0.9){
    browBaseline=browBaseline==null?smoothBrow:(browBaseline*0.9+smoothBrow*0.1);
    mouthBaseline=mouthBaseline==null?smoothMouthScore:(mouthBaseline*0.9+smoothMouthScore*0.1);
    baselineFrames++;
  }

  if(!browsRaised && browCooldown===0 && eyesOpenStable>=OPEN_STABLE_FRAMES && smoothBrow>browOn){
    browsRaised=true;
    saveEvent('cejas','alzadas');
  }
  if(browsRaised && smoothBrow<browOff){
    browsRaised=false;
    browCount++; browEl.textContent=browCount;
    saveEvent('cejas','bajadas');
  }

  if(smoothMouthScore>mouthOn){mouthOnStable++; mouthOffStable=0;}
  else if(smoothMouthScore<mouthOff){mouthOffStable++; mouthOnStable=0;}
  else { mouthOnStable=Math.max(0,mouthOnStable-1); mouthOffStable=Math.max(0,mouthOffStable-1); }

  if(!mouthOpen && mouthCooldown===0 && mouthOnStable>=3){
    mouthOpen=true; mouthOnStable=0;
    saveEvent('boca','abierta');
  }
  if(mouthOpen && mouthOffStable>=3){
    mouthOpen=false; mouthOffStable=0;
    mouthCount++; mouthEl.textContent=mouthCount;
    saveEvent('boca','cerrada');
    mouthCooldown=6;
  }
  if(mouthCooldown>0) mouthCooldown--;

  // Overlay
  ctx2d.save();
  if (mirror) { ctx2d.translate(canvas.width, 0); ctx2d.scale(-1, 1); }
  ctx2d.fillStyle = '#00e5ff';
  for (let i = 0; i < lm.length; i++) {
    const x = lm[i].x * canvas.width;
    const y = lm[i].y * canvas.height;
    ctx2d.beginPath();
    ctx2d.arc(x, y, 1.5, 0, Math.PI*2);
    ctx2d.fill();
  }
  ctx2d.restore();

  if (statusEl) statusEl.textContent = `Rostro detectado • EAR=${smoothEAR.toFixed(3)} • Boca=${smoothMouthScore.toFixed(3)} • GAP=${smoothBrow.toFixed(3)}`;
}

// ====== Botones ======
btnStart.addEventListener('click', startCamera);
btnStop.addEventListener('click', stopCamera);
window.addEventListener('beforeunload', stopCamera);

// Mostrar secciones desde el panel
btnShowUltimo?.addEventListener('click', ()=> showSection('ultimo'));
btnShowUltimos5?.addEventListener('click', ()=> showSection('ultimos5'));
btnShowResumen?.addEventListener('click', ()=> showSection('resumen'));
btnShowActividad?.addEventListener('click', ()=> showSection('actividad'));

// ====== Inicialización de datos de secciones ======
(function initData(){
  fetchLastStatuses();
  fetchLast5All();

  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth()+1).padStart(2,'0');
  const dd = String(today.getDate()).padStart(2,'0');
  if (repFecha) {
    repFecha.value = `${yyyy}-${mm}-${dd}`;
    loadResumenDia(repFecha.value);
  }
})();
document.getElementById('btnResumen')?.addEventListener('click', ()=>{
  if (repFecha?.value) loadResumenDia(repFecha.value);
});
document.getElementById('btnActividad')?.addEventListener('click', ()=>{
  const desde = actDesde?.value || '';
  const hasta = actHasta?.value || '';
  loadDiasActividad(desde, hasta);
});
