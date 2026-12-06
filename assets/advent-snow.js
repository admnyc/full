(() => {
  const root = document.documentElement;
  let removeBackground;

  function syncTheme() {
    const enabled = root.dataset.websiteTheme === 'adventSnow';
    if (enabled && !removeBackground) removeBackground = mountSnow();
    if (!enabled && removeBackground) {
      removeBackground();
      removeBackground = undefined;
    }
  }

  function mountSnow() {
    const canvas = document.createElement('canvas');
    canvas.id = 'advent-snow-background';
    canvas.setAttribute('aria-hidden', 'true');
    const context = canvas.getContext('2d');
    if (!context) return;
    const scene = document.createElement('canvas');
    const scenery = scene.getContext('2d');
    if (!scenery) return;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const desmos = document.getElementById('desmos-dialog');
    const desmosObserver = new MutationObserver(syncVisibility);
    let width, height, scale, snow = [], frame, previous = 0;

    function drawScenery() {
      scenery.save();
      scenery.scale(width / 1200, height / 560);
      scenery.lineCap = 'round';

      const ribbons = [
        [252, 314, 170, 'rgba(207,236,249,.15)'],
        [575, 367, 124, 'rgba(204,236,251,.10)'],
        [855, 346, 165, 'rgba(205,238,251,.13)'],
        [1191, 510, 54, 'rgba(190,229,247,.42)']
      ];
      for (const [x, y, breadth, color] of ribbons) {
        scenery.beginPath();
        scenery.moveTo(x - 94, y - 152);
        scenery.lineTo(x + 112, y + 237);
        scenery.strokeStyle = color;
        scenery.lineWidth = breadth;
        scenery.stroke();
      }

      scenery.strokeStyle = 'rgba(229,250,255,.44)';
      scenery.lineWidth = 1.1;
      scenery.beginPath();
      scenery.moveTo(112, -14);
      scenery.bezierCurveTo(193, 165, 225, 355, 427, 297);
      scenery.bezierCurveTo(576, 254, 632, 117, 600, -19);
      scenery.moveTo(-30, 308);
      scenery.bezierCurveTo(101, 296, 159, 416, 226, 565);
      scenery.moveTo(429, 578);
      scenery.bezierCurveTo(509, 436, 600, 449, 703, 577);
      scenery.moveTo(1214, 15);
      scenery.bezierCurveTo(1065, 154, 1180, 309, 1221, 396);
      scenery.stroke();

      scenery.strokeStyle = 'rgba(181,238,251,.49)';
      scenery.lineWidth = 1.35;
      scenery.save();
      scenery.translate(68, 152);
      for (let arm = 0; arm < 6; arm++) {
        scenery.beginPath();
        scenery.moveTo(0, 0);
        scenery.lineTo(0, -82);
        for (let distance = 20; distance <= 73; distance += 12) {
          scenery.moveTo(-13, -distance - 12);
          scenery.lineTo(0, -distance);
          scenery.lineTo(13, -distance - 12);
        }
        scenery.stroke();
        scenery.rotate(Math.PI / 3);
      }
      scenery.restore();
      scenery.restore();
    }

    function drawSnow(elapsed = 0) {
      context.clearRect(0, 0, width, height);
      context.drawImage(scene, 0, 0, width, height);
      for (const flake of snow) {
        flake.y += flake.fall * elapsed;
        flake.x += (flake.drift + Math.sin(flake.y * .012 + flake.phase) * 9) * elapsed;
        if (flake.y > height + 4) {
          flake.y = -4;
          flake.x = Math.random() * width;
        }
        if (flake.x > width + 4) flake.x = -4;
        if (flake.x < -4) flake.x = width + 4;
        context.beginPath();
        context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        context.fillStyle = flake.color;
        context.fill();
      }
    }

    function animate(now) {
      drawSnow(previous ? Math.min((now - previous) / 1000, .05) : 0);
      previous = now;
      frame = requestAnimationFrame(animate);
    }

    function reset() {
      cancelAnimationFrame(frame);
      previous = 0;
      const bounds = canvas.getBoundingClientRect();
      width = Math.max(1, bounds.width);
      height = Math.max(1, bounds.height);
      scale = Math.min(devicePixelRatio || 1, 2);
      canvas.width = scene.width = Math.round(width * scale);
      canvas.height = scene.height = Math.round(height * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);
      scenery.setTransform(scale, 0, 0, scale, 0, 0);
      drawScenery();
      const count = Math.min(1350, Math.max(90, Math.round(width * height / 1750)));
      snow = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: .65 + Math.random() ** 1.7 * 2.65,
        fall: 25 + Math.random() * 79,
        drift: 5 + Math.random() * 20,
        phase: Math.random() * 2 * Math.PI,
        color: 'rgba(255,255,255,' + (.48 + Math.random() * .51) + ')'
      }));
      drawSnow();
      syncVisibility();
    }

    function pause() {
      cancelAnimationFrame(frame);
      previous = 0;
    }

    function syncVisibility() {
      pause();
      // Leave the current snow scene in place while the graph has its own active canvas.
      if (!document.hidden && !reducedMotion.matches && !desmos?.matches('[open]:not([hidden])')) {
        frame = requestAnimationFrame(animate);
      }
    }

    document.body.prepend(canvas);
    addEventListener('resize', reset);
    reducedMotion.addEventListener('change', reset);
    document.addEventListener('visibilitychange', syncVisibility);
    if (desmos) desmosObserver.observe(desmos, {attributeFilter: ['open', 'hidden']});
    reset();
    return () => {
      pause();
      removeEventListener('resize', reset);
      reducedMotion.removeEventListener('change', reset);
      document.removeEventListener('visibilitychange', syncVisibility);
      desmosObserver.disconnect();
      canvas.remove();
    };
  }

  new MutationObserver(syncTheme).observe(root, {attributeFilter: ['data-website-theme']});
  syncTheme();
})();
