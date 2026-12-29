(() => {
  const D = window.VENTA;
  const C = D.config;
  const ICON = window.ICONOS;
  const $ = (sel, root = document) => root.querySelector(sel);
  // Movimiento reducido: se respeta en vivo (si la persona lo activa con la página abierta, también)
  const movReducido = matchMedia("(prefers-reduced-motion: reduce)");
  let reduceMotion = movReducido.matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const EASE_OUT = getComputedStyle(document.documentElement).getPropertyValue("--ease-out").trim(); // misma curva que el CSS
  const fmt = (n) => "$" + Math.round(n).toLocaleString("es-CO");
  // iOS solo aplica :active (la respuesta al tocar) si la página escucha toques
  document.addEventListener("touchstart", () => {}, { passive: true });
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const todos = [...D.componentes, ...D.perifericos];
  const ref = (c) => (c.precioReferencia || 0) * (c.cantidad || 1);
  const titulo = (c) => (c.cantidad > 1 ? `${c.cantidad}× ` : "") + c.nombre;
  const esPeri = (c) => D.perifericos.includes(c);
  // La torre se vende completa; cada periférico, por separado
  const vendida = (c) => !!c.vendido || (!esPeri(c) && !!C.torreVendida);
  const torreRef = D.componentes.reduce((s, c) => s + ref(c), 0);
  const precio = C.precioTorre;
  const ahorro = precio ? Math.max(0, torreRef - precio) : 0;
  const ahorroPct = precio && torreRef ? Math.round((ahorro / torreRef) * 100) : 0;
  const periDisponibles = D.perifericos.filter((c) => c.precioVenta && !c.vendido);
  const periDesde = periDisponibles.length ? Math.min(...periDisponibles.map((c) => c.precioVenta)) : 0;
  const cu = (c) => (c.cantidad > 1 ? " c/u" : "");
  // Precio especial por todo: solo si la torre y todos los periféricos siguen disponibles
  const sueltoTodo = (precio || 0) + D.perifericos.reduce((s, c) => s + (c.precioVenta || 0) * (c.cantidad || 1), 0);
  const todoDisponible = !!precio && !C.torreVendida && D.perifericos.every((c) => c.precioVenta && !c.vendido);
  const precioTodo = todoDisponible && C.precioTodo && C.precioTodo < sueltoTodo ? C.precioTodo : 0;
  const ahorroTodo = precioTodo ? sueltoTodo - precioTodo : 0;

  // Precio de cada pieza dentro de la torre: el mismo descuento para todas, proporcional a su
  // valor de referencia. Se redondea a centenas repartiendo el sobrante para que la suma dé
  // exactamente el precio de la torre.
  const enTorre = new Map();
  if (precio && torreRef) {
    const con = D.componentes.filter((c) => ref(c) > 0);
    const partes = con.map((c) => ({ c, x: (ref(c) * precio) / torreRef / 100 }));
    let sobra = Math.round(precio / 100) - partes.reduce((s, p) => s + Math.floor(p.x), 0);
    [...partes].sort((a, b) => (b.x % 1) - (a.x % 1)).forEach((p) => (p.extra = sobra-- > 0 ? 1 : 0));
    partes.forEach((p) => enTorre.set(p.c.id, (Math.floor(p.x) + p.extra) * 100));
  }
  // Bloque de precio de una pieza, con la referencia tachada debajo:
  // las de la torre muestran su parte del precio de la torre; los periféricos, su precio de venta
  const precioPieza = (c, etiquetaRef) => {
    if (esPeri(c) && c.precioVenta) {
      const nota = c.cantidad > 1 ? ` · c/u · ${c.cantidad} disponibles` : "";
      return `<small>Precio${nota}</small>${fmt(c.precioVenta)}<span class="card__ref">${etiquetaRef} <s>${fmt(c.precioReferencia)}</s>${cu(c)}</span>`;
    }
    if (enTorre.has(c.id)) return `<small>En la torre</small>${fmt(enTorre.get(c.id))}<span class="card__ref">${etiquetaRef} <s>${fmt(ref(c))}</s></span>`;
    return null;
  };

  /* ---------- Toast ---------- */
  const toast = (msg) => {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("show"), 2600);
  };

  /* ---------- WhatsApp ---------- */
  const waValido = /^\d{8,15}$/.test(C.whatsapp || "");
  const waLink = (extra = "") =>
    `https://wa.me/${C.whatsapp}?text=${encodeURIComponent(C.mensajeWhatsapp + (extra ? " " + extra : ""))}`;
  // Mensaje propio para pedir la torre o un periférico concreto
  const waPedido = (texto) => `https://wa.me/${C.whatsapp}?text=${encodeURIComponent(`¡Hola! Vi tu página y me interesa: ${texto}. ¿Sigue disponible?`)}`;
  const waTorre = () => waPedido(`la torre RTX 4060 + i5-12600KF${precio ? ` (${fmt(precio)})` : ""}`);
  const waTodo = () => waPedido(`todo el setup: torre + periféricos (${fmt(precioTodo)})`);
  document.querySelectorAll(".js-wa").forEach((a) => {
    if (waValido) a.href = waLink();
    else {
      a.removeAttribute("target");
      a.addEventListener("click", (e) => {
        e.preventDefault();
        toast("Falta configurar el número de WhatsApp en js/data.js");
      });
    }
  });

  /* ---------- Binds simples ---------- */
  document.querySelectorAll("[data-bind]").forEach((el) => (el.textContent = C[el.dataset.bind] || ""));

  /* ---------- Hero ---------- */
  const lineaPeri = precioTodo
    ? `<a class="price__peri" href="#precio">Todo el setup con periféricos por ${fmt(precioTodo)} →</a>`
    : periDesde
    ? `<a class="price__peri" href="#perifericos">Monitores y periféricos por separado, desde ${fmt(periDesde)} →</a>`
    : "";
  $("#heroPrice").innerHTML = C.torreVendida
    ? `<div class="price">
         <span class="price__label">Torre completa</span>
         <strong class="price__big">Vendida</strong>
         ${lineaPeri}
       </div>`
    : precio
    ? `<div class="price">
         <span class="price__label">Precio de la torre completa</span>
         <strong class="price__big">${fmt(precio)}</strong>
         <span class="price__ref">Valor en piezas nuevas: <s>${fmt(torreRef)}</s></span>
         ${ahorro ? `<span class="save-chip">Ahorras ${fmt(ahorro)} · ${ahorroPct}%</span>` : ""}
         ${lineaPeri}
       </div>`
    : `<div class="price">
         <span class="price__label">Valor de referencia de la torre</span>
         <strong class="price__big">${fmt(torreRef)}</strong>
         <span class="price__ref">Precio de venta: consúltalo por WhatsApp</span>
         ${lineaPeri}
       </div>`;

  // Cada chip lleva a la tarjeta de su pieza (los periféricos van con borde punteado)
  const chip = (c) =>
    `<li${D.perifericos.includes(c) ? ` class="is-peri"` : ""}><a href="#pieza-${c.id}" data-ir="${c.id}" aria-label="Ver ${esc(c.nombre)}">${esc(c.corto)}</a></li>`;
  $("#heroChips").innerHTML = todos.map(chip).join("");

  // Parallax de la torre
  const tower = $("#tower");
  if (matchMedia("(pointer:fine)").matches) {
    addEventListener("pointermove", (e) => {
      if (reduceMotion) return;
      const x = e.clientX / innerWidth - 0.5;
      const y = e.clientY / innerHeight - 0.5;
      tower.style.setProperty("--ty", `${-22 + x * 18}deg`);
      tower.style.setProperty("--tx", `${6 - y * 10}deg`);
    });
  }

  /* ---------- Visual de producto (imagen con respaldo) ---------- */
  const visual = (c, cls = "") =>
    `<div class="visual ${cls}" data-id="${c.id}">
       <div class="visual__icon">${ICON[c.id] || ""}</div>
       <img src="${esc(c.imagen)}" alt="${esc(c.nombre)}" loading="lazy" onload="this.parentNode.classList.add('has-img')" onerror="this.remove()">
     </div>`;

  /* ---------- Explosión del build ---------- */
  const explode = $("#build");
  const stage = $("#explodeStage");
  const lines = $("#explodeLines");
  const partes = D.componentes.filter((c) => c.id !== "cpu");
  const nodes = partes.map((c, i) => {
    const n = document.createElement("button");
    n.type = "button";
    n.className = "node";
    n.style.setProperty("--i", i);
    n.innerHTML = `<span class="node__icon">${ICON[c.id] || ""}</span>
      <span class="node__txt"><small>${esc(c.categoria)}</small><strong>${esc(c.corto)}</strong></span>`;
    n.setAttribute("aria-label", `Ir a ${c.nombre}`);
    n.addEventListener("click", () => irAPieza(c.id));
    stage.appendChild(n);
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    lines.appendChild(line);
    return { el: n, line, spin: (i % 2 ? 1 : -1) * (20 + i * 9) };
  });
  const cpu = D.componentes.find((c) => c.id === "cpu");
  // Con movimiento reducido el build ya aparece desarmado: no hay nada que deslizar
  const etiquetaBuild = $("#build .eyebrow"), etiquetaOriginal = etiquetaBuild.textContent;
  const ponerEtiqueta = () => (etiquetaBuild.textContent = reduceMotion ? "Toca una pieza para ir a ella" : etiquetaOriginal);
  ponerEtiqueta();
  $("#explodeCore").addEventListener("click", () => irAPieza(cpu.id));

  let geo = null;
  const layout = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    const nw = Math.max(...nodes.map((n) => n.el.offsetWidth)), nh = Math.max(...nodes.map((n) => n.el.offsetHeight));
    const rx = Math.max(60, Math.min(w / 2 - nw / 2 - 4, 470));
    const ry = Math.max(60, Math.min(h / 2 - nh / 2 - 4, 250));
    lines.setAttribute("viewBox", `0 0 ${w} ${h}`);
    const core = $("#explodeCore").offsetHeight;
    const half = Math.ceil(nodes.length / 2);
    const gap = 10;
    // Pantallas angostas: columna arriba y abajo del núcleo en zigzag; si no, elipse
    const vertical = w < 640 && core / 2 + half * (nh + gap) <= h / 2;
    geo = nodes.map((_, i) => {
      if (vertical) {
        const top = i < half, k = top ? half - 1 - i : i - half;
        const dy = core / 2 + gap + nh / 2 + k * (nh + gap);
        const dx = Math.min(24, (w - nw) / 2) * (i % 2 ? 1 : -1);
        return { x: dx, y: top ? -dy : dy, cx: w / 2, cy: h / 2 };
      }
      const a = (i / nodes.length) * Math.PI * 2 - Math.PI / 2 + Math.PI / nodes.length;
      return { x: Math.cos(a) * rx, y: Math.sin(a) * ry, cx: w / 2, cy: h / 2 };
    });
  };

  const renderExplode = () => {
    if (!geo) layout();
    const r = explode.getBoundingClientRect();
    const total = explode.offsetHeight - innerHeight;
    const p = reduceMotion ? 1 : clamp(-r.top / (total || 1));
    $("#explodeBar").style.transform = `scaleX(${p})`;
    nodes.forEach((n, i) => {
      const t = ease(clamp((p - 0.05 - i * 0.05) / 0.55));
      const g = geo[i];
      n.el.style.transform = `translate(-50%,-50%) translate(${g.x * t}px, ${g.y * t}px) rotate(${n.spin * (1 - t)}deg) scale(${0.35 + 0.65 * t})`;
      n.el.style.opacity = clamp(t * 2.2);
      // Mientras la pieza está oculta o saliendo no se puede tocar (si no, tapa al núcleo)
      const listo = t >= 0.9;
      if (n.el.inert === listo) n.el.inert = !listo;
      n.line.setAttribute("x1", g.cx);
      n.line.setAttribute("y1", g.cy);
      n.line.setAttribute("x2", g.cx + g.x * t);
      n.line.setAttribute("y2", g.cy + g.y * t);
      n.line.style.opacity = t * 0.9;
    });
    $("#explodeCore").style.setProperty("--p", p);
  };
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { renderExplode(); ticking = false; });
  };
  addEventListener("scroll", onScroll, { passive: true });
  // Barra superior: la línea de abajo solo aparece cuando hay contenido pasando por detrás
  const nav = $(".nav");
  const marcaNav = () => nav.classList.toggle("is-scrolled", scrollY > 2);
  addEventListener("scroll", marcaNav, { passive: true });
  marcaNav();
  addEventListener("resize", () => { layout(); renderExplode(); });
  if (document.fonts) document.fonts.ready.then(() => { layout(); renderExplode(); });
  layout();
  renderExplode();

  /* ---------- Contadores ---------- */
  // pieza: tarjeta a la que lleva cada estadística
  const stats = [
    { n: 10, suf: "", label: "Núcleos CPU", sub: "6P + 4E", pieza: "cpu" },
    { n: 16, suf: "", label: "Hilos", sub: "hasta 4.9 GHz", pieza: "cpu" },
    { n: 8, suf: " GB", label: "VRAM GDDR6", sub: "RTX 4060", pieza: "gpu" },
    { n: 32, suf: " GB", label: "RAM DDR5", sub: "6000 MHz", pieza: "ram" },
    { n: 7450, suf: "", label: "MB/s lectura", sub: "Samsung 990 PRO", pieza: "ssd" },
    { n: 165, suf: " Hz", label: "2 monitores", sub: "LG UltraGear 24\"", pieza: "monitor" },
  ];
  $("#stats").innerHTML = stats
    .map((s) => `<a class="stat reveal" href="#pieza-${s.pieza}" data-ir="${s.pieza}"><strong data-count="${s.n}" data-suf="${s.suf}">0${s.suf}</strong><span>${s.label}</span><small>${s.sub}</small></a>`)
    .join("");
  const countUp = (el) => {
    const end = +el.dataset.count, suf = el.dataset.suf;
    if (reduceMotion) { el.textContent = end.toLocaleString("es-CO") + suf; return; }
    const t0 = performance.now(), dur = 1400;
    const step = (t) => {
      const k = ease(clamp((t - t0) / dur));
      el.textContent = Math.round(end * k).toLocaleString("es-CO") + suf;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  /* ---------- Botón "Agregar al pedido" (se sincroniza con el carrito) ---------- */
  const botonCarrito = (id, nombre) =>
    `<button class="btn btn--sm btn--cart" type="button" data-cart="${id}" aria-pressed="false" aria-label="Agregar al pedido: ${esc(nombre)}"><span class="btn--cart__add">+ Agregar</span><span class="btn--cart__on">✓ Agregado</span></button>`;

  /* ---------- Tarjetas holográficas ---------- */
  const card = (c, i) => `
    <article class="card reveal ${vendida(c) ? "is-sold" : ""}" id="pieza-${c.id}" data-id="${c.id}">
      <div class="card__inner">
        <div class="card__holo"></div>
        ${visual(c, "card__visual")}
        <div class="card__body">
          <div class="card__tags"><span class="tag">${esc(c.categoria)}</span>${c.destacado ? `<span class="tag tag--hl">${esc(c.destacado)}</span>` : ""}</div>
          <h3>${esc(titulo(c))}</h3>
          <ul class="card__specs">${c.specs.slice(0, 3).map(([k, v]) => `<li><span>${esc(k)}</span><b>${esc(v)}</b></li>`).join("")}</ul>
          <div class="card__foot">
            <div class="card__price">${precioPieza(c, "Ref.") || (c.precioReferencia ? `<small>Referencia${c.cantidad > 1 ? ` · ${c.cantidad} unidades` : ""}</small>${fmt(ref(c))}` : `<small>Incluido</small>en la torre`)}</div>
            <div class="card__btns">
              <button class="btn btn--sm btn--ghost" type="button" data-open="${c.id}">Ficha</button>
              ${esPeri(c) && !vendida(c) && c.precioVenta
                ? botonCarrito(c.id, c.nombre)
                : `<a class="btn btn--sm btn--link" href="${esc(c.link)}" target="_blank" rel="noopener" aria-label="Página oficial de ${esc(c.nombre)}">Oficial ↗</a>`}
            </div>
          </div>
        </div>
        ${vendida(c) ? `<div class="sold">VENDIDO</div>` : ""}
      </div>
    </article>`;
  if (precio && !C.torreVendida)
    $("#torreCta").innerHTML = `${botonCarrito("torre", "Torre completa")}<span class="muted small">La torre se vende completa: <b>${fmt(precio)}</b></span>`;
  $("#cardsComponentes").innerHTML = D.componentes.map(card).join("");
  $("#cardsPerifericos").innerHTML = D.perifericos.map(card).join("");

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-open]");
    if (b) openModal(todos.find((c) => c.id === b.dataset.open));
  });

  // Lleva a la tarjeta de una pieza en "Componentes" y la resalta un momento al llegar
  // (la usan los chips del hero y los nodos del build)
  function irAPieza(id) {
    const tarjeta = document.getElementById(`pieza-${id}`);
    if (!tarjeta) return false;
    history.replaceState(null, "", `#pieza-${id}`);
    // Centrada si cabe en pantalla; si no, desde arriba (debajo de la barra)
    const cabe = tarjeta.offsetHeight + 100 < innerHeight;
    tarjeta.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: cabe ? "center" : "start" });
    tarjeta.querySelector("[data-open]")?.focus({ preventScroll: true });
    let listo = false;
    const resalta = () => {
      if (listo) return;
      listo = true;
      removeEventListener("scrollend", resalta);
      tarjeta.classList.add("in", "is-target");
      setTimeout(() => tarjeta.classList.remove("is-target"), 1600);
    };
    if ("onscrollend" in window && !reduceMotion) {
      addEventListener("scrollend", resalta, { once: true });
      setTimeout(resalta, 1500); // por si no hubo desplazamiento (ya estaba en pantalla)
    } else resalta();
    return true;
  }

  // Chips del hero y líneas del recibo
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-ir]");
    if (a && irAPieza(a.dataset.ir)) e.preventDefault();
  });

  {
    document.querySelectorAll(".card").forEach((el) => {
      const inner = el.querySelector(".card__inner");
      el.addEventListener("pointermove", (e) => {
        if (e.pointerType === "touch" || reduceMotion) return;
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        inner.style.setProperty("--rx", `${(0.5 - y) * 14}deg`);
        inner.style.setProperty("--ry", `${(x - 0.5) * 16}deg`);
        inner.style.setProperty("--mx", `${x * 100}%`);
        inner.style.setProperty("--my", `${y * 100}%`);
        el.classList.add("is-hover");
      });
      el.addEventListener("pointerleave", () => {
        ["--rx", "--ry", "--mx", "--my"].forEach((p) => inner.style.removeProperty(p));
        el.classList.remove("is-hover");
      });
    });

    // En celular: el brillo holográfico sigue la inclinación del teléfono
    if (matchMedia("(pointer:coarse)").matches && "DeviceOrientationEvent" in window) {
      // Solo se actualizan las tarjetas que están en pantalla, una vez por cuadro
      // (antes se recalculaba toda la página en cada movimiento del teléfono)
      const visibles = new Set();
      const ojo = new IntersectionObserver((entries) =>
        entries.forEach((en) => (en.isIntersecting ? visibles.add(en.target) : visibles.delete(en.target))));
      document.querySelectorAll(".card").forEach((el) => ojo.observe(el));
      let giro = null;
      addEventListener("deviceorientation", (e) => {
        if (e.gamma == null || reduceMotion) return;
        const pendiente = giro;
        giro = { gx: clamp((e.gamma + 30) / 60), gy: clamp((e.beta - 20) / 60) };
        if (pendiente) return;
        requestAnimationFrame(() => {
          const { gx, gy } = giro;
          giro = null;
          visibles.forEach((el) => {
            el.style.setProperty("--gmx", `${gx * 100}%`);
            el.style.setProperty("--gmy", `${gy * 100}%`);
            el.style.setProperty("--grx", `${(0.5 - gy) * 8}deg`);
            el.style.setProperty("--gry", `${(gx - 0.5) * 10}deg`);
          });
        });
      });
    }
  }

  /* ---------- Modal ---------- */
  const modal = $("#modal");
  const enHoja = matchMedia("(max-width: 720px)"); // en celular la ficha es una hoja que sube desde abajo
  let cierre = null;
  // Recuerda dónde se tocó por última vez, para que la ficha nazca desde ahí
  let toque = null;
  addEventListener("pointerdown", (e) => (toque = { x: e.clientX, y: e.clientY, t: e.timeStamp }), { capture: true, passive: true });
  const origenDesde = () => {
    if (enHoja.matches) return;
    const reciente = toque && performance.now() - toque.t < 1500;
    const f = document.activeElement;
    let p = reciente ? toque : null;
    if (!p && f && f !== document.body) { const r = f.getBoundingClientRect(); p = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    if (!p) { modal.style.transformOrigin = ""; return; }
    modal.style.transition = "none";
    modal.style.transform = "none"; // mide la ficha en su lugar final
    const r = modal.getBoundingClientRect();
    modal.style.transformOrigin = `${p.x - r.left}px ${p.y - r.top}px`;
    modal.style.transform = "";
    modal.offsetWidth;
    modal.style.transition = "";
  };
  const abrirModal = () => {
    clearTimeout(cierre); // si se estaba cerrando, vuelve desde donde iba
    if (!modal.open) { modal.showModal(); modal.scrollTop = 0; origenDesde(); modal.offsetWidth; } // reflow: parte del estado cerrado
    modal.classList.add("is-open");
  };
  const cerrarModal = () => {
    if (!modal.open) return;
    modal.classList.remove("is-open");
    clearTimeout(cierre);
    cierre = setTimeout(() => modal.close(), 450); // respaldo por si no llega transitionend
  };
  modal.addEventListener("transitionend", (e) => {
    if (e.target === modal && (e.propertyName === "opacity" || e.propertyName === "transform") && !modal.classList.contains("is-open")) {
      clearTimeout(cierre);
      modal.close();
    }
  });

  // Arrastrar la hoja hacia abajo para cerrarla (celular). Sigue al dedo 1:1;
  // hacia arriba resiste cada vez más; un tirón rápido basta para cerrarla.
  const agarre = $(".modal__grab");
  let arrastre = null;
  const resistencia = (o, d) => (o * d * 0.55) / (d + 0.55 * Math.abs(o));
  agarre.addEventListener("pointerdown", (e) => {
    if (!enHoja.matches) return;
    agarre.setPointerCapture(e.pointerId);
    arrastre = { y0: e.clientY, dy: 0, alto: modal.offsetHeight, muestras: [[e.timeStamp, 0]] };
    modal.style.transition = "none";
  });
  agarre.addEventListener("pointermove", (e) => {
    if (!arrastre) return;
    const dy = e.clientY - arrastre.y0;
    arrastre.dy = dy;
    arrastre.muestras = [...arrastre.muestras.filter(([t]) => e.timeStamp - t < 100), [e.timeStamp, dy]]; // últimos 100ms
    modal.style.transform = `translateY(${dy > 0 ? dy : resistencia(dy, arrastre.alto)}px)`;
  });
  const soltar = (e) => {
    if (!arrastre) return;
    const { dy, alto, muestras } = arrastre;
    arrastre = null;
    // velocidad al soltar (px/ms), con lo que el dedo hizo en los últimos 100ms
    const [t1, y1] = muestras[0], [t2, y2] = muestras[muestras.length - 1];
    const velocidad = e.timeStamp - t1 < 100 && t2 > t1 ? (y2 - y1) / (t2 - t1) : 0;
    const cierra = e.type === "pointerup" && dy > 24 && (dy > alto * 0.3 || velocidad > 0.11);
    modal.style.transition = "";
    // anima desde donde quedó el dedo; con movimiento reducido se desvanece ahí mismo
    if (!(cierra && reduceMotion)) modal.style.transform = "";
    if (cierra) cerrarModal();
  };
  agarre.addEventListener("pointerup", soltar);
  agarre.addEventListener("pointercancel", soltar);
  modal.addEventListener("cancel", (e) => { e.preventDefault(); cerrarModal(); }); // tecla Escape
  const openModal = (c) => {
    if (!c) return;
    const fotos = [c.imagen, ...(c.galeria || [])];
    $("#modalBody").innerHTML = `
      <div class="modal__media">
        ${visual(c, "modal__visual")}
        ${fotos.length > 1 ? `<div class="thumbs">${fotos.map((f, i) => `<button class="thumb${i ? "" : " on"}" type="button" data-foto="${esc(f)}" aria-label="Ver foto ${i + 1}"><img src="${esc(f)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}
      </div>
      <div class="modal__info">
        <span class="tag">${esc(c.categoria)}</span>
        <h3>${esc(titulo(c))}</h3>
        <table class="spec-table">${c.specs.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</table>
        ${c.video ? `<button class="yt" type="button" data-yt="${esc(c.video)}" style="background-image:url(https://i.ytimg.com/vi/${esc(c.video)}/hqdefault.jpg)"><span>▶</span><em>Ver video del producto</em></button>` : ""}
        <div class="modal__foot">
          <div class="card__price">${precioPieza(c, esPeri(c) ? "Precio de referencia" : `Precio de referencia${c.cantidad > 1 ? ` (${c.cantidad} × ${fmt(c.precioReferencia)})` : ""}`) || (c.precioReferencia ? `<small>Precio de referencia${c.cantidad > 1 ? ` · ${c.cantidad} × ${fmt(c.precioReferencia)}` : ""}</small>${fmt(ref(c))}` : `<small>Incluido</small>en la torre`)}${c.fuentePrecio ? `<span class="price-src">Fuente: ${esc(c.fuentePrecio)}</span>` : ""}</div>
          <div class="card__btns">
            <a class="btn btn--sm btn--link" href="${esc(c.link)}" target="_blank" rel="noopener">Página oficial ↗</a>
            ${!waValido || vendida(c) ? ""
              : esPeri(c) && c.precioVenta ? botonCarrito(c.id, c.nombre)
              : `<a class="btn btn--sm btn--wa" href="${waLink(`(Pregunta sobre: ${c.nombre})`)}" target="_blank" rel="noopener">Preguntar</a>`}
          </div>
        </div>
      </div>`;
    abrirModal();
  };
  modal.addEventListener("click", (e) => {
    if (e.target === modal || e.target.closest("[data-close]")) cerrarModal();
    const th = e.target.closest("[data-foto]");
    if (th) {
      const img = modal.querySelector(".modal__visual img");
      if (img) {
        // Carga la foto nueva antes de cambiarla y la funde, en vez de saltar de golpe
        const nueva = new Image();
        nueva.src = th.dataset.foto;
        nueva.decode().catch(() => {}).then(() => {
          img.src = nueva.src;
          img.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 220, easing: EASE_OUT });
        });
      }
      modal.querySelectorAll(".thumb").forEach((t) => t.classList.toggle("on", t === th));
    }
    const yt = e.target.closest("[data-yt]");
    if (yt) {
      const f = document.createElement("iframe");
      f.src = `https://www.youtube-nocookie.com/embed/${yt.dataset.yt}?autoplay=1&rel=0`;
      f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      f.allowFullscreen = true;
      f.className = "yt yt--on";
      f.title = "Video del producto";
      yt.replaceWith(f);
    }
  });
  modal.addEventListener("close", () => {
    clearTimeout(cierre);
    modal.style.transform = "";
    modal.classList.remove("is-open");
    $("#modalBody").innerHTML = "";
  });

  /* ---------- Rendimiento ---------- */
  const escala = Math.max(...D.rendimiento.map((r) => r.fps), 200) * 1.05;
  const hz = 165;
  $("#perfBars").innerHTML =
    `<div class="perf__hz" style="--x:${hz / escala}"><span>${hz} Hz</span></div>` +
    D.rendimiento
      .map((r, i) => {
        const tier = r.fps >= hz ? "top" : r.fps >= 90 ? "mid" : "ok";
        return `<div class="bar reveal">
          <div class="bar__label"><strong>${esc(r.juego)}</strong><small>${esc(r.ajustes)}</small></div>
          <div class="bar__track"><i class="bar__fill bar__fill--${tier}" style="--w:${(r.fps / escala) * 100}%"></i></div>
          <span class="bar__val mono">~${r.fps}<small> fps</small></span>
        </div>`;
      })
      .join("");
  $("#perfUses").innerHTML = D.usos
    .map((u) => {
      const piezas = (u.piezas || []).map((id) => todos.find((c) => c.id === id)).filter(Boolean);
      return `<div class="use reveal"><h4>${esc(u.titulo)}</h4><p>${esc(u.texto)}</p>${
        piezas.length ? `<ul class="chips use__chips">${piezas.map(chip).join("")}</ul>` : ""}</div>`;
    })
    .join("");

  /* ---------- Fotos reales ---------- */
  if (D.fotosReales.length) {
    $("#fotos").hidden = false;
    $("#gallery").innerHTML = D.fotosReales
      .map((f, i) => `<button class="shot reveal" type="button" data-shot="${i}"><img src="${esc(f.src)}" alt="${esc(f.texto || "Foto real del equipo")}" loading="lazy">${f.texto ? `<span>${esc(f.texto)}</span>` : ""}</button>`)
      .join("");
    $("#gallery").addEventListener("click", (e) => {
      const b = e.target.closest("[data-shot]");
      if (!b) return;
      const f = D.fotosReales[+b.dataset.shot];
      $("#modalBody").innerHTML = `<figure class="modal__photo"><img src="${esc(f.src)}" alt="${esc(f.texto || "")}">${f.texto ? `<figcaption>${esc(f.texto)}</figcaption>` : ""}</figure>`;
      abrirModal();
    });
  }

  /* ---------- Recibo de precio ---------- */
  // El nombre de cada pieza lleva a su tarjeta (toda la línea es zona de toque)
  const nombreLinea = (c) => `<a class="receipt__link" href="#pieza-${c.id}" data-ir="${c.id}">${esc(titulo(c))}</a>`;
  // Torre: la parte de cada pieza en el precio de la torre. Periféricos: su precio por separado
  const linea = (c) => {
    const valor = esPeri(c) ? (c.precioVenta ? { p: c.precioVenta, r: c.precioReferencia } : null)
      : enTorre.has(c.id) ? { p: enTorre.get(c.id), r: ref(c) } : null;
    return valor
      ? `<li class="has-ref ${vendida(c) ? "is-sold" : ""}"><div class="receipt__row">${nombreLinea(c)}<i></i><b>${fmt(valor.p)}${esPeri(c) ? cu(c) : ""}</b></div><small class="receipt__was">Ref. <s>${fmt(valor.r)}</s>${esPeri(c) ? cu(c) : ""}</small></li>`
      : `<li class="${vendida(c) ? "is-sold" : ""}">${nombreLinea(c)}<i></i><b>${c.precioReferencia ? fmt(ref(c)) : "Incluido"}</b></li>`;
  };
  const barcode = Array.from({ length: 48 }, (_, i) => `<i style="width:${1 + ((i * 7) % 4)}px"></i>`).join("");
  $("#receipt").innerHTML = `
    <div class="receipt__paper">
      <header><strong>VENTA·PC</strong><span class="mono">${new Date().toLocaleDateString("es-CO")} · ${esc(C.ubicacion || "")}</span></header>
      <p class="receipt__sec">Torre · se vende completa</p>
      <ul>${D.componentes.map(linea).join("")}</ul>
      <div class="receipt__tot"><span>Valor de referencia</span><b class="${precio ? "strike" : ""}">${fmt(torreRef)}</b></div>
      ${C.torreVendida
        ? `<div class="receipt__tot receipt__tot--big"><span>Torre completa</span><b>Vendida</b></div>`
        : precio
        ? `${ahorro ? `<div class="receipt__tot receipt__tot--save"><span>Descuento (${ahorroPct}%)</span><b>−${fmt(ahorro)}</b></div>` : ""}
           <div class="receipt__tot receipt__tot--big"><span>Torre completa</span><b>${fmt(precio)}</b></div>`
        : `<div class="receipt__tot receipt__tot--big"><span>Torre completa</span><b>Consultar</b></div>`}
      <p class="receipt__sec receipt__sec--gap">Periféricos · por separado</p>
      <ul>${D.perifericos.map(linea).join("")}</ul>
      ${precioTodo
        ? `<p class="receipt__sec receipt__sec--gap">Todo el setup · torre + periféricos</p>
           <div class="receipt__tot"><span>Por separado</span><b class="strike">${fmt(sueltoTodo)}</b></div>
           <div class="receipt__tot receipt__tot--save"><span>Precio especial</span><b>−${fmt(ahorroTodo)}</b></div>
           <div class="receipt__tot receipt__tot--big"><span>Todo el setup</span><b>${fmt(precioTodo)}</b></div>`
        : ""}
      ${C.notaPrecios ? `<p class="receipt__note">* ${esc(C.notaPrecios)}</p>` : ""}
      <div class="barcode">${barcode}</div>
    </div>`;

  const waAttrs = (href) => (waValido ? `href="${href}" target="_blank" rel="noopener"` : `href="#contacto"`);
  const bloquePeri = periDesde
    ? `<p class="muted small">¿Solo necesitas un monitor, el micrófono o la cámara? Los periféricos se venden por separado, desde <b>${fmt(periDesde)}</b>.</p>
       <a class="btn btn--ghost" href="#perifericos">Ver periféricos</a>`
    : "";
  $("#deal").innerHTML = C.torreVendida
    ? `<div class="ring ring--idle reveal" style="--pct:100"><div><strong>${periDisponibles.length}</strong><span>disponibles</span></div></div>
       <p>La torre ya se vendió.</p>
       ${bloquePeri}`
    : precio
    ? `<div class="ring reveal" style="--pct:${ahorroPct}"><div><strong>${ahorroPct}%</strong><span>de ahorro</span></div></div>
       <p>Las ${D.componentes.length} piezas de la torre nuevas suman <b>${fmt(torreRef)}</b>. Te llevas la torre armada y lista por <b class="grad">${fmt(precio)}</b>.</p>
       <a class="btn btn--wa" ${waAttrs(waTorre())}>Quiero la torre</a>
       ${precioTodo
         ? `<p>¿Te llevas todo? La torre y todos los periféricos por <b class="grad">${fmt(precioTodo)}</b> en vez de ${fmt(sueltoTodo)}. Ahorras ${fmt(ahorroTodo)}.</p>
            <a class="btn btn--wa" ${waAttrs(waTodo())}>Quiero todo el setup</a>`
         : ""}
       ${bloquePeri}`
    : `<div class="ring ring--idle reveal" style="--pct:100"><div><strong>${D.componentes.length}</strong><span>piezas</span></div></div>
       <p>Las piezas de la torre nuevas suman <b>${fmt(torreRef)}</b>.</p>
       <a class="btn btn--wa" ${waAttrs(waTorre())}>Consultar precio de la torre</a>
       ${bloquePeri}`;

  /* ---------- Carrito: arma tu pedido ---------- */
  // Cada persona marca lo que quiere; el total se recalcula al instante. Si elige todo
  // (torre + todos los periféricos con todas sus unidades) se aplica config.precioTodo.
  // La selección se guarda en el navegador y el pedido se envía por WhatsApp.
  const productos = [
    {
      id: "torre", nombre: "Torre completa RTX 4060 + i5-12600KF", corto: "Torre completa", falta: "la torre",
      detalle: `RTX 4060 + i5-12600KF · ${D.componentes.length} piezas, armada`, precio: precio || 0, max: 1,
      disponible: !!precio && !C.torreVendida,
    },
    ...D.perifericos.map((c) => ({
      id: c.id, nombre: c.nombre, corto: c.nombre, falta: (c.unidad || c.categoria).toLowerCase(),
      detalle: c.categoria + (c.cantidad > 1 ? ` · ${c.cantidad} disponibles` : ""),
      precio: c.precioVenta || 0, max: c.cantidad || 1, disponible: !!c.precioVenta && !c.vendido,
    })),
  ];
  const vendibles = productos.filter((p) => p.disponible);
  const prod = (id) => productos.find((p) => p.id === id);
  const CLAVE = "ventapc-pedido";
  const pedido = new Map();
  try {
    Object.entries(JSON.parse(localStorage.getItem(CLAVE)) || {}).forEach(([id, n]) => {
      const p = prod(id);
      if (p && p.disponible) pedido.set(id, clamp(Math.round(n), 0, p.max));
    });
  } catch (_) { /* sin datos guardados */ }
  const guardar = () => {
    try { localStorage.setItem(CLAVE, JSON.stringify(Object.fromEntries(pedido))); } catch (_) { /* modo privado */ }
  };
  const cant = (id) => pedido.get(id) || 0;
  const esTodo = () => !!precioTodo && vendibles.length > 0 && vendibles.every((p) => cant(p.id) === p.max);
  const calcular = () => {
    const sel = vendibles.filter((p) => cant(p.id) > 0);
    const subtotal = sel.reduce((s, p) => s + p.precio * cant(p.id), 0);
    const todo = esTodo();
    return { sel, subtotal, todo, total: todo ? precioTodo : subtotal, unidades: sel.reduce((s, p) => s + cant(p.id), 0) };
  };

  const fila = (p) => `
    <li class="cart__item${p.disponible ? "" : " is-sold"}" data-item="${p.id}">
      <label class="cart__check">
        <input type="checkbox" data-pick="${p.id}" ${p.disponible ? "" : "disabled"}>
        <span class="cart__box" aria-hidden="true"></span>
        <span class="cart__icon" aria-hidden="true">${ICON[p.id === "torre" ? "gabinete" : p.id] || ""}</span>
        <span class="cart__txt"><strong>${esc(p.corto)}</strong><small>${esc(p.disponible ? p.detalle : "Vendido")}</small></span>
      </label>
      ${p.max > 1 && p.disponible
        ? `<div class="cart__qty" role="group" aria-label="Unidades de ${esc(p.nombre)}">
             <button type="button" data-qty="${p.id}" data-d="-1" aria-label="Quitar una unidad">−</button>
             <output data-n="${p.id}">0</output>
             <button type="button" data-qty="${p.id}" data-d="1" aria-label="Agregar una unidad">+</button>
           </div>`
        : ""}
      <b class="cart__price">${p.disponible ? fmt(p.precio) + (p.max > 1 ? `<small>c/u</small>` : "") : "—"}</b>
    </li>`;

  $("#cart").innerHTML = `
    <ul class="cart__list">${productos.map(fila).join("")}</ul>
    <aside class="cart__sum" aria-live="polite">
      <p class="cart__sumhead">Tu pedido <span id="cartCount"></span></p>
      <ul class="cart__lines" id="cartLines"></ul>
      <div class="cart__row cart__row--sub" id="cartSub" hidden><span>Por separado</span><b class="strike"></b></div>
      <div class="cart__row cart__row--save" id="cartSave" hidden><span>Precio especial por todo</span><b></b></div>
      <div class="cart__row cart__row--total"><span>Total</span><b id="cartTotal">${fmt(0)}</b></div>
      <div class="cart__hint" id="cartHint" hidden></div>
      <a class="btn btn--wa cart__send" id="cartSend" target="_blank" rel="noopener" aria-disabled="true">
        <svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-wa"/></svg>
        Pedir por WhatsApp
      </a>
      <div class="cart__tools">
        ${precioTodo ? `<button class="btn btn--sm btn--ghost" type="button" id="cartAll">Agregar todo</button>` : ""}
        <button class="btn btn--sm btn--link" type="button" id="cartClear">Vaciar</button>
      </div>
    </aside>`;

  // Barra flotante con el total mientras se recorre la página
  const barra = document.createElement("a");
  barra.className = "cartbar";
  barra.href = "#pedido";
  barra.innerHTML = `<span class="cartbar__n" id="barN">0</span><span class="cartbar__t"><small>Tu pedido</small><b id="barTotal"></b></span><span class="cartbar__go">Ver →</span>`;
  document.body.appendChild(barra);
  let pedidoVisible = false;
  new IntersectionObserver(([en]) => { pedidoVisible = en.isIntersecting; pintarBarra(); }, { threshold: 0.15 }).observe($("#pedido"));

  // El total cuenta hasta el nuevo valor en vez de saltar
  const animarNumero = (el, hasta) => {
    const desde = +el.dataset.v || 0;
    el.dataset.v = hasta;
    cancelAnimationFrame(el._raf);
    if (reduceMotion || desde === hasta) { el.textContent = fmt(hasta); return; }
    const t0 = performance.now(), dur = 380;
    const paso = (t) => {
      const k = ease(clamp((t - t0) / dur));
      el.textContent = fmt(desde + (hasta - desde) * k);
      if (k < 1) el._raf = requestAnimationFrame(paso);
    };
    el._raf = requestAnimationFrame(paso);
  };

  const mensajePedido = ({ sel, total, todo }) => {
    const lineas = sel.map((p) => `• ${cant(p.id) > 1 ? `${cant(p.id)}× ` : ""}${p.nombre} (${fmt(p.precio * cant(p.id))})`);
    return `¡Hola! Vi tu página y quiero comprar:\n${lineas.join("\n")}\n\nTotal: ${fmt(total)}${todo ? " (precio especial por todo el setup)" : ""}\n¿Sigue disponible?`;
  };

  const pintarBarra = () => {
    const { unidades } = calcular();
    barra.classList.toggle("is-on", unidades > 0 && !pedidoVisible);
    barra.inert = !(unidades > 0 && !pedidoVisible);
  };

  const pintar = () => {
    const r = calcular();
    productos.forEach((p) => {
      const n = cant(p.id);
      const li = $(`[data-item="${p.id}"]`);
      li.classList.toggle("is-on", n > 0);
      const box = $(`[data-pick="${p.id}"]`, li);
      box.checked = n > 0;
      const out = $(`[data-n="${p.id}"]`, li);
      if (out) {
        out.textContent = n;
        $(`[data-d="-1"]`, li).disabled = n === 0;
        $(`[data-d="1"]`, li).disabled = n >= p.max;
      }
    });
    $("#cartCount").textContent = r.unidades ? `· ${r.unidades} ${r.unidades === 1 ? "artículo" : "artículos"}` : "";
    $("#cartLines").innerHTML = r.sel.length
      ? r.sel.map((p) => `<li><span>${cant(p.id) > 1 ? `${cant(p.id)}× ` : ""}${esc(p.corto)}</span><i></i><b>${fmt(p.precio * cant(p.id))}</b></li>`).join("")
      : `<li class="cart__empty">Aún no has elegido nada. Marca lo que quieras llevarte.</li>`;
    $("#cartSub").hidden = $("#cartSave").hidden = !r.todo;
    if (r.todo) {
      $("#cartSub b").textContent = fmt(r.subtotal);
      $("#cartSave b").textContent = "−" + fmt(r.subtotal - r.total);
    }
    animarNumero($("#cartTotal"), r.total);
    $(".cart__sum").classList.toggle("is-deal", r.todo);

    // Empujón hacia el precio especial: cuánto más cuesta llevarse todo
    const hint = $("#cartHint");
    const falta = precioTodo && r.sel.length && !r.todo ? precioTodo - r.subtotal : 0;
    hint.hidden = !falta;
    if (falta) {
      const faltan = vendibles.filter((p) => cant(p.id) < p.max).map((p) => {
        const m = p.max - cant(p.id);
        return p.max > 1 ? `${m} ${p.falta}${m > 1 ? (p.falta.endsWith("r") ? "es" : "s") : ""}` : p.falta;
      });
      const plural = faltan.length > 1 || /^\d+ /.test(faltan[0]) && !/^1 /.test(faltan[0]);
      const teFalta = `te ${plural ? "faltan" : "falta"} ${esc(faltan.join(", ").replace(/, ([^,]*)$/, " y $1"))}`;
      hint.innerHTML = falta > 0
        ? `Por <b>${fmt(falta)}</b> más te llevas todo el setup (${fmt(precioTodo)}): ${teFalta}.`
        : `Llevándote todo pagas <b>${fmt(precioTodo)}</b>, menos de lo que llevas ahora: ${teFalta}.`;
    }
    $("#cartAll") && ($("#cartAll").hidden = r.todo);
    $("#cartClear").hidden = !r.sel.length;

    const send = $("#cartSend");
    const listo = r.sel.length > 0 && waValido;
    send.setAttribute("aria-disabled", String(!listo));
    if (listo) send.href = `https://wa.me/${C.whatsapp}?text=${encodeURIComponent(mensajePedido(r))}`;
    else send.removeAttribute("href");

    document.querySelectorAll("[data-cart]").forEach((b) => {
      const on = cant(b.dataset.cart) > 0;
      b.setAttribute("aria-pressed", String(on));
      b.classList.toggle("is-on", on);
    });
    $("#barN").textContent = r.unidades;
    animarNumero($("#barTotal"), r.total);
    pintarBarra();
  };

  const poner = (id, n) => {
    const p = prod(id);
    if (!p || !p.disponible) return;
    n = clamp(n, 0, p.max);
    if (n) pedido.set(id, n); else pedido.delete(id);
    guardar();
    pintar();
  };

  $("#cart").addEventListener("change", (e) => {
    const box = e.target.closest("[data-pick]");
    if (box) poner(box.dataset.pick, box.checked ? Math.max(1, cant(box.dataset.pick)) : 0);
  });
  $("#cart").addEventListener("click", (e) => {
    const q = e.target.closest("[data-qty]");
    if (q) poner(q.dataset.qty, cant(q.dataset.qty) + +q.dataset.d);
    if (e.target.closest("#cartAll")) {
      vendibles.forEach((p) => pedido.set(p.id, p.max));
      guardar();
      pintar();
      toast(`Todo el setup por ${fmt(precioTodo)} ✔`);
    }
    if (e.target.closest("#cartClear")) { pedido.clear(); guardar(); pintar(); }
    const send = e.target.closest("#cartSend");
    if (send && send.getAttribute("aria-disabled") === "true") {
      e.preventDefault();
      toast(waValido ? "Marca al menos un artículo" : "Falta configurar el número de WhatsApp en js/data.js");
    }
  });
  // Botones "Agregar" de las tarjetas, la ficha y la torre
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-cart]");
    if (!b) return;
    const id = b.dataset.cart, p = prod(id);
    const quitar = cant(id) > 0;
    poner(id, quitar ? 0 : 1);
    toast(quitar ? `Quitaste: ${p.corto}` : `Agregado: ${p.corto} · Total ${fmt(calcular().total)}`);
  });
  // Si se cambia el pedido en otra pestaña, se refleja aquí
  addEventListener("storage", (e) => {
    if (e.key !== CLAVE) return;
    pedido.clear();
    try { Object.entries(JSON.parse(e.newValue) || {}).forEach(([id, n]) => prod(id)?.disponible && n > 0 && pedido.set(id, clamp(n, 0, prod(id).max))); } catch (_) {}
    pintar();
  });
  pintar();

  /* ---------- Datos de la venta ---------- */
  const facts = [
    ["Estado", C.estado],
    ["Garantía", C.garantia],
    ["Ubicación", C.ubicacion],
    ["Entrega", C.entrega],
    ["Cómo se vende", "Torre completa · periféricos por separado"],
  ].filter(([, v]) => v);
  $("#facts").innerHTML = facts.map(([k, v]) => `<li><small>${esc(k)}</small><b>${esc(v)}</b></li>`).join("");

  /* ---------- Compartir ---------- */
  $("#shareBtn").addEventListener("click", async () => {
    const data = { title: document.title, text: "Mira este PC gamer en venta", url: location.href };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(location.href); toast("Link copiado ✔"); }
    } catch (_) { /* cancelado */ }
  });

  /* ---------- Aparición al hacer scroll ---------- */
  // El escalonado depende de lo que aparece junto, no del puesto en la lista:
  // lo que entra solo aparece al instante; en grupo, 60ms entre uno y otro (máx. 300ms)
  const io = new IntersectionObserver(
    (entries) => {
      let k = 0;
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const d = Math.min(k++, 5) * 60;
        en.target.style.setProperty("--d", `${d}ms`);
        en.target.classList.add("in");
        const n = en.target.querySelector("[data-count]");
        if (n) setTimeout(() => countUp(n), d);
        io.unobserve(en.target);
      });
    },
    { threshold: 0.15 }
  );
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  /* ---------- Botón flotante: una sola onda al llegar al precio ---------- */
  const waFloat = $(".wa-float"), precioSec = $("#precio");
  if (waFloat && precioSec) {
    const avisa = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting || reduceMotion) return;
      waFloat.classList.add("is-calling");
      avisa.disconnect();
    }, { threshold: 0.3 });
    avisa.observe(precioSec);
  }

  /* ---------- Pausar animaciones decorativas fuera de pantalla ---------- */
  const fuera = new IntersectionObserver((entries) =>
    entries.forEach((en) => en.target.classList.toggle("is-off", !en.isIntersecting)));
  document.querySelectorAll("main section").forEach((s) => fuera.observe(s));

  /* ---------- Si cambia la preferencia de movimiento con la página abierta ---------- */
  movReducido.addEventListener("change", () => {
    reduceMotion = movReducido.matches;
    ponerEtiqueta();
    if (reduceMotion) {
      // todo vuelve a su posición de reposo
      ["--tx", "--ty"].forEach((p) => tower.style.removeProperty(p));
      document.querySelectorAll(".card").forEach((el) => {
        el.classList.remove("is-hover");
        ["--gmx", "--gmy", "--grx", "--gry"].forEach((p) => el.style.removeProperty(p));
        ["--rx", "--ry", "--mx", "--my"].forEach((p) => el.querySelector(".card__inner").style.removeProperty(p));
      });
    }
    requestAnimationFrame(() => { layout(); renderExplode(); }); // el build cambia de alto
  });
})();
