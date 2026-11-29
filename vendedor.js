const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbw7gnp6dx6DywtMtapzZttYTWaq1pG43XTNvpExw2IVkARrsHIiXUCSf7MhiizMJpJ9GA/exec';

// Formateador de Pesos Colombianos
const formatterCOP = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 0 });
function formatPesos(amount) { return '$' + formatterCOP.format(amount); }

let pedidos = [];
let pedidosFiltrados = [];
let pedidoAProcesar = null;

async function cargarDatos() {
  try {
    const res = await fetch(`${APPS_SCRIPT_URL}?action=getSellerData&t=${Date.now()}`);
    const data = await res.json();
    
    if (data.status === 'success') {
      document.getElementById('countPendientes').textContent = data.stats.pendientes;
      document.getElementById('countEmpacados').textContent = data.stats.empacados;
      document.getElementById('countVentas').textContent = formatPesos(data.stats.ventasHoy);
      
      pedidos = data.pedidos || [];
      pedidosFiltrados = [...pedidos];
      renderPedidos();
    }
  } catch(e) { console.error("Error al cargar datos:", e); }
}

// LECTOR DE ETIQUETAS ###IMG###
function formatearProductosConImagen(textoProductos, paraTirilla = false) {
  if (!textoProductos) return '';
  
  return textoProductos.split(' | ').map(item => {
    let parts = item.split('###IMG###');
    let texto = parts[0].trim();
    let imagen = parts[1] ? parts[1].trim() : '';
    
    if (!paraTirilla) {
      return `
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:10px; background:rgba(255,255,255,0.05); padding:8px; border-radius:8px;">
          ${imagen ? `<img src="${imagen}" style="width:50px; height:50px; object-fit:cover; border-radius:6px; border:1px solid #e68caf;" onerror="this.style.display='none'">` : ''}
          <span style="font-size:0.95rem; color:#fff; font-weight:500;">${texto}</span>
        </div>
      `;
    } else {
      return `
        <div style="display:flex; align-items:center; gap:10px; margin-bottom:8px; font-size:12px;">
          ${imagen ? `<img src="${imagen}" style="width:40px; height:40px; object-fit:cover; border-radius:4px;" onerror="this.style.display='none'">` : ''}
          <span>${texto}</span>
        </div>
      `;
    }
  }).join('');
}

function renderPedidos() {
  const list = document.getElementById('pedidosList');
  const empty = document.getElementById('emptyState');
  
  if (!pedidosFiltrados.length) { list.innerHTML = ''; empty.style.display = 'block'; return; }
  empty.style.display = 'none';

  list.innerHTML = pedidosFiltrados.map(p => `
    <div class="pedido-card">
      <div class="pedido-top">
        <span class="pedido-id">${p.id}</span>
        <span class="pedido-hora">${p.hora}</span>
      </div>
      <p style="color:#e68caf; font-size:0.85rem; margin-bottom:10px;"><strong>Cliente:</strong> ${p.cliente}</p>
      
      <div class="pedido-productos" style="margin-bottom:15px;">
        ${formatearProductosConImagen(p.productos, false)}
      </div>

      <div class="pedido-totales">
        <span>Total</span>
        <span class="pedido-total-amount">${formatPesos(p.total)}</span>
      </div>
      <button class="btn-empacar" onclick="abrirTirilla(${p.fila}, '${p.id}', '${p.productos}', ${p.subtotal}, ${p.descuento}, ${p.total}, '${p.cliente}', '${p.cel}', '${p.email}', '${p.hora}')">Ver Tirilla / Empacar</button>
    </div>
  `).join('');
}

function abrirTirilla(fila, id, productos, subtotal, descuento, total, cliente, cel, email, hora) {
  pedidoAProcesar = fila;
  const hoy = new Date().toLocaleDateString();
  
  let prodLimpios = productos.replace(/\[Prov: .*?\]/g, '');
  const prodsHTML = formatearProductosConImagen(prodLimpios, true);
  
  let descuentoHTML = descuento > 0 ? `<div style="display:flex; justify-content:space-between;"><span>Descuento:</span><span>-${formatPesos(descuento)}</span></div>` : '';

  document.getElementById('ticketContent').innerHTML = `
    <div style="text-align:center;">
      <h2 style="margin:0;">🌹 SHOP ROSES</h2>
      <p style="margin:5px 0; font-size:12px;">Tienda Física</p>
      <hr style="border-top:1px dashed #000;">
    </div>
    <div style="font-size:12px; margin-bottom:10px;">
      <strong>Ticket:</strong> ${id}<br>
      <strong>Fecha:</strong> ${hoy} ${hora}<br>
      <strong>Cliente:</strong> ${cliente}<br>
      <strong>Cel:</strong> ${cel}
    </div>
    <hr style="border-top:1px dashed #000;">
    <div style="font-size:12px; margin:10px 0;">
      <strong>CANT / DETALLE</strong><br>
      ${prodsHTML}
    </div>
    <hr style="border-top:1px dashed #000;">
    <div style="font-size:13px; margin-top:10px;">
      <div style="display:flex; justify-content:space-between;"><span>Subtotal:</span><span>${formatPesos(subtotal)}</span></div>
      ${descuentoHTML}
    </div>
    <div style="text-align:right; font-size:16px; font-weight:bold; margin-top:10px; border-top:1px dashed #000; padding-top:5px;">
      TOTAL: ${formatPesos(total)}
    </div>
    <div style="text-align:center; font-size:10px; margin-top:20px;">¡Gracias por tu compra!</div>
  `;

  document.getElementById('ticketOverlay').style.display = 'flex';
}

document.addEventListener('DOMContentLoaded', () => {
  const btnCobrar = document.getElementById('btnCobrar');
  if (btnCobrar) {
        btnCobrar.addEventListener('click', async () => {
      if (!pedidoAProcesar) return;
      
      // Preguntamos el nombre del vendedor (solo la primera vez)
      let vendedorName = localStorage.getItem('shoproses_seller_name');
      if (!vendedorName) {
        vendedorName = prompt("Ingresa tu nombre para registrar la venta:");
        if (!vendedorName) return; // Si cancela, no cobra
        localStorage.setItem('shoproses_seller_name', vendedorName);
      }

      btnCobrar.textContent = 'Procesando...'; 
      btnCobrar.disabled = true;

      try {
        const res = await fetch(APPS_SCRIPT_URL, {
          method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'marcarEmpacado', fila: pedidoAProcesar, cobrado: true, vendedor: vendedorName })
        });
        const data = await res.json();
        if (data.status === 'success') {
          alert(`Pedido cobrado por ${vendedorName}. Correo enviado al cliente.`);
          document.getElementById('ticketOverlay').style.display = 'none';
          cargarDatos();
        }
      } catch(e) { alert('Error de conexión.'); } 
      finally { btnCobrar.textContent = '💵 Cobrar y Enviar'; btnCobrar.disabled = false; }
    });
  }
  
  cargarDatos();
  setInterval(() => { if (!document.hidden) { cargarDatos(); } }, 30000);
});
