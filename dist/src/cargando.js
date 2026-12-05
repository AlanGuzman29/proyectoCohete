// Pantalla de carga cinematográfica espacial: consejos que rotan, estrellas/motas y progreso (window.__progreso).
(function () {
  var tips = [
    'La ecuación de Tsiolkovsky Δv = Isp · g₀ · ln(m₀/mf) explica por qué un cohete separa sus etapas vacías.',
    'Max-Q es el pico de presión dinámica Q = ½ρv² entre 10 y 15 km de altitud: exige estructura reforzada.',
    'KEROLOX (RP-1), METLOX (CH4) e HYDROLOX (H2) tienen temperaturas criogénicas y presiones distintas.',
    'Mezclar un tanque o motor de distinta familia sin emparejar combustible provoca cavitación y explosión RUD.',
    'La Etapa 1 reutilizable ejecuta Boostback, despliegue de aletas de titanio y frenado final <= 0.15 m/s en barcaza ASDS.',
    'En modo Misión Lunar, la Etapa 3 realiza Inyección Translunar (TLI), rodea la Luna y regresa hacia la base.',
    'Pulsa X para hacer translúcido el fuselaje, V para cambiar de cámara y Space para desacople de etapa.'
  ];
  var i = Math.floor(Math.random() * tips.length);
  var el = document.getElementById('cg-tip');
  function siguiente() {
    if (!el) return;
    el.classList.remove('cg-in');
    void el.offsetWidth;
    el.textContent = tips[i++ % tips.length];
    el.classList.add('cg-in');
  }
  siguiente();
  window.__cgTips = setInterval(siguiente, 4200);
  var motas = document.querySelector('.cg-motas');
  if (motas) {
    for (var k = 0; k < 42; k++) {
      var m = document.createElement('i');
      m.style.left = (Math.random() * 100) + '%';
      m.style.animationDelay = (-Math.random() * 14) + 's';
      m.style.animationDuration = (8 + Math.random() * 10) + 's';
      m.style.opacity = (0.2 + Math.random() * 0.65).toFixed(2);
      motas.appendChild(m);
    }
  }
  window.__progreso = function (p, txt) {
    var b = document.querySelector('.cg-barra');
    if (b) {
      b.style.setProperty('--p', Math.max(0, Math.min(100, p)) + '%');
      b.setAttribute('aria-valuenow', Math.round(p));
    }
    if (txt) {
      var e = document.getElementById('cg-estado');
      if (e) e.textContent = txt;
    }
  };
})();
