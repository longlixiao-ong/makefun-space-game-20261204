// The painter: starfield and nebulae, ringed and cratered planets, a survey ship with a
// visible engine flame, and a big readable HUD — resources, fuel and hull, the survey
// checklist, the discovery log and a minimap — so one frame tells the whole game.
import { HOME, SCAN, SHIP, WORLD } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const FONT = "'Segoe UI', system-ui, -apple-system, sans-serif";
const MONO = "'Cascadia Code', Consolas, 'DejaVu Sans Mono', monospace";

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function createRenderer(canvas, seed) {
  const ctx = canvas.getContext('2d');
  const random = createRandom(seed ^ 0x9e3779b9);
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    for (let index = 0; index < 140 - layer * 30; index += 1) {
      stars.push({
        x: random.range(0, WORLD.width),
        y: random.range(0, WORLD.height),
        layer,
        size: random.range(0.6, 1.8 - layer * 0.3),
        twinkle: random.range(0, Math.PI * 2),
      });
    }
  }
  const nebulae = [];
  const nebulaColors = ['#1d2f66', '#3d1d5e', '#0d3d3a', '#5e1d2f', '#1d3d66'];
  for (let index = 0; index < 9; index += 1) {
    nebulae.push({
      x: random.range(200, WORLD.width - 200),
      y: random.range(200, WORLD.height - 200),
      radius: random.range(380, 700),
      color: nebulaColors[index % nebulaColors.length],
    });
  }
  let width = 0;
  let height = 0;
  let camera = { x: HOME.x, y: HOME.y };
  let trail = [];

  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(320, Math.floor(rect.width));
    height = Math.max(240, Math.floor(rect.height));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
  }

  function screenToWorld(sx, sy) {
    return { x: camera.x - width / 2 + sx, y: camera.y - height / 2 + sy };
  }

  function worldToScreen(wx, wy) {
    return { x: wx - camera.x + width / 2, y: wy - camera.y + height / 2 };
  }

  function drawBackground(time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#04060f');
    gradient.addColorStop(0.6, '#070b1d');
    gradient.addColorStop(1, '#0a0d24');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    for (const nebula of nebulae) {
      const parallax = 0.35;
      const sx = nebula.x * parallax - camera.x * parallax + width / 2;
      const sy = nebula.y * parallax - camera.y * parallax + height / 2;
      const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, nebula.radius);
      glow.addColorStop(0, nebula.color + '55');
      glow.addColorStop(1, nebula.color + '00');
      ctx.fillStyle = glow;
      ctx.fillRect(sx - nebula.radius, sy - nebula.radius, nebula.radius * 2, nebula.radius * 2);
    }
    for (const star of stars) {
      const parallax = [0.25, 0.5, 0.8][star.layer];
      let sx = star.x * parallax - camera.x * parallax;
      let sy = star.y * parallax - camera.y * parallax;
      sx = ((sx % width) + width) % width;
      sy = ((sy % height) + height) % height;
      const alpha = 0.45 + 0.45 * Math.sin(time * 1.7 + star.twinkle);
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
      ctx.fillRect(sx, sy, star.size, star.size);
    }
  }

  function drawPlanet(target, time) {
    const p = worldToScreen(target.x, target.y);
    if (p.x < -target.radius - 80 || p.x > width + 80 || p.y < -target.radius - 80 || p.y > height + 80) return;
    const glow = ctx.createRadialGradient(p.x, p.y, target.radius * 0.6, p.x, p.y, target.radius * 1.9);
    glow.addColorStop(0, target.body + '30');
    glow.addColorStop(1, target.body + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, target.radius * 1.9, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(p.x - target.radius * 0.35, p.y - target.radius * 0.4, target.radius * 0.1, p.x, p.y, target.radius);
    body.addColorStop(0, target.body);
    body.addColorStop(0.75, target.body);
    body.addColorStop(1, target.dark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(p.x, p.y, target.radius, 0, Math.PI * 2);
    ctx.fill();
    // Bands and craters, fixed per planet so it reads as one place every visit.
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, target.radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = target.dark + '66';
    for (let band = 0; band < 3; band += 1) {
      const by = p.y - target.radius * 0.5 + band * target.radius * 0.55;
      ctx.fillRect(p.x - target.radius, by, target.radius * 2, target.radius * 0.14);
    }
    ctx.fillStyle = target.dark + '88';
    const craterCount = 3 + (target.radius % 4);
    for (let index = 0; index < craterCount; index += 1) {
      const angle = (index * 2.4 + target.radius) % (Math.PI * 2);
      const cx = p.x + Math.cos(angle) * target.radius * 0.5;
      const cy = p.y + Math.sin(angle) * target.radius * 0.45;
      ctx.beginPath();
      ctx.arc(cx, cy, target.radius * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (target.id === 'auroria') {
      ctx.strokeStyle = '#d9c2ffcc';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, target.radius * 1.55, target.radius * 0.34, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (target.id === 'kestrel') {
      ctx.strokeStyle = '#e8f0f5';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x - 26, p.y);
      ctx.lineTo(p.x + 26, p.y);
      ctx.moveTo(p.x, p.y - 18);
      ctx.lineTo(p.x, p.y + 18);
      ctx.stroke();
    }
    // Label, big enough to read at a glance, with a dark halo.
    ctx.font = `700 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(target.name.toUpperCase(), p.x, p.y + target.radius + 26);
    ctx.fillStyle = target.discovered ? '#7dffa8' : '#ffd166';
    ctx.fillText(target.name.toUpperCase(), p.x, p.y + target.radius + 26);
    if (target.discovered) {
      ctx.font = `700 15px ${FONT}`;
      ctx.fillStyle = '#7dffa8';
      ctx.fillText('✓ SURVEYED', p.x, p.y + target.radius + 46);
    } else if (target.pingedUntil > 0) {
      ctx.font = `700 15px ${FONT}`;
      ctx.fillStyle = '#8fd8ff';
      ctx.fillText('◉ SCAN PING', p.x, p.y + target.radius + 46);
    }
  }

  function drawHome(time) {
    const p = worldToScreen(HOME.x, HOME.y);
    if (p.x < -160 || p.x > width + 160 || p.y < -160 || p.y > height + 160) return;
    const glow = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, HOME.radius * 2.2);
    glow.addColorStop(0, '#5ec8ff44');
    glow.addColorStop(1, '#5ec8ff00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, HOME.radius * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9fdcff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, HOME.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, HOME.radius * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    for (let spoke = 0; spoke < 4; spoke += 1) {
      const angle = (spoke * Math.PI) / 2 + time * 0.1;
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(angle) * HOME.radius * 0.55, p.y + Math.sin(angle) * HOME.radius * 0.55);
      ctx.lineTo(p.x + Math.cos(angle) * HOME.radius, p.y + Math.sin(angle) * HOME.radius);
      ctx.stroke();
    }
    const blink = Math.sin(time * 4) > 0;
    ctx.fillStyle = blink ? '#ffd166' : '#7a5c1d';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `700 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText('HEARTH STATION', p.x, p.y + HOME.radius + 26);
    ctx.fillStyle = '#9fdcff';
    ctx.fillText('HEARTH STATION', p.x, p.y + HOME.radius + 26);
    ctx.font = `700 14px ${FONT}`;
    ctx.fillStyle = '#bfe9ff';
    ctx.fillText('FUEL · REPAIRS', p.x, p.y + HOME.radius + 46);
  }

  function drawAsteroid(rock) {
    const p = worldToScreen(rock.x, rock.y);
    if (p.x < -60 || p.x > width + 60 || p.y < -60 || p.y > height + 60) return;
    ctx.fillStyle = rock.shade;
    ctx.beginPath();
    for (let index = 0; index < rock.crags; index += 1) {
      const angle = rock.angle + (index / rock.crags) * Math.PI * 2;
      const radius = rock.radius * (0.78 + 0.22 * Math.sin(index * 2.7 + rock.radius));
      const px = p.x + Math.cos(angle) * radius;
      const py = p.y + Math.sin(angle) * radius;
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#00000055';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawShip(ship, thrusting, time, invulnerable) {
    const p = worldToScreen(ship.x, ship.y);
    if (thrusting) {
      const flicker = 14 + Math.sin(time * 47) * 5 + random.range(-2, 2);
      const bx = p.x - Math.cos(ship.angle) * 14;
      const by = p.y - Math.sin(ship.angle) * 14;
      const flame = ctx.createRadialGradient(bx, by, 0, bx - Math.cos(ship.angle) * flicker, by - Math.sin(ship.angle) * flicker, flicker);
      flame.addColorStop(0, '#fff3b0');
      flame.addColorStop(0.5, '#ff9f2f');
      flame.addColorStop(1, '#ff5f2f00');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.arc(bx - Math.cos(ship.angle) * flicker * 0.5, by - Math.sin(ship.angle) * flicker * 0.5, flicker, 0, Math.PI * 2);
      ctx.fill();
      trail.push({ x: ship.x, y: ship.y, life: 0.5 });
    }
    trail = trail.filter((dot) => (dot.life -= 1 / 60) > 0);
    for (const dot of trail) {
      const dp = worldToScreen(dot.x, dot.y);
      ctx.fillStyle = `rgba(255,170,80,${(dot.life * 0.8).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(dp.x, dp.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ship.angle);
    if (invulnerable > 0 && Math.sin(time * 30) > 0) ctx.globalAlpha = 0.4;
    const hull = ctx.createLinearGradient(-16, 0, 18, 0);
    hull.addColorStop(0, '#c7d6e2');
    hull.addColorStop(0.6, '#eef6fb');
    hull.addColorStop(1, '#8fb4cc');
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2c4a5e';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#2f9be8';
    ctx.beginPath();
    ctx.arc(6, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function bar(x, y, w, h, fraction, color, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + 2, y + 2, (w - 4) * clamp(fraction, 0, 1), h - 4);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, x + 6, y + h - 5);
  }

  function drawHud(state, screen) {
    ctx.fillStyle = 'rgba(2,6,18,0.72)';
    ctx.fillRect(0, 0, width, 66);
    ctx.fillStyle = '#8fd8ff';
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('STARLIGHT HARVEST', 16, 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 26px ${FONT}`;
    const minutes = Math.floor(state.elapsed / 60);
    const seconds = Math.floor(state.elapsed % 60).toString().padStart(2, '0');
    ctx.fillText(`SCORE ${state.score}`, 16, 52);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fb4c8';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(`TIME ${minutes}:${seconds}`, width - 16, 24);

    // The resource figures: big, centred, the first thing a screenshot shows.
    ctx.textAlign = 'center';
    ctx.font = `700 30px ${FONT}`;
    const resources = [
      { label: 'ORE', value: state.ore, color: '#ff9f5e' },
      { label: 'ICE', value: state.ice, color: '#8fd8ff' },
      { label: 'DATA', value: state.data, color: '#c9a8ff' },
    ];
    const totalWidth = 430;
    const startX = width / 2 - totalWidth / 2;
    resources.forEach((resource, index) => {
      const cx = startX + index * 145 + 70;
      ctx.fillStyle = resource.color;
      ctx.fillText(`${resource.value}`, cx - 22, 44);
      ctx.font = `700 15px ${FONT}`;
      ctx.fillStyle = '#dfe9f2';
      ctx.fillText(resource.label, cx + 34, 44);
      ctx.font = `700 30px ${FONT}`;
    });
    ctx.font = `700 15px ${FONT}`;
    ctx.fillStyle = '#7dffa8';
    ctx.fillText(`SURVEY ${state.discovered}/9`, width / 2, 62);

    bar(width - 336, 34, 150, 20, state.ship.fuel / SHIP.fuelMax, state.ship.fuel < 25 ? '#ff5f4b' : '#ffb02f', `FUEL ${Math.ceil(state.ship.fuel)}`);
    bar(width - 172, 34, 150, 20, state.ship.hull / SHIP.hullMax, state.ship.hull < 30 ? '#ff5f4b' : '#5eff8a', `HULL ${Math.ceil(state.ship.hull)}`);

    // Survey checklist, top left under the bar.
    ctx.fillStyle = 'rgba(2,6,18,0.66)';
    ctx.fillRect(12, 78, 218, 26 + state.targets.length * 21);
    ctx.font = `700 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fd8ff';
    ctx.fillText('SURVEY CHECKLIST', 22, 97);
    state.targets.forEach((target, index) => {
      const y = 118 + index * 21;
      ctx.font = `400 14px ${FONT}`;
      ctx.fillStyle = target.discovered ? '#7dffa8' : '#dfe9f2';
      ctx.fillText(`${target.discovered ? '✓' : '○'}  ${target.name}`, 22, y);
    });

    // Discovery log, top right: the newest find on top.
    const logWidth = 340;
    const logX = width - logWidth - 12;
    const entries = state.log.slice(-5);
    ctx.fillStyle = 'rgba(2,6,18,0.66)';
    ctx.fillRect(logX, 78, logWidth, 30 + entries.length * 50);
    ctx.font = `700 14px ${FONT}`;
    ctx.fillStyle = '#ffd166';
    ctx.fillText('DISCOVERY LOG', logX + 10, 97);
    ctx.font = `400 13px ${MONO}`;
    entries.forEach((entry, index) => {
      const y = 116 + index * 50;
      const mm = Math.floor(entry.t / 60);
      const ss = Math.floor(entry.t % 60).toString().padStart(2, '0');
      ctx.fillStyle = '#9fb4c8';
      ctx.fillText(`${mm}:${ss}`, logX + 10, y);
      ctx.fillStyle = '#eef4fa';
      wrapText(entry.text, logX + 52, y, logWidth - 62, 16, 3);
    });

    // Minimap, bottom left: the whole Reach at a glance.
    const mapW = 190;
    const mapH = 128;
    const mapX = 12;
    const mapY = height - mapH - 12;
    ctx.fillStyle = 'rgba(2,6,18,0.66)';
    ctx.fillRect(mapX, mapY, mapW, mapH);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.strokeRect(mapX, mapY, mapW, mapH);
    ctx.font = `700 12px ${FONT}`;
    ctx.fillStyle = '#8fd8ff';
    ctx.fillText('STAR CHART', mapX + 8, mapY + 15);
    const scaleX = (mapW - 16) / WORLD.width;
    const scaleY = (mapH - 28) / WORLD.height;
    for (const target of state.targets) {
      ctx.fillStyle = target.discovered ? '#7dffa8' : '#ffd166';
      ctx.beginPath();
      ctx.arc(mapX + 8 + target.x * scaleX, mapY + 22 + target.y * scaleY, target.discovered ? 3 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#9fdcff';
    ctx.beginPath();
    ctx.arc(mapX + 8 + HOME.x * scaleX, mapY + 22 + HOME.y * scaleY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mapX + 8 + state.ship.x * scaleX, mapY + 22 + state.ship.y * scaleY, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff88';
    ctx.beginPath();
    ctx.arc(mapX + 8 + state.ship.x * scaleX, mapY + 22 + state.ship.y * scaleY, 7, 0, Math.PI * 2);
    ctx.stroke();

    // Controls hint, bottom centre.
    ctx.font = `400 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#c8d6e2';
    ctx.fillText('WASD / arrows: fly   ·   Click: autopilot to a point   ·   SPACE: scan pulse   ·   P: pause', width / 2, height - 14);

    // Scan progress ring around the body being surveyed.
    if (state.scanTarget) {
      const p = worldToScreen(state.scanTarget.x, state.scanTarget.y);
      ctx.strokeStyle = '#7dffa8';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, state.scanTarget.radius + 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.scanProgress);
      ctx.stroke();
      ctx.font = `700 20px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.strokeText(`SCANNING ${Math.floor(state.scanProgress * 100)}%`, p.x, p.y - state.scanTarget.radius - 28);
      ctx.fillStyle = '#7dffa8';
      ctx.fillText(`SCANNING ${Math.floor(state.scanProgress * 100)}%`, p.x, p.y - state.scanTarget.radius - 28);
    }

    // Scan pulse ring.
    if (state.pulseAge < 0.9) {
      const p = worldToScreen(state.ship.x, state.ship.y);
      ctx.strokeStyle = `rgba(143,216,255,${(1 - state.pulseAge / 0.9).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (state.pulseAge / 0.9) * SCAN.pulseRange * 0.6 + 30, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Discovery flash banner: the newest log line, huge, centre screen.
    // Not on the end screens: the overlay title lives at the same height.
    if (state.flash > 0 && state.log.length > 0 && screen !== SCREEN_WIN && screen !== SCREEN_OVER) {
      const latest = state.log[state.log.length - 1];
      ctx.globalAlpha = clamp(state.flash / 0.7, 0, 1);
      ctx.font = `700 34px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText('✦ DISCOVERED ✦', width / 2, height * 0.3);
      ctx.fillStyle = '#ffd166';
      ctx.fillText('✦ DISCOVERED ✦', width / 2, height * 0.3);
      ctx.font = `400 20px ${FONT}`;
      ctx.strokeText(latest.text, width / 2, height * 0.3 + 34);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(latest.text, width / 2, height * 0.3 + 34);
      ctx.globalAlpha = 1;
    }

    // Nav line to the autopilot point, with distance.
    if (state.nav) {
      const p = worldToScreen(state.nav.x, state.nav.y);
      const ship = worldToScreen(state.ship.x, state.ship.y);
      ctx.strokeStyle = '#8fd8ffaa';
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(clamp(p.x, 0, width), clamp(p.y, 0, height));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#8fd8ff';
      ctx.beginPath();
      ctx.arc(clamp(p.x, 8, width - 8), clamp(p.y, 8, height - 8), 10, 0, Math.PI * 2);
      ctx.stroke();
      const dist = Math.hypot(state.nav.x - state.ship.x, state.nav.y - state.ship.y);
      ctx.font = `700 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#8fd8ff';
      ctx.fillText(`${Math.round(dist)}m`, clamp(p.x, 60, width - 60), clamp(p.y, 8, height - 8) - 14);
    }
  }

  function wrapText(text, x, y, maxWidth, lineHeight, maxLines = 3) {
    const words = text.split(' ');
    let line = '';
    let lineY = y;
    let lines = 0;
    for (const word of words) {
      const test = line === '' ? word : `${line} ${word}`;
      if (ctx.measureText(test).width > maxWidth && line !== '') {
        if (lines >= maxLines - 1) {
          // No room left: cut the line short with an ellipsis instead of spilling out.
          while (line.length > 0 && ctx.measureText(`${line}…`).width > maxWidth) line = line.slice(0, -1);
          ctx.fillText(`${line}…`, x, lineY);
          return;
        }
        ctx.fillText(line, x, lineY);
        line = word;
        lineY += lineHeight;
        lines += 1;
      } else {
        line = test;
      }
    }
    ctx.fillText(line, x, lineY);
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(2,5,16,0.72)';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.font = `700 54px ${FONT}`;
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText(title, width / 2, height * 0.32);
    ctx.fillStyle = accent;
    ctx.fillText(title, width / 2, height * 0.32);
    ctx.font = `400 21px ${FONT}`;
    ctx.fillStyle = '#eef4fa';
    lines.forEach((line, index) => {
      ctx.fillText(line, width / 2, height * 0.32 + 44 + index * 32);
    });
  }

  function draw(state, screen, best, time, thrusting) {
    resize();
    camera.x = clamp(state.ship.x, width / 2 - 200, WORLD.width - width / 2 + 200);
    camera.y = clamp(state.ship.y, height / 2 - 200, WORLD.height - height / 2 + 200);
    if (state.shake > 0) {
      camera.x += (Math.random() - 0.5) * state.shake * 24;
      camera.y += (Math.random() - 0.5) * state.shake * 24;
    }
    drawBackground(time);
    for (const rock of state.asteroids) drawAsteroid(rock);
    drawHome(time);
    for (const target of state.targets) drawPlanet(target, time);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawShip(state.ship, thrusting, time, state.invulnerable);
      drawHud(state, screen);
    }
    if (screen === SCREEN_TITLE) {
      drawShip(state.ship, false, time, 0);
      drawHud(state, screen);
      overlay('STARLIGHT HARVEST', [
        'Survey the Veridian Reach. Nine wonders wait out there.',
        'Fly with WASD or arrows. Click anywhere to autopilot there.',
        'Hold inside a planet\u2019s ring to scan it. Ice is fuel. Rocks hurt.',
        'Find all 9 targets to complete the survey.',
        'Press SPACE or click to launch.',
        best > 0 ? `Best survey score: ${best}` : '',
      ], '#ffd166');
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['The Reach waits. Press P to keep flying.'], '#8fd8ff');
    } else if (screen === SCREEN_OVER) {
      drawHud(state, screen);
      const reason = state.overReason === 'fuel'
        ? 'Out of fuel, adrift in the dark.'
        : 'Hull breached by the rocks.';
      overlay('MISSION LOST', [
        reason,
        `Surveyed ${state.discovered} of 9 targets  ·  Score ${state.score}`,
        'Press SPACE to fly again.',
      ], '#ff5f4b');
    } else if (screen === SCREEN_WIN) {
      drawHud(state, screen);
      const minutes = Math.floor(state.elapsed / 60);
      const seconds = Math.floor(state.elapsed % 60).toString().padStart(2, '0');
      overlay('SURVEY COMPLETE', [
        `All 9 wonders of the Veridian Reach charted in ${minutes}:${seconds}.`,
        `ORE ${state.ore}  ·  ICE ${state.ice}  ·  DATA ${state.data}  ·  Score ${state.score}`,
        'Press SPACE to survey a new Reach.',
      ], '#7dffa8');
    }
  }

  return { draw, screenToWorld, worldToScreen };
}
