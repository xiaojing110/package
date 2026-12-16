(function() {
	'use strict';
	if (document.body.classList.contains('openonu-login')) return;
	if (window.__openonuToyLoaded) return;
	window.__openonuToyLoaded = true;

	var isZh = ((document.documentElement.getAttribute('lang') || '').toLowerCase().indexOf('zh') === 0) ||
		document.body.className.indexOf('lang_zh') !== -1;

	// Inject minimal styles for floating glass dock
	var st = document.createElement('style');
	st.textContent =
		'.onu-toy-dock{position:fixed;left:16px;bottom:16px;z-index:990;display:flex;align-items:center;gap:6px;' +
		'padding:5px;border-radius:999px;background:rgba(15,17,24,0.78);backdrop-filter:blur(18px) saturate(180%);' +
		'-webkit-backdrop-filter:blur(18px) saturate(180%);border:1px solid rgba(255,255,255,0.14);' +
		'box-shadow:0 8px 28px rgba(0,0,0,0.38);transition:all 0.2s ease;user-select:none;}' +
		':root[data-onu-mode="light"] .onu-toy-dock{background:rgba(255,255,255,0.86);border-color:rgba(13,13,13,0.14);box-shadow:0 8px 24px rgba(5,13,79,0.14);}' +
		'.onu-toy-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:32px;min-width:32px;' +
		'padding:0 10px;border-radius:999px;border:1px solid transparent;background:transparent;color:#e2e8f0;' +
		'font-size:12px;font-weight:600;cursor:pointer;transition:all 0.15s ease;font-family:inherit;white-space:nowrap;}' +
		':root[data-onu-mode="light"] .onu-toy-btn{color:#1e293b;}' +
		'.onu-toy-btn:hover{background:rgba(57,78,255,0.22);border-color:rgba(92,131,255,0.45);color:#fff;}' +
		':root[data-onu-mode="light"] .onu-toy-btn:hover{color:#1f2da0;}' +
		'.onu-toy-btn.is-primary{background:linear-gradient(135deg,#394eff,#4da3ff);color:#fff;box-shadow:0 3px 12px rgba(57,78,255,0.4);}' +
		'.onu-toy-btn.is-primary:hover{filter:brightness(1.1);transform:scale(1.04);}' +
		'.onu-toy-btn.is-active{background:rgba(57,78,255,0.28);border-color:#5c83ff;color:#abcaff;}' +
		'.onu-toy-btn.is-danger:hover{background:rgba(217,19,0,0.25);border-color:rgba(255,82,57,0.5);color:#ff8a7a;}' +
		'.onu-toy-extra{display:none;align-items:center;gap:4px;}' +
		'.onu-toy-dock.is-playing .onu-toy-extra{display:flex;}' +
		'.onu-toy-count{font-family:ui-monospace,monospace;font-size:11px;padding:1px 6px;border-radius:99px;' +
		'background:rgba(255,255,255,0.16);color:#fff;}' +
		'#onu-toy-canvas{position:fixed;inset:0;z-index:980;pointer-events:none;touch-action:none;}';
	document.head.appendChild(st);

	// Create floating dock
	var dock = document.createElement('div');
	dock.className = 'onu-toy-dock';
	dock.innerHTML =
		'<button type="button" class="onu-toy-btn is-primary" id="onu-toy-spawn" title="' + (isZh ? '越点越多！点击光猫可拆机，拖动网线可拉走路由器' : 'Click to spawn ONUs, Routers & Cables! Click ONU to teardown PCB!') + '">' +
			'<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' +
				'<rect x="2" y="13" width="20" height="8" rx="2"/><path d="M6 13V7"/><path d="M18 13V5"/><circle cx="6" cy="17" r="1" fill="currentColor"/><circle cx="10" cy="17" r="1" fill="currentColor"/>' +
			'</svg>' +
			'<span id="onu-toy-spawn-lbl">' + (isZh ? '光猫工坊' : 'ONU Lab') + '</span>' +
			'<span class="onu-toy-count" id="onu-toy-cnt" style="display:none">0</span>' +
		'</button>' +
		'<div class="onu-toy-extra">' +
			'<button type="button" class="onu-toy-btn" id="onu-toy-wire" title="' + (isZh ? '拉一根新网线/光纤插上两台设备' : 'Connect two devices with a physics cable') + '">⚡ ' + (isZh ? '插线' : 'Link') + '</button>' +
			'<button type="button" class="onu-toy-btn" id="onu-toy-open" title="' + (isZh ? '一键拆机/合盖所有光猫' : 'Teardown / Reassemble all ONUs') + '">🔧 ' + (isZh ? '拆机' : 'PCB') + '</button>' +
			'<button type="button" class="onu-toy-btn" id="onu-toy-grav" title="' + (isZh ? '切换太空失重漂浮' : 'Toggle Zero-G float') + '">◎ ' + (isZh ? '失重' : '0G') + '</button>' +
			'<button type="button" class="onu-toy-btn is-danger" id="onu-toy-clear" title="' + (isZh ? '清空屏幕' : 'Clear all') + '">✕</button>' +
		'</div>';
	document.body.appendChild(dock);

	var canvas = null, ctx = null, rafId = null;
	var W = window.innerWidth, H = window.innerHeight, DPR = Math.min(window.devicePixelRatio || 1, 2);
	var devices = [], cables = [], debris = [], pulses = [], floatTexts = [];
	var zeroG = false, running = false, spawnCount = 0, tick = 0;
	var drag = null; // { type:'device'|'cable', obj, idx, offX, offY, downX, downY, moved }
	var hoverTarget = null;
	var MAX_DEVICES = 30, MAX_CABLES = 20;

	function initCanvas() {
		if (canvas) return;
		canvas = document.createElement('canvas');
		canvas.id = 'onu-toy-canvas';
		document.body.appendChild(canvas);
		ctx = canvas.getContext('2d');
		resize();
		window.addEventListener('resize', resize);
		window.addEventListener('pointermove', onPointerMove, { passive: true });
		canvas.addEventListener('pointerdown', onPointerDown);
		window.addEventListener('pointerup', onPointerUp);
		window.addEventListener('pointercancel', onPointerUp);
	}

	function resize() {
		if (!canvas) return;
		W = window.innerWidth;
		H = window.innerHeight;
		DPR = Math.min(window.devicePixelRatio || 1, 2);
		canvas.width = Math.floor(W * DPR);
		canvas.height = Math.floor(H * DPR);
		canvas.style.width = W + 'px';
		canvas.style.height = H + 'px';
		ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
	}

	function updateDockCount() {
		var cnt = document.getElementById('onu-toy-cnt');
		if (!cnt) return;
		var n = devices.length + cables.length;
		cnt.textContent = String(n);
		cnt.style.display = n > 0 ? '' : 'none';
		dock.classList.toggle('is-playing', n > 0);
	}

	function addFloatText(x, y, text, color) {
		floatTexts.push({ x: x, y: y, vy: -1.35, text: text, color: color || '#abcaff', life: 56, maxLife: 56 });
	}

	function addPulse(x, y, color, maxR) {
		pulses.push({ x: x, y: y, r: 10, maxR: maxR || 120, color: color || '#4da3ff', life: 36, maxLife: 36 });
	}

	function spawnDebris(x, y, kind, angle, vx, vy, color) {
		debris.push({
			x: x, y: y, vx: vx, vy: vy, a: angle || 0,
			va: (Math.random() - 0.5) * 0.25,
			kind: kind, color: color || '#e2e8f0', life: 95, maxLife: 95
		});
	}

	function createDevice(kind, x, y, vx, vy) {
		var w = 114, h = 68, r = 46;
		if (kind === 'router') { w = 118; h = 62; r = 46; }
		else if (kind === 'switch') { w = 122; h = 48; r = 44; }
		else if (kind === 'sfp') { w = 80; h = 28; r = 28; }

		var dev = {
			id: Math.random().toString(36).slice(2, 9),
			kind: kind,
			x: x, y: y,
			vx: vx !== undefined ? vx : (Math.random() * 6 + 2),
			vy: vy !== undefined ? vy : -(Math.random() * 8 + 7),
			a: (Math.random() - 0.5) * 0.35,
			va: (Math.random() - 0.5) * 0.08,
			w: w, h: h, r: r,
			state: 0, // ONU: 0=closed, 1=PCB exposed, 2=turbo spark; Router: antenna flap
			turboTimer: 0,
			laserTimer: 0,
			scanTimer: 0,
			ledPhase: Math.random() * 100,
			tint: ['#f1f5f9', '#e2e8f0', '#1e2433'][Math.floor(Math.random() * 3)],
			ports: kind === 'sfp'
				? [{ lx: -36, ly: 0, type: 'fiber' }]
				: kind === 'onu'
				? [{ lx: -40, ly: 24, type: 'fiber' }, { lx: 0, ly: 24, type: 'eth' }, { lx: 34, ly: 24, type: 'eth' }]
				: [{ lx: -36, ly: 20, type: 'eth' }, { lx: 0, ly: 20, type: 'eth' }, { lx: 36, ly: 20, type: 'eth' }]
		};
		devices.push(dev);
		if (devices.length > MAX_DEVICES) {
			var removed = devices.shift();
			cables.forEach(function(c) {
				if (c.endA && c.endA.dev === removed) c.endA = null;
				if (c.endB && c.endB.dev === removed) c.endB = null;
			});
		}
		return dev;
	}

	function getPortWorld(dev, portIdx) {
		var p = dev.ports[portIdx] || dev.ports[0];
		var cos = Math.cos(dev.a), sin = Math.sin(dev.a);
		return {
			x: dev.x + p.lx * cos - p.ly * sin,
			y: dev.y + p.lx * sin + p.ly * cos,
			type: p.type
		};
	}

	function createCable(cableType, endA, endB, startX, startY) {
		var isFiber = (cableType === 'fiber');
		var colors = isFiber ? ['#facc15', '#fde047'] : ['#3b82f6', '#38bdf8', '#f97316', '#22d3ee', '#6366f1'];
		var color = colors[Math.floor(Math.random() * colors.length)];
		var count = 14;
		var segLen = isFiber ? 17 : 18;
		var pA = endA ? getPortWorld(endA.dev, endA.portIdx) : { x: startX || W * 0.3, y: startY || H - 80 };
		var pB = endB ? getPortWorld(endB.dev, endB.portIdx) : { x: pA.x + 150, y: pA.y - 30 };

		var pts = [];
		for (var i = 0; i < count; i++) {
			var t = i / (count - 1);
			var px = pA.x + (pB.x - pA.x) * t;
			var py = pA.y + (pB.y - pA.y) * t + Math.sin(t * Math.PI) * 24;
			pts.push({ x: px, y: py, ox: px, oy: py });
		}
		var cable = {
			type: cableType,
			color: color,
			pts: pts,
			segLen: segLen,
			endA: endA || null,
			endB: endB || null,
			packets: [
				{ t: Math.random(), dir: 1, speed: 0.012 + Math.random() * 0.01 },
				{ t: Math.random(), dir: -1, speed: 0.012 + Math.random() * 0.01 }
			]
		};
		cables.push(cable);
		if (cables.length > MAX_CABLES) cables.shift();
		return cable;
	}

	function findFreePort(dev, preferType) {
		for (var i = 0; i < dev.ports.length; i++) {
			if (preferType && dev.ports[i].type !== preferType) continue;
			var used = cables.some(function(c) {
				return (c.endA && c.endA.dev === dev && c.endA.portIdx === i) ||
					(c.endB && c.endB.dev === dev && c.endB.portIdx === i);
			});
			if (!used) return i;
		}
		return 0;
	}

	function spawnWave() {
		initCanvas();
		startLoop();
		spawnCount++;
		var bx = 90 + Math.random() * 60;
		var by = H - 70;

		if (spawnCount === 1) {
			// First click: immediately spawn an ONU + Router linked by a blue Cat6 cable!
			var onu = createDevice('onu', bx + 20, by - 40, 4.5, -11);
			var rtr = createDevice('router', bx + 180, by - 60, 7.5, -12.5);
			createCable('eth', { dev: onu, portIdx: 1 }, { dev: rtr, portIdx: 1 });
			addFloatText(bx + 110, by - 95, isZh ? '拖动网线可拉着路由器走 · 点击光猫可拆机!' : 'Drag cable to pull router · Click ONU to teardown!', '#abcaff');
		} else if (spawnCount % 4 === 2) {
			var sfp = createDevice('sfp', bx + 20, by - 30, 5 + Math.random() * 5, -(9 + Math.random() * 4));
			var lastOnu = devices.slice().reverse().find(function(d) { return d.kind === 'onu'; });
			if (lastOnu) {
				createCable('fiber', { dev: sfp, portIdx: 0 }, { dev: lastOnu, portIdx: 0 });
				addFloatText(sfp.x, sfp.y - 24, 'SC/APC PON O5', '#fde047');
			} else {
				createCable('fiber', { dev: sfp, portIdx: 0 }, null, sfp.x, sfp.y);
			}
		} else if (spawnCount % 4 === 3) {
			var sw = createDevice('switch', bx + 30, by - 40, 4 + Math.random() * 6, -(10 + Math.random() * 4));
			if (devices.length >= 2) {
				var peer = devices[Math.floor(Math.random() * (devices.length - 1))];
				createCable('eth', { dev: sw, portIdx: findFreePort(sw, 'eth') }, { dev: peer, portIdx: findFreePort(peer, 'eth') });
			}
		} else {
			var pool = ['onu', 'router', 'onu', 'switch', 'sfp'];
			var k = pool[Math.floor(Math.random() * pool.length)];
			var d = createDevice(k, bx + Math.random() * 40, by - 30, 3 + Math.random() * 8, -(9 + Math.random() * 5));
			if (devices.length >= 2 && Math.random() < 0.65) {
				var target = devices[Math.floor(Math.random() * (devices.length - 1))];
				var cType = (k === 'sfp' || target.kind === 'sfp') ? 'fiber' : (Math.random() < 0.25 ? 'fiber' : 'eth');
				createCable(cType, { dev: d, portIdx: findFreePort(d, cType) }, { dev: target, portIdx: findFreePort(target, cType) });
			}
		}
		updateDockCount();
	}

	function linkRandomDevices() {
		if (devices.length < 2) { spawnWave(); return; }
		var a = devices[Math.floor(Math.random() * devices.length)];
		var b = devices[Math.floor(Math.random() * devices.length)];
		var guard = 0;
		while (b === a && guard++ < 8) b = devices[Math.floor(Math.random() * devices.length)];
		var cType = (a.kind === 'sfp' || b.kind === 'sfp' || Math.random() < 0.3) ? 'fiber' : 'eth';
		createCable(cType, { dev: a, portIdx: findFreePort(a, cType) }, { dev: b, portIdx: findFreePort(b, cType) });
		addFloatText((a.x + b.x) / 2, (a.y + b.y) / 2 - 20, cType === 'fiber' ? '10G-PON LINK UP' : '2.5G LINK UP', cType === 'fiber' ? '#fde047' : '#4ade80');
		updateDockCount();
	}

	function toggleAllTeardown() {
		var onus = devices.filter(function(d) { return d.kind === 'onu'; });
		if (!onus.length) {
			var d = createDevice('onu', W * 0.45, H * 0.4, 0, -5);
			onus = [d];
		}
		var anyClosed = onus.some(function(d) { return d.state === 0; });
		onus.forEach(function(d) {
			if (anyClosed && d.state === 0) triggerOnuClick(d);
			else if (!anyClosed) { d.state = 0; addFloatText(d.x, d.y - 38, isZh ? '合盖装回' : 'Case Closed', '#94a3b8'); }
		});
		updateDockCount();
	}

	function triggerOnuClick(d) {
		if (d.state === 0) {
			d.state = 1;
			d.vy -= 4.5;
			d.va += (Math.random() - 0.5) * 0.14;
			// Flying top plastic cover + 4 spinning '+' screws!
			spawnDebris(d.x, d.y - 12, 'shell', d.a, d.vx + (Math.random() - 0.5) * 6, -8.5, d.tint);
			for (var s = 0; s < 4; s++) {
				spawnDebris(d.x + (s % 2 ? 32 : -32), d.y + (s < 2 ? -18 : 18), 'screw', 0, (Math.random() - 0.5) * 9, -(4 + Math.random() * 6), '#cbd5e1');
			}
			addFloatText(d.x, d.y - 42, isZh ? '拆机！露出 PCB 主板' : 'TEARDOWN · PCB EXPOSED', '#4ade80');
		} else if (d.state === 1) {
			d.state = 2;
			d.turboTimer = 110;
			d.vy -= 3;
			addPulse(d.x, d.y, '#394eff', 110);
			addFloatText(d.x, d.y - 44, '+1.4GHz TURBO · -18.2 dBm', '#5c83ff');
		} else {
			d.state = 0;
			d.vy -= 2.5;
			addFloatText(d.x, d.y - 40, isZh ? '外壳已装回' : 'Case Reassembled', '#abcaff');
		}
	}

	function triggerDeviceClick(d) {
		if (d.kind === 'onu') {
			triggerOnuClick(d);
		} else if (d.kind === 'router') {
			d.state = (d.state + 1) % 2;
			d.vy -= 3.5;
			addPulse(d.x, d.y - 26, '#4da3ff', 165);
			addPulse(d.x, d.y - 26, '#394eff', 110);
			addFloatText(d.x, d.y - 48, isZh ? 'Wi-Fi 信号脉冲!' : 'Wi-Fi TX BURST!', '#4da3ff');
			// Gently push nearby devices with radio wave
			devices.forEach(function(other) {
				if (other === d) return;
				var dx = other.x - d.x, dy = other.y - d.y;
				var dist = Math.hypot(dx, dy) || 1;
				if (dist < 220) {
					other.vx += (dx / dist) * 5.5;
					other.vy += (dy / dist) * 5.5 - 2;
				}
			});
		} else if (d.kind === 'sfp') {
			d.laserTimer = 42;
			d.vx -= Math.cos(d.a) * 5;
			d.vy -= Math.sin(d.a) * 5 + 1.5;
			addFloatText(d.x, d.y - 26, '10G LASER TX', '#22d3ee');
		} else if (d.kind === 'switch') {
			d.scanTimer = 70;
			d.vy -= 3;
			addPulse(d.x, d.y, '#22c55e', 95);
			addFloatText(d.x, d.y - 36, 'L2 HW OFFLOAD', '#4ade80');
		}
	}

	// Hit-testing: devices first, then cable plugs & segments
	function hitTest(mx, my) {
		for (var i = devices.length - 1; i >= 0; i--) {
			var d = devices[i];
			var dx = mx - d.x, dy = my - d.y;
			var cos = Math.cos(-d.a), sin = Math.sin(-d.a);
			var lx = dx * cos - dy * sin;
			var ly = dx * sin + dy * cos;
			if (Math.abs(lx) <= d.w * 0.56 && Math.abs(ly) <= d.h * 0.62) {
				return { type: 'device', obj: d };
			}
		}
		// Check cables (endpoints first, then rope points)
		var best = null, bestDist = 18;
		for (var ci = cables.length - 1; ci >= 0; ci--) {
			var c = cables[ci];
			for (var pi = 0; pi < c.pts.length; pi++) {
				var dist = Math.hypot(mx - c.pts[pi].x, my - c.pts[pi].y);
				var thresh = (pi === 0 || pi === c.pts.length - 1) ? 20 : 15;
				if (dist < thresh && dist < bestDist) {
					bestDist = dist;
					best = { type: 'cable', obj: c, idx: pi };
				}
			}
		}
		return best;
	}

	function onPointerMove(ev) {
		if (!running || !canvas) return;
		var mx = ev.clientX, my = ev.clientY;
		if (drag) {
			if (Math.hypot(mx - drag.downX, my - drag.downY) > 6) drag.moved = true;
			drag.mx = mx;
			drag.my = my;
			canvas.style.pointerEvents = 'auto';
			canvas.style.cursor = 'grabbing';
			return;
		}
		// Don't steal hover over the dock itself
		var elUnder = document.elementFromPoint(mx, my);
		if (elUnder && elUnder.closest && elUnder.closest('.onu-toy-dock')) {
			canvas.style.pointerEvents = 'none';
			hoverTarget = null;
			return;
		}
		hoverTarget = hitTest(mx, my);
		if (hoverTarget) {
			canvas.style.pointerEvents = 'auto';
			canvas.style.cursor = 'grab';
		} else {
			canvas.style.pointerEvents = 'none';
			canvas.style.cursor = '';
		}
	}

	function onPointerDown(ev) {
		if (!running) return;
		var mx = ev.clientX, my = ev.clientY;
		var hit = hitTest(mx, my);
		if (!hit) {
			canvas.style.pointerEvents = 'none';
			return;
		}
		ev.preventDefault();
		if (hit.type === 'device') {
			// Bring to front
			var idx = devices.indexOf(hit.obj);
			if (idx !== -1) { devices.splice(idx, 1); devices.push(hit.obj); }
			drag = {
				type: 'device', obj: hit.obj,
				offX: hit.obj.x - mx, offY: hit.obj.y - my,
				downX: mx, downY: my, mx: mx, my: my, moved: false
			};
		} else {
			var c = hit.obj;
			var pidx = hit.idx;
			// Clicking directly on an endpoint allows unplugging if dragged away
			drag = {
				type: 'cable', obj: c, idx: pidx,
				downX: mx, downY: my, mx: mx, my: my, moved: false
			};
		}
		canvas.style.cursor = 'grabbing';
	}

	function onPointerUp(ev) {
		if (!drag) return;
		var cur = drag;
		drag = null;
		canvas.style.cursor = 'grab';

		if (!cur.moved) {
			if (cur.type === 'device') {
				triggerDeviceClick(cur.obj);
			} else if (cur.type === 'cable') {
				// Click on plugged end -> unplug!
				var c = cur.obj;
				if (cur.idx === 0 && c.endA) {
					addFloatText(c.pts[0].x, c.pts[0].y - 16, 'LINK DOWN', '#ff6b57');
					c.endA = null;
				} else if (cur.idx === c.pts.length - 1 && c.endB) {
					addFloatText(c.pts[c.pts.length - 1].x, c.pts[c.pts.length - 1].y - 16, 'LINK DOWN', '#ff6b57');
					c.endB = null;
				}
			}
			return;
		}

		// Snap loose cable end into nearby device port on release!
		if (cur.type === 'cable') {
			var cable = cur.obj;
			var isA = (cur.idx === 0 && !cable.endA);
			var isB = (cur.idx === cable.pts.length - 1 && !cable.endB);
			if (isA || isB) {
				var pt = cable.pts[cur.idx];
				var bestDev = null, bestPort = 0, bestD = 42;
				devices.forEach(function(d) {
					for (var i = 0; i < d.ports.length; i++) {
						var pw = getPortWorld(d, i);
						var dist = Math.hypot(pt.x - pw.x, pt.y - pw.y);
						if (dist < bestD) { bestD = dist; bestDev = d; bestPort = i; }
					}
				});
				if (bestDev) {
					if (isA) cable.endA = { dev: bestDev, portIdx: bestPort };
					else cable.endB = { dev: bestDev, portIdx: bestPort };
					addPulse(pt.x, pt.y, '#4ade80', 48);
					addFloatText(pt.x, pt.y - 20, cable.type === 'fiber' ? 'PON O5 LINK UP!' : '2.5G LINK UP!', '#4ade80');
				}
			}
		}
	}

	// =========================================================================
	// Physics Simulation Step (Rigid Bodies + Coupled 14-Node Verlet Cables)
	// =========================================================================
	function stepPhysics() {
		tick++;
		var gy = zeroG ? 0 : 0.44;
		var damp = zeroG ? 0.994 : 0.985;

		// 1. Update devices
		for (var i = 0; i < devices.length; i++) {
			var d = devices[i];
			if (d.turboTimer > 0) d.turboTimer--;
			if (d.laserTimer > 0) d.laserTimer--;
			if (d.scanTimer > 0) d.scanTimer--;

			if (drag && drag.type === 'device' && drag.obj === d) {
				var tx = drag.mx + drag.offX;
				var ty = drag.my + drag.offY;
				d.vx = (tx - d.x) * 0.45;
				d.vy = (ty - d.y) * 0.45;
				d.x = tx;
				d.y = ty;
				d.va *= 0.85;
				d.a += d.vx * 0.008;
			} else {
				d.vy += gy;
				d.vx *= damp;
				d.vy *= damp;
				d.va *= 0.94;
				if (zeroG) {
					d.vx += Math.sin(tick * 0.015 + d.ledPhase) * 0.015;
					d.vy += Math.cos(tick * 0.013 + d.ledPhase) * 0.015;
				}
				d.x += d.vx;
				d.y += d.vy;
				d.a += d.va;
				if (!zeroG && Math.abs(d.vy) < 0.6 && d.y > H - d.h * 0.6) {
					d.a *= 0.88; // gently settle flat on floor
				}
			}

			// Wall & floor bounds
			var padX = d.w * 0.48, padY = d.h * 0.5;
			if (d.x < padX) { d.x = padX; d.vx = Math.abs(d.vx) * 0.45; }
			if (d.x > W - padX) { d.x = W - padX; d.vx = -Math.abs(d.vx) * 0.45; }
			if (d.y < padY + 56) { d.y = padY + 56; d.vy = Math.abs(d.vy) * 0.45; }
			if (d.y > H - padY - 6) {
				d.y = H - padY - 6;
				if (Math.abs(d.vy) > 2) d.vy = -d.vy * 0.36;
				else d.vy = 0;
				d.vx *= 0.86;
			}
		}

		// 2. Soft device-to-device separation so piled ONUs/Routers bounce realistically
		for (var i = 0; i < devices.length; i++) {
			for (var j = i + 1; j < devices.length; j++) {
				var a = devices[i], b = devices[j];
				var dx = b.x - a.x, dy = b.y - a.y;
				var dist = Math.hypot(dx, dy) || 0.01;
				var minDist = (a.r + b.r) * 0.86;
				if (dist < minDist) {
					var overlap = (minDist - dist) * 0.36;
					var nx = dx / dist, ny = dy / dist;
					var aDrag = drag && drag.type === 'device' && drag.obj === a;
					var bDrag = drag && drag.type === 'device' && drag.obj === b;
					if (!aDrag) { a.x -= nx * overlap; a.y -= ny * overlap; a.vx -= nx * overlap * 0.18; a.vy -= ny * overlap * 0.18; }
					if (!bDrag) { b.x += nx * overlap; b.y += ny * overlap; b.vx += nx * overlap * 0.18; b.vy += ny * overlap * 0.18; }
				}
			}
		}

		// 3. Verlet cable integration + coupled device pulling!
		for (var ci = 0; ci < cables.length; ci++) {
			var c = cables[ci];
			var pts = c.pts;
			var n = pts.length;
			var isDraggedCable = (drag && drag.type === 'cable' && drag.obj === c);

			for (var k = 0; k < n; k++) {
				var pt = pts[k];
				var vx = (pt.x - pt.ox) * 0.96;
				var vy = (pt.y - pt.oy) * 0.96;
				pt.ox = pt.x;
				pt.oy = pt.y;
				pt.x += vx;
				pt.y += vy + (zeroG ? 0 : 0.36);
				if (pt.y > H - 4) { pt.y = H - 4; }
				if (pt.x < 4) pt.x = 4;
				if (pt.x > W - 4) pt.x = W - 4;
			}

			// Constraint iterations (coupled rope <-> plugged devices!)
			for (var it = 0; it < 12; it++) {
				if (isDraggedCable) {
					pts[drag.idx].x = drag.mx;
					pts[drag.idx].y = drag.my;
				}
				// Couple endA
				if (c.endA) {
					var pwA = getPortWorld(c.endA.dev, c.endA.portIdx);
					var devA = c.endA.dev;
					var devADragged = (drag && drag.type === 'device' && drag.obj === devA);
					var exA = pts[0].x - pwA.x, eyA = pts[0].y - pwA.y;
					if (isDraggedCable && !devADragged) {
						// Pull the plugged device directly with the cable!
						devA.x += exA * 0.34;
						devA.y += eyA * 0.34;
						devA.vx += exA * 0.075;
						devA.vy += eyA * 0.075;
						devA.va += ((pwA.x - devA.x) * eyA - (pwA.y - devA.y) * exA) * 0.00004;
						pwA = getPortWorld(devA, c.endA.portIdx);
					} else if (!devADragged && Math.hypot(exA, eyA) > 2) {
						devA.x += exA * 0.18;
						devA.y += eyA * 0.18;
						devA.vx += exA * 0.03;
						devA.vy += eyA * 0.03;
						pwA = getPortWorld(devA, c.endA.portIdx);
					}
					pts[0].x = pwA.x;
					pts[0].y = pwA.y;
				}
				// Couple endB
				if (c.endB) {
					var pwB = getPortWorld(c.endB.dev, c.endB.portIdx);
					var devB = c.endB.dev;
					var devBDragged = (drag && drag.type === 'device' && drag.obj === devB);
					var exB = pts[n - 1].x - pwB.x, eyB = pts[n - 1].y - pwB.y;
					if (isDraggedCable && !devBDragged) {
						devB.x += exB * 0.34;
						devB.y += eyB * 0.34;
						devB.vx += exB * 0.075;
						devB.vy += eyB * 0.075;
						devB.va += ((pwB.x - devB.x) * eyB - (pwB.y - devB.y) * exB) * 0.00004;
						pwB = getPortWorld(devB, c.endB.portIdx);
					} else if (!devBDragged && Math.hypot(exB, eyB) > 2) {
						devB.x += exB * 0.18;
						devB.y += eyB * 0.18;
						devB.vx += exB * 0.03;
						devB.vy += eyB * 0.03;
						pwB = getPortWorld(devB, c.endB.portIdx);
					}
					pts[n - 1].x = pwB.x;
					pts[n - 1].y = pwB.y;
				}

				// Relax rope segments
				for (var k = 0; k < n - 1; k++) {
					var p1 = pts[k], p2 = pts[k + 1];
					var dx = p2.x - p1.x, dy = p2.y - p1.y;
					var dist = Math.hypot(dx, dy) || 0.001;
					var diff = (dist - c.segLen) / dist;
					var pin1 = (isDraggedCable && drag.idx === k);
					var pin2 = (isDraggedCable && drag.idx === k + 1);
					if (pin1 && !pin2) { p2.x -= dx * diff; p2.y -= dy * diff; }
					else if (!pin1 && pin2) { p1.x += dx * diff; p1.y += dy * diff; }
					else if (!pin1 && !pin2) {
						p1.x += dx * diff * 0.5; p1.y += dy * diff * 0.5;
						p2.x -= dx * diff * 0.5; p2.y -= dy * diff * 0.5;
					}
				}
			}

			// Extreme yank unplug check
			if (c.endA && c.endB) {
				var span = Math.hypot(pts[0].x - pts[n - 1].x, pts[0].y - pts[n - 1].y);
				if (span > c.segLen * (n - 1) * 2.1) {
					addFloatText(pts[n - 1].x, pts[n - 1].y - 16, 'LINK DOWN!', '#ff6b57');
					c.endB = null;
				}
			}

			// Advance live data packets along connected cables
			if (c.endA && c.endB) {
				c.packets.forEach(function(pk) {
					pk.t += pk.dir * pk.speed;
					if (pk.t > 1) { pk.t = 1; pk.dir = -1; }
					if (pk.t < 0) { pk.t = 0; pk.dir = 1; }
				});
			}
		}

		// 4. Update debris, pulses, floating texts
		for (var i = debris.length - 1; i >= 0; i--) {
			var b = debris[i];
			b.vy += 0.38; b.x += b.vx; b.y += b.vy; b.a += b.va; b.life--;
			if (b.life <= 0) debris.splice(i, 1);
		}
		for (var i = pulses.length - 1; i >= 0; i--) {
			var p = pulses[i];
			p.r += (p.maxR - p.r) * 0.14; p.life--;
			if (p.life <= 0) pulses.splice(i, 1);
		}
		for (var i = floatTexts.length - 1; i >= 0; i--) {
			var ft = floatTexts[i];
			ft.y += ft.vy; ft.life--;
			if (ft.life <= 0) floatTexts.splice(i, 1);
		}
	}

	// =========================================================================
	// Detailed Zero-Brand Vector Rendering
	// =========================================================================
	function roundRect(x, y, w, h, r) {
		ctx.beginPath();
		ctx.moveTo(x + r, y);
		ctx.arcTo(x + w, y, x + w, y + h, r);
		ctx.arcTo(x + w, y + h, x, y + h, r);
		ctx.arcTo(x, y + h, x, y, r);
		ctx.arcTo(x, y, x + w, y, r);
		ctx.closePath();
	}

	function drawOnu(d) {
		var w = d.w, h = d.h;
		ctx.save();
		ctx.translate(d.x, d.y);
		ctx.rotate(d.a);

		// Drop shadow
		ctx.shadowColor = 'rgba(0,0,0,0.42)';
		ctx.shadowBlur = 14;
		ctx.shadowOffsetY = 6;

		if (d.state === 0) {
			// --- CLOSED GENERIC ONT CHASSIS (ZERO BRANDS) ---
			var darkBody = (d.tint === '#1e2433');
			roundRect(-w / 2, -h / 2, w, h, 11);
			ctx.fillStyle = d.tint;
			ctx.fill();
			ctx.shadowColor = 'transparent';
			ctx.lineWidth = 1.6;
			ctx.strokeStyle = darkBody ? '#3b455e' : '#94a3b8';
			ctx.stroke();

			// Cooling vent slots on top
			ctx.fillStyle = darkBody ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.14)';
			for (var v = -34; v <= 34; v += 8) {
				roundRect(v - 2, -h / 2 + 8, 4, 16, 2);
				ctx.fill();
			}

			// Minimal generic "ONU" indicator strip
			roundRect(-w / 2 + 10, 2, w - 20, 14, 5);
			ctx.fillStyle = darkBody ? '#0f131d' : '#1e293b';
			ctx.fill();

			// Blinking status LEDs (PWR, PON, 2.5G, LAN, USB)
			var leds = ['#22c55e', '#4da3ff', '#38bdf8', '#22c55e', '#facc15'];
			for (var i = 0; i < leds.length; i++) {
				var on = (i === 0) || (Math.sin(tick * 0.14 + d.ledPhase + i * 1.9) > -0.2);
				ctx.beginPath();
				ctx.arc(-34 + i * 14, 9, 2.6, 0, Math.PI * 2);
				ctx.fillStyle = on ? leds[i] : 'rgba(255,255,255,0.15)';
				ctx.fill();
			}
			ctx.fillStyle = '#94a3b8';
			ctx.font = 'bold 8px ui-monospace, monospace';
			ctx.fillText('ONU', 26, 12);
		} else {
			// --- EXPOSED PCB TEARDOWN VIEW!! ---
			// Outer shell rim
			roundRect(-w / 2, -h / 2, w, h, 10);
			ctx.fillStyle = '#0f2e1f';
			ctx.fill();
			ctx.shadowColor = 'transparent';
			ctx.lineWidth = 2;
			ctx.strokeStyle = '#1f5e3e';
			ctx.stroke();

			// Inner PCB board
			roundRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 7);
			ctx.fillStyle = '#14532d';
			ctx.fill();

			// Copper PCB traces
			ctx.strokeStyle = 'rgba(74, 222, 128, 0.28)';
			ctx.lineWidth = 1.2;
			ctx.beginPath();
			ctx.moveTo(-40, -14); ctx.lineTo(-10, -14); ctx.lineTo(-10, 0);
			ctx.moveTo(8, 0); ctx.lineTo(28, 0); ctx.lineTo(36, 14);
			ctx.moveTo(-20, 14); ctx.lineTo(14, 14);
			ctx.stroke();

			// Metallic ARM64 Main SoC Chip
			roundRect(-18, -16, 26, 26, 3);
			ctx.fillStyle = d.state === 2 ? '#1e3a8a' : '#1e293b';
			ctx.fill();
			ctx.strokeStyle = d.state === 2 ? '#60a5fa' : '#94a3b8';
			ctx.lineWidth = 1.2;
			ctx.stroke();
			ctx.fillStyle = '#e2e8f0';
			ctx.font = 'bold 6.5px ui-monospace, monospace';
			ctx.fillText('ARM64', -16, -1);

			// Turbo electric sparks when state === 2
			if (d.state === 2) {
				ctx.strokeStyle = '#60a5fa';
				ctx.lineWidth = 1.5;
				for (var sp = 0; sp < 4; sp++) {
					var ang = tick * 0.22 + sp * 1.57;
					ctx.beginPath();
					ctx.moveTo(-5 + Math.cos(ang) * 14, -3 + Math.sin(ang) * 14);
					ctx.lineTo(-5 + Math.cos(ang + 0.3) * 23, -3 + Math.sin(ang + 0.3) * 23);
					ctx.stroke();
				}
			}

			// Silver cylindrical BOSA optical module + coiled yellow fiber!
			roundRect(-48, -22, 20, 11, 4);
			ctx.fillStyle = '#cbd5e1';
			ctx.fill();
			ctx.strokeStyle = '#facc15';
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.moveTo(-38, -11);
			ctx.bezierCurveTo(-50, 2, -26, 6, -40, 22);
			ctx.stroke();

			// NAND Flash & RAM ICs
			roundRect(16, -20, 18, 12, 2);
			ctx.fillStyle = '#0f172a'; ctx.fill();
			roundRect(16, -3, 14, 14, 2);
			ctx.fillStyle = '#1e293b'; ctx.fill();

			// 4-pin Golden UART TTL Header
			for (var u = 0; u < 4; u++) {
				ctx.beginPath();
				ctx.arc(41, -18 + u * 6, 1.8, 0, Math.PI * 2);
				ctx.fillStyle = '#facc15';
				ctx.fill();
			}
			// SMD blinking LEDs on PCB
			ctx.beginPath();
			ctx.arc(-26, 14, 2.2, 0, Math.PI * 2);
			ctx.fillStyle = (tick % 24 < 12) ? '#4ade80' : '#166534';
			ctx.fill();
		}

		// Bottom ports (Green SC/APC optical + RJ45 jacks)
		d.ports.forEach(function(p) {
			roundRect(p.lx - 6, p.ly - 3, 12, 7, 2);
			ctx.fillStyle = p.type === 'fiber' ? '#16a34a' : '#334155';
			ctx.fill();
			ctx.strokeStyle = '#64748b';
			ctx.lineWidth = 0.8;
			ctx.stroke();
		});
		ctx.restore();
	}

	function drawRouter(d) {
		var w = d.w, h = d.h;
		ctx.save();
		ctx.translate(d.x, d.y);
		ctx.rotate(d.a);

		// 4 sleek antennas
		var flap = d.state ? 0.16 : 0;
		var ants = [-42, -16, 16, 42];
		ctx.strokeStyle = '#334155';
		ctx.lineWidth = 5;
		ctx.lineCap = 'round';
		ants.forEach(function(ax, i) {
			var tilt = (i < 2 ? -0.18 - flap : 0.18 + flap);
			ctx.beginPath();
			ctx.moveTo(ax, -h / 2 + 4);
			ctx.lineTo(ax + Math.sin(tilt) * 34, -h / 2 - 28);
			ctx.stroke();
		});

		ctx.shadowColor = 'rgba(0,0,0,0.45)';
		ctx.shadowBlur = 14;
		ctx.shadowOffsetY = 6;
		roundRect(-w / 2, -h / 2 + 6, w, h - 10, 12);
		ctx.fillStyle = '#181c28';
		ctx.fill();
		ctx.shadowColor = 'transparent';
		ctx.lineWidth = 1.6;
		ctx.strokeStyle = '#394eff';
		ctx.stroke();

		// Glowing front lightbar
		roundRect(-w / 2 + 16, -2, w - 32, 5, 3);
		ctx.fillStyle = (Math.sin(tick * 0.08 + d.ledPhase) > -0.6) ? '#4da3ff' : '#394eff';
		ctx.fill();

		// Ports
		d.ports.forEach(function(p) {
			roundRect(p.lx - 6, p.ly - 3, 12, 7, 2);
			ctx.fillStyle = '#0f172a';
			ctx.fill();
			ctx.strokeStyle = '#475569';
			ctx.lineWidth = 0.9;
			ctx.stroke();
		});
		ctx.restore();
	}

	function drawSwitch(d) {
		var w = d.w, h = d.h;
		ctx.save();
		ctx.translate(d.x, d.y);
		ctx.rotate(d.a);
		ctx.shadowColor = 'rgba(0,0,0,0.42)';
		ctx.shadowBlur = 12;
		ctx.shadowOffsetY = 5;

		roundRect(-w / 2, -h / 2, w, h, 8);
		ctx.fillStyle = '#262b38';
		ctx.fill();
		ctx.shadowColor = 'transparent';
		ctx.lineWidth = 1.5;
		ctx.strokeStyle = '#64748b';
		ctx.stroke();

		// 5 RJ45 ports + 1 SFP+ cage
		for (var i = 0; i < 5; i++) {
			var px = -46 + i * 17;
			roundRect(px, -8, 12, 12, 2);
			ctx.fillStyle = '#0f172a'; ctx.fill();
			var lit = (d.scanTimer > 0) ? ((Math.floor(tick / 4) % 5) === i) : (Math.sin(tick * 0.16 + i + d.ledPhase) > 0);
			ctx.fillStyle = lit ? '#4ade80' : '#334155';
			ctx.fillRect(px + 2, -13, 8, 3);
		}
		roundRect(40, -10, 14, 16, 2);
		ctx.fillStyle = '#1e293b'; ctx.fill();
		ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1; ctx.stroke();
		ctx.restore();
	}

	function drawSfp(d) {
		var w = d.w, h = d.h;
		ctx.save();
		ctx.translate(d.x, d.y);
		ctx.rotate(d.a);

		// Laser pulse beam if clicked!
		if (d.laserTimer > 0) {
			ctx.save();
			var alpha = d.laserTimer / 42;
			ctx.strokeStyle = 'rgba(56, 189, 248, ' + alpha + ')';
			ctx.lineWidth = 4;
			ctx.beginPath();
			ctx.moveTo(w / 2, 0);
			ctx.lineTo(w / 2 + 220, 0);
			ctx.stroke();
			ctx.strokeStyle = 'rgba(255, 255, 255, ' + alpha + ')';
			ctx.lineWidth = 1.6;
			ctx.stroke();
			ctx.restore();
		}

		// Silver metal SFP+ barrel
		roundRect(-w / 2 + 8, -h / 2, w - 14, h, 4);
		ctx.fillStyle = '#cbd5e1';
		ctx.fill();
		ctx.strokeStyle = '#64748b';
		ctx.lineWidth = 1.2;
		ctx.stroke();

		// Blue bail latch at front
		roundRect(w / 2 - 10, -h / 2 - 2, 10, h + 4, 3);
		ctx.fillStyle = '#394eff';
		ctx.fill();

		// Gold edge connector fingers at back
		roundRect(-w / 2, -h / 2 + 4, 10, h - 8, 2);
		ctx.fillStyle = '#eab308';
		ctx.fill();

		ctx.fillStyle = '#1e293b';
		ctx.font = 'bold 8px ui-monospace, monospace';
		ctx.fillText('SFP+', -14, 3);
		ctx.restore();
	}

	function drawCables() {
		for (var ci = 0; ci < cables.length; ci++) {
			var c = cables[ci];
			var pts = c.pts;
			var n = pts.length;

			// Cable shadow
			ctx.save();
			ctx.lineCap = 'round';
			ctx.lineJoin = 'round';
			ctx.beginPath();
			ctx.moveTo(pts[0].x, pts[0].y + 4);
			for (var i = 1; i < n; i++) ctx.lineTo(pts[i].x, pts[i].y + 4);
			ctx.strokeStyle = 'rgba(0,0,0,0.28)';
			ctx.lineWidth = c.type === 'fiber' ? 5 : 7;
			ctx.stroke();

			// Cable body
			ctx.beginPath();
			ctx.moveTo(pts[0].x, pts[0].y);
			for (var i = 1; i < n; i++) ctx.lineTo(pts[i].x, pts[i].y);
			ctx.strokeStyle = c.color;
			ctx.lineWidth = c.type === 'fiber' ? 3.6 : 5.2;
			ctx.stroke();

			// Highlight sheen
			ctx.strokeStyle = 'rgba(255,255,255,0.32)';
			ctx.lineWidth = 1.2;
			ctx.stroke();

			// Live packets traveling along connected cable!
			if (c.endA && c.endB) {
				c.packets.forEach(function(pk) {
					var fIdx = pk.t * (n - 1);
					var i0 = Math.min(n - 2, Math.floor(fIdx));
					var frac = fIdx - i0;
					var px = pts[i0].x + (pts[i0 + 1].x - pts[i0].x) * frac;
					var py = pts[i0].y + (pts[i0 + 1].y - pts[i0].y) * frac;
					ctx.beginPath();
					ctx.arc(px, py, 3.6, 0, Math.PI * 2);
					ctx.fillStyle = '#ffffff';
					ctx.shadowColor = c.type === 'fiber' ? '#facc15' : '#60a5fa';
					ctx.shadowBlur = 10;
					ctx.fill();
					ctx.shadowBlur = 0;
				});
			}

			// Draw RJ45 crystal head / Green SC/APC fiber boot plugs at both ends
			[0, n - 1].forEach(function(ei) {
				var p = pts[ei];
				var nb = pts[ei === 0 ? 1 : n - 2];
				var ang = Math.atan2(p.y - nb.y, p.x - nb.x);
				ctx.save();
				ctx.translate(p.x, p.y);
				ctx.rotate(ang);
				if (c.type === 'fiber') {
					roundRect(-7, -5, 14, 10, 2);
					ctx.fillStyle = '#16a34a'; ctx.fill();
					ctx.fillStyle = '#f8fafc'; ctx.fillRect(6, -1.5, 4, 3);
				} else {
					roundRect(-7, -5.5, 14, 11, 2);
					ctx.fillStyle = 'rgba(226,232,240,0.88)'; ctx.fill();
					ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1; ctx.stroke();
					ctx.fillStyle = '#eab308'; ctx.fillRect(2, -3.5, 4, 7);
				}
				ctx.restore();
			});
			ctx.restore();
		}

		// Magnetic snap preview ring when dragging a loose cable plug!
		if (drag && drag.type === 'cable') {
			var dc = drag.obj;
			var isLoose = (drag.idx === 0 && !dc.endA) || (drag.idx === dc.pts.length - 1 && !dc.endB);
			if (isLoose) {
				var pt = dc.pts[drag.idx];
				devices.forEach(function(d) {
					for (var i = 0; i < d.ports.length; i++) {
						var pw = getPortWorld(d, i);
						if (Math.hypot(pt.x - pw.x, pt.y - pw.y) < 42) {
							ctx.beginPath();
							ctx.arc(pw.x, pw.y, 13 + Math.sin(tick * 0.25) * 3, 0, Math.PI * 2);
							ctx.strokeStyle = '#4ade80';
							ctx.lineWidth = 2.2;
							ctx.stroke();
						}
					}
				});
			}
		}
	}

	function drawOverlayFX() {
		// Radio / turbo pulses
		pulses.forEach(function(p) {
			ctx.beginPath();
			ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
			ctx.strokeStyle = p.color;
			ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.7;
			ctx.lineWidth = 2.5;
			ctx.stroke();
			ctx.globalAlpha = 1;
		});

		// Flying screws & popped top cover shells!
		debris.forEach(function(b) {
			ctx.save();
			ctx.globalAlpha = Math.max(0, b.life / b.maxLife);
			ctx.translate(b.x, b.y);
			ctx.rotate(b.a);
			if (b.kind === 'shell') {
				roundRect(-54, -30, 108, 60, 10);
				ctx.fillStyle = b.color; ctx.fill();
				ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.5; ctx.stroke();
			} else {
				// Tiny spinning '+' screw
				ctx.beginPath();
				ctx.arc(0, 0, 4, 0, Math.PI * 2);
				ctx.fillStyle = '#cbd5e1'; ctx.fill();
				ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.2;
				ctx.beginPath(); ctx.moveTo(-2.5, 0); ctx.lineTo(2.5, 0); ctx.moveTo(0, -2.5); ctx.lineTo(0, 2.5); ctx.stroke();
			}
			ctx.restore();
		});

		// Floating status callouts
		floatTexts.forEach(function(ft) {
			ctx.save();
			ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.6);
			ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, sans-serif';
			ctx.textAlign = 'center';
			ctx.fillStyle = 'rgba(10,12,20,0.75)';
			var tw = ctx.measureText(ft.text).width + 16;
			roundRect(ft.x - tw / 2, ft.y - 13, tw, 20, 99);
			ctx.fill();
			ctx.fillStyle = ft.color;
			ctx.fillText(ft.text, ft.x, ft.y + 1);
			ctx.restore();
		});
	}

	function loop() {
		if (!running) return;
		stepPhysics();
		ctx.clearRect(0, 0, W, H);
		drawCables();
		for (var i = 0; i < devices.length; i++) {
			var d = devices[i];
			if (d.kind === 'onu') drawOnu(d);
			else if (d.kind === 'router') drawRouter(d);
			else if (d.kind === 'switch') drawSwitch(d);
			else drawSfp(d);
		}
		drawOverlayFX();
		rafId = window.requestAnimationFrame(loop);
	}

	function startLoop() {
		if (running) return;
		running = true;
		rafId = window.requestAnimationFrame(loop);
	}

	function clearAll() {
		running = false;
		if (rafId) { window.cancelAnimationFrame(rafId); rafId = null; }
		devices = []; cables = []; debris = []; pulses = []; floatTexts = [];
		spawnCount = 0; drag = null; hoverTarget = null;
		if (canvas) {
			ctx.clearRect(0, 0, W, H);
			canvas.style.pointerEvents = 'none';
		}
		updateDockCount();
	}

	// Wire dock buttons
	document.getElementById('onu-toy-spawn').addEventListener('click', spawnWave);
	document.getElementById('onu-toy-wire').addEventListener('click', linkRandomDevices);
	document.getElementById('onu-toy-open').addEventListener('click', toggleAllTeardown);
	document.getElementById('onu-toy-grav').addEventListener('click', function(ev) {
		zeroG = !zeroG;
		ev.currentTarget.classList.toggle('is-active', zeroG);
		addFloatText(140, H - 70, zeroG ? (isZh ? '太空失重模式' : 'Zero-G Mode') : (isZh ? '恢复重力' : 'Gravity Restored'), '#abcaff');
	});
	document.getElementById('onu-toy-clear').addEventListener('click', clearAll);
})();
