const portrait = document.querySelector('.hero-portrait');
const photo = new Image();

photo.addEventListener('load', () => {
  const context = portrait.getContext('2d');
  if (!context) return;

  const size = 128;
  portrait.width = size;
  portrait.height = size;

  // Fit the transparent cutout without trimming the shoulders.
  const scale = size * 0.94 / Math.max(photo.naturalWidth, photo.naturalHeight);
  const imageWidth = photo.naturalWidth * scale;
  const imageHeight = photo.naturalHeight * scale;
  const imageTop = (size - imageHeight) / 2;
  context.drawImage(photo, (size - imageWidth) / 2, imageTop, imageWidth, imageHeight);
  const pixels = context.getImageData(0, 0, size, size).data;
  const dots = [];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      if (pixels[i + 3] < 32) continue;

      const opacity = Math.min(1, (imageTop + imageHeight - y) / (size * 0.12)) * pixels[i + 3] / 255;
      if (opacity <= 0) continue;

      dots.push({
        x: (x + 0.5) / size,
        y: (y + 0.5) / size,
        color: `rgba(${pixels[i]}, ${pixels[i + 1]}, ${pixels[i + 2]}, ${opacity})`,
        glow: (x + y * 3) % 19 === 0,
        dx: (Math.random() - 0.5) * 0.4,
        dy: (Math.random() - 0.5) * 0.4,
      });
    }
  }

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let pointer = null;
  let pointerActive = false;
  let scatter = 0;
  let frame = 0;
  let introStart;

  function draw(now) {
    frame = 0;
    introStart ??= now;
    const intro = motion.matches ? 0 : Math.max(0, 1 - (now - introStart) / 1150) ** 2;
    const width = portrait.width;
    const target = pointerActive && !motion.matches ? 1 : 0;
    scatter = motion.matches ? 0 : scatter + (target - scatter) * 0.16;
    if (Math.abs(target - scatter) < 0.005) scatter = target;

    context.clearRect(0, 0, width, width);
    const dotSize = width / size * 0.76;
    for (const dot of dots) {
      const distance = pointer ? Math.hypot(dot.x - pointer.x, dot.y - pointer.y) : 0;
      const offset = intro + scatter * Math.max(0, 1 - distance * 2.35);
      context.fillStyle = dot.glow && offset > 0.1 ? '#66eaff' : dot.color;
      context.fillRect(
        (dot.x + dot.dx * offset) * width - dotSize / 2,
        (dot.y + dot.dy * offset) * width - dotSize / 2,
        dotSize, dotSize,
      );
    }

    if (intro || scatter !== target) scheduleDraw();
  }

  function scheduleDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function movePointer(event) {
    if (motion.matches) return;

    const bounds = portrait.getBoundingClientRect();
    pointerActive = true;
    pointer = {
      x: (event.clientX - bounds.left) / bounds.width,
      y: (event.clientY - bounds.top) / bounds.height,
    };
    scheduleDraw();
  }
  function settle() {
    // Keep the last pointer coordinates while the affected dots settle.
    pointerActive = false;
    if (scatter) scheduleDraw();
  }
  portrait.addEventListener('pointermove', movePointer);
  portrait.addEventListener('pointerdown', movePointer);
  portrait.addEventListener('pointerleave', settle);
  portrait.addEventListener('pointercancel', settle);
  portrait.addEventListener('pointerup', (event) => {
    if (event.pointerType === 'touch') settle();
  });
  motion.addEventListener('change', scheduleDraw);

  portrait.hidden = false;
  new ResizeObserver(([entry]) => {
    const width = Math.round(entry.contentRect.width * Math.min(window.devicePixelRatio, 2));
    if (!width) return;
    portrait.width = portrait.height = width;
    scheduleDraw();
  }).observe(portrait);
}, { once: true });

if (portrait.dataset.photo) photo.src = portrait.dataset.photo;
