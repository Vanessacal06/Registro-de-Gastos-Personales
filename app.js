// ─────────────────────────────────────────────
// app.js — Registro de Gastos Personales
// ─────────────────────────────────────────────

const colorCategoria = (cat) => ({
  "Alimentación":    { bg: "#1a3a2a", text: "#34d9a4" },
  "Transporte":      { bg: "#1a2a3a", text: "#4f8ef7" },
  "Entretenimiento": { bg: "#2f1a2f", text: "#c97ef7" },
  "Salud":           { bg: "#3a1a1a", text: "#e55b5b" },
  "Educación":       { bg: "#3a2e1a", text: "#f7a34f" },
  "Hogar":           { bg: "#1a2e1a", text: "#7fd946" },
  "Otros":           { bg: "#252535", text: "#8899bb" }
}[cat] || { bg: "#252535", text: "#8899bb" });

let gastos = [];
let sueldo = 0; // NUEVA VARIABLE: Estado del sueldo
let filtro = "Todas";
let nextId = 100;

// ── CARGA DE DATOS ──
const cargarDatos = async () => {
  const guardados = localStorage.getItem("gastos_ejercicio");
  const sueldoGuardado = localStorage.getItem("sueldo_ejercicio"); // Cargar sueldo

  // Cargar sueldo si existe
  if (sueldoGuardado) {
    sueldo = parseFloat(sueldoGuardado);
    document.getElementById("inp-sueldo").value = sueldo; // Actualizar input visualmente
  }

  if (guardados) {
    return JSON.parse(guardados);
  }

  try {
    const respuesta = await fetch("gastos.json");
    if (!respuesta.ok) throw new Error("No se pudo cargar gastos.json");
    const datos = await respuesta.json();
    return datos;
  } catch (error) {
    console.error("Error cargando datos:", error);
    return [];
  }
};

const iniciar = async () => {
  gastos = await cargarDatos();
  nextId = Math.max(...gastos.map(g => g.id), 0) + 1;
  const loading = document.getElementById("loading");
  if (loading) loading.style.display = "none";
  renderizar();
};

// ── GUARDAR DATOS (Incluye Sueldo) ──
const guardarJSON = () => {
  localStorage.setItem("gastos_ejercicio", JSON.stringify(gastos));
  localStorage.setItem("sueldo_ejercicio", sueldo); // Guardar sueldo también
};

// ── NUEVA FUNCIÓN: Actualizar Sueldo ──
const actualizarSueldo = () => {
  const inputSueldo = document.getElementById("inp-sueldo");
  const valor = parseFloat(inputSueldo.value);
  
  if (!isNaN(valor) && valor >= 0) {
    sueldo = valor;
    guardarJSON();
    renderizar(); // Recalcular ahorro inmediatamente
  }
};

const formatMonto = (n) => `$${Math.round(n).toLocaleString("es-CO")}`;

const formatFecha = (iso) => {
  const [, m, d] = iso.split("-");
  const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${parseInt(d)} ${meses[parseInt(m) - 1]}`;
};

const hoy = () => new Date().toISOString().split("T")[0];

// ── AGREGAR GASTO ──
const agregarGasto = () => {
  const descripcion = document.getElementById("inp-desc").value.trim();
  const monto = parseFloat(document.getElementById("inp-monto").value);
  const categoria = document.getElementById("inp-cat").value;

  if (!descripcion || isNaN(monto) || monto <= 0) {
    document.getElementById("inp-desc").focus();
    return;
  }

  const nuevoGasto = {
    id: nextId++,
    descripcion,
    monto,
    categoria,
    fecha: hoy()
  };

  gastos.unshift(nuevoGasto);
  guardarJSON();

  document.getElementById("inp-desc").value = "";
  document.getElementById("inp-monto").value = "";
  renderizar();
};

// ── ELIMINAR GASTO ──
const eliminarGasto = (id) => {
  gastos = gastos.filter(g => g.id !== id);
  guardarJSON();
  renderizar();
};

// ── RENDERIZADO PRINCIPAL ──
const renderizar = () => {
  const gastosFiltrados = filtro === "Todas" ? gastos : gastos.filter(g => g.categoria === filtro);

  // 1. Calcular Total Gastos
  const total = gastos.reduce((acum, g) => acum + g.monto, 0);

  // 2. Calcular Ahorro (Sueldo - Gastos)
  const ahorro = sueldo - total;

  // 3. Actualizar DOM de Métricas
  document.getElementById("met-sueldo").textContent = formatMonto(sueldo);
  document.getElementById("met-total").textContent = formatMonto(total);
  document.getElementById("met-count").textContent = gastos.length;
  document.getElementById("met-cats").textContent = [...new Set(gastos.map(g => g.categoria))].length;

  // Mostrar Ahorro con color dinámico (Verde si positivo, Rojo si negativo)
  const ahorroEl = document.getElementById("met-ahorro");
  ahorroEl.textContent = formatMonto(ahorro);
  
  // Quitar clases anteriores y agregar la nueva según el valor
  ahorroEl.classList.remove("green", "red");
  if (ahorro < 0) {
    ahorroEl.classList.add("red");
  } else {
    ahorroEl.classList.add("green");
  }

  // 4. Filtros
  document.getElementById("filtros").innerHTML =
    ["Todas", ...new Set(gastos.map(g => g.categoria))]
      .map(cat => `
        <button class="chip ${filtro === cat ? "active" : ""}" onclick="setFiltro('${cat}')">${cat}</button>
      `).join("");

  // 5. Lista
  document.getElementById("lista").innerHTML =
    gastosFiltrados.length === 0
      ? `<li><p class="empty">No hay gastos en esta categoría.</p></li>`
      : gastosFiltrados.map(g => {
          const c = colorCategoria(g.categoria);
          return `
            <li>
              <span class="cat-badge" style="background:${c.bg}; color:${c.text};">${g.categoria}</span>
              <span class="gasto-desc">${g.descripcion}</span>
              <time class="gasto-fecha" datetime="${g.fecha}">${formatFecha(g.fecha)}</time>
              <strong class="gasto-monto">${formatMonto(g.monto)}</strong>
              <button class="btn-del" onclick="eliminarGasto(${g.id})" title="Eliminar">✕</button>
            </li>
          `;
        }).join("");

  // 6. Distribución
  const totalesPorCat = gastos.reduce((acum, g) => {
    acum[g.categoria] = (acum[g.categoria] || 0) + g.monto;
    return acum;
  }, {});

  document.getElementById("breakdown").innerHTML =
    Object.entries(totalesPorCat)
      .sort(([, a], [, b]) => b - a)
      .map(([cat, subtotal]) => {
        const pct = total > 0 ? Math.round((subtotal / total) * 100) : 0;
        const color = colorCategoria(cat).text;
        return `
          <li>
            <p class="cat-row-label">
              <span>${cat}</span>
              <span>${formatMonto(subtotal)} — <strong>${pct}%</strong></span>
            </p>
            <meter class="barra" value="${pct}" min="0" max="100" title="${cat}: ${pct}%" data-color="${color}" aria-label="${cat} ${pct}%"></meter>
          </li>
        `;
      }).join("");

  aplicarColoresMeter();
};

// ── COLORES METER ──
const estiloMeter = document.createElement("style");
document.head.appendChild(estiloMeter);

const aplicarColoresMeter = () => {
  estiloMeter.textContent = "";
  document.querySelectorAll("meter.barra[data-color]").forEach(m => {
    const id = `meter-${Math.random().toString(36).slice(2, 7)}`;
    m.id = id;
    estiloMeter.textContent += `
      #${id}::-webkit-meter-optimum-value { background: ${m.dataset.color}; }
      #${id}::-moz-meter-bar { background: ${m.dataset.color}; }
    `;
  });
};

const setFiltro = (cat) => {
  filtro = cat;
  renderizar();
};

iniciar();