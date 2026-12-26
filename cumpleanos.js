const $ = id => document.getElementById(id);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const birthdayToday = () => {
  const now = new Date();
  return now.getMonth() === 0 && now.getDate() === 4;
};

let noticeTimer;
function showNotice(message) {
  const notice = $('notice');
  notice.textContent = message;
  notice.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.hidden = true; }, 6200);
}

const canvas = $('confetti');
const context = canvas.getContext('2d');
let pieces = [];
let previousFrame = 0;
const colors = ['#f9d674', '#ed7f91', '#8068ae', '#fff9ef', '#9d3e63'];

function fitCanvas() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * ratio);
  canvas.height = Math.round(innerHeight * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function animateConfetti(now) {
  const delta = Math.min((now - previousFrame) / 16.67 || 1, 2);
  previousFrame = now;
  context.clearRect(0, 0, innerWidth, innerHeight);
  pieces = pieces.filter(piece => piece.life > 0 && piece.y < innerHeight + 30);
  for (const piece of pieces) {
    piece.x += piece.vx * delta;
    piece.y += piece.vy * delta;
    piece.vy += .13 * delta;
    piece.rotation += piece.spin * delta;
    piece.life -= delta;
    context.save();
    context.translate(piece.x, piece.y);
    context.rotate(piece.rotation);
    context.fillStyle = piece.color;
    context.fillRect(-piece.size / 2, -piece.size / 2, piece.size, piece.size * .55);
    context.restore();
  }
  if (pieces.length) requestAnimationFrame(animateConfetti);
  else previousFrame = 0;
}

function celebrate() {
  if (reducedMotion || !context) return;
  fitCanvas();
  const sourceX = innerWidth * .66;
  const sourceY = innerHeight * .43;
  for (let i = 0; i < 140; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 2 + Math.random() * 8;
    pieces.push({
      x: sourceX, y: sourceY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2,
      spin: (Math.random() - .5) * .22,
      rotation: Math.random() * Math.PI,
      life: 120 + Math.random() * 45,
      size: 6 + Math.random() * 8,
      color: colors[Math.floor(Math.random() * colors.length)]
    });
  }
  if (!previousFrame) requestAnimationFrame(animateConfetti);
}

function sendBrowserNotification() {
  if (!birthdayToday() || !('Notification' in window) || Notification.permission !== 'granted') return false;
  const key = `pricila-cumpleanos-aviso-${new Date().getFullYear()}`;
  try {
    if (localStorage.getItem(key)) return true;
    const notification = new Notification('¡Feliz cumpleaños, Pricila!', {
      body: 'Sebastián preparó una sorpresa de cumpleaños para ti.',
      icon: new URL('assets/cake.svg', location.href).href
    });
    notification.onclick = () => { focus(); notification.close(); };
    localStorage.setItem(key, 'sent');
    return true;
  } catch {
    return false;
  }
}

$('open-surprise').addEventListener('click', () => {
  $('message').hidden = false;
  celebrate();
  $('message').scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth', block: 'start' });
});

$('candle').addEventListener('click', () => {
  $('cake-scene').classList.add('blown');
  showNotice('Deseo pedido. Ojalá la vida te sorprenda bonito, Pricila.');
  celebrate();
});

$('back-to-top').addEventListener('click', () => {
  scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });
});

const notificationButton = $('enable-notification');
if (birthdayToday()) {
  showNotice('Hoy es tu día, Pricila. ¡Feliz cumpleaños!');
  if ('Notification' in window && isSecureContext) {
    if (Notification.permission === 'granted') sendBrowserNotification();
    else if (Notification.permission === 'default') notificationButton.hidden = false;
  }
} else {
  showNotice('Vista previa de la sorpresa de cumpleaños.');
}

notificationButton.addEventListener('click', async () => {
  try {
    const permission = await Notification.requestPermission();
    notificationButton.hidden = true;
    if (permission === 'granted' && sendBrowserNotification()) {
      showNotice('El aviso de cumpleaños ya está activado en este navegador.');
    } else {
      showNotice('La felicitación seguirá apareciendo dentro de la página.');
    }
  } catch {
    showNotice('La felicitación seguirá apareciendo dentro de la página.');
  }
});
