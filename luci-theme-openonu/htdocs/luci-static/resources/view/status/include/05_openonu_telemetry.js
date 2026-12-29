// SPDX-License-Identifier: Apache-2.0
// OpenONU Live Telemetry Dashboard for LuCI Status Overview (05_openonu_telemetry.js)
// Renders four HiDPI spline area charts: Real-Time Network Speed (RX/TX),
// CPU Temperature History, CPU Frequency History, and Memory Usage History,
// backed by the in-process luci.openonu rpcd/ucode 4-minute ring buffer.
'use strict';
'require baseclass';
'require rpc';
'require poll';

var callTelemetry = rpc.declare({
	object: 'luci.openonu',
	method: 'telemetry',
	params: ['since', 'id']
});

var MAX_POINTS = 120;

function isZh() {
	var lang = (document.documentElement.getAttribute('lang') || '').toLowerCase();
	return lang.indexOf('zh') === 0 || document.body.className.indexOf('lang_zh') !== -1;
}

function tr(zh, en) {
	return isZh() ? zh : en;
}

function isLightMode() {
	return document.documentElement.getAttribute('data-onu-mode') === 'light';
}

function isOpenOnuTheme() {
	return document.documentElement.hasAttribute('data-onu-mode');
}

function fmtSpeed(bps, unit) {
	var v = Math.max(0, Number(bps) || 0);
	if (unit === 'bits') {
		var bits = v * 8;
		if (bits >= 1e9) return (bits / 1e9).toFixed(2) + ' Gbps';
		if (bits >= 1e6) return (bits / 1e6).toFixed(2) + ' Mbps';
		if (bits >= 1e3) return (bits / 1e3).toFixed(1) + ' Kbps';
		return Math.round(bits) + ' bps';
	}
	if (v >= 1073741824) return (v / 1073741824).toFixed(2) + ' GB/s';
	if (v >= 1048576) return (v / 1048576).toFixed(2) + ' MB/s';
	if (v >= 1024) return (v / 1024).toFixed(1) + ' KB/s';
	return Math.round(v) + ' B/s';
}

function fmtSpeedShort(bps, unit) {
	var v = Math.max(0, Number(bps) || 0);
	if (unit === 'bits') {
		var bits = v * 8;
		if (bits >= 1e9) return (bits / 1e9).toFixed(1) + 'G';
		if (bits >= 1e6) return (bits / 1e6).toFixed(1) + 'M';
		if (bits >= 1e3) return (bits / 1e3).toFixed(0) + 'K';
		return Math.round(bits) + 'b';
	}
	if (v >= 1073741824) return (v / 1073741824).toFixed(1) + 'G';
	if (v >= 1048576) return (v / 1048576).toFixed(1) + 'M';
	if (v >= 1024) return (v / 1024).toFixed(0) + 'K';
	return Math.round(v) + 'B';
}

function fmtMiB(kb) {
	var v = Math.max(0, Number(kb) || 0);
	if (v >= 1048576) return (v / 1048576).toFixed(2) + ' GiB';
	return (v / 1024).toFixed(0) + ' MiB';
}

function fmtFreq(mhz) {
	if (mhz == null || isNaN(mhz)) return '--';
	if (mhz >= 1000) return (mhz / 1000).toFixed(2) + ' GHz';
	return Math.round(mhz) + ' MHz';
}

function fmtTime(ms) {
	var d = new Date(ms);
	var hh = String(d.getHours()).padStart(2, '0');
	var mm = String(d.getMinutes()).padStart(2, '0');
	var ss = String(d.getSeconds()).padStart(2, '0');
	return hh + ':' + mm + ':' + ss;
}

function niceCeil(val, minFloor) {
	var v = Math.max(val || 0, minFloor || 1);
	var exp = Math.pow(10, Math.floor(Math.log10(v)));
	var f = v / exp;
	var nice = f <= 1 ? 1 : f <= 1.5 ? 1.5 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 3 ? 3 : f <= 5 ? 5 : f <= 7.5 ? 7.5 : 10;
	return nice * exp;
}

function hexToRgba(hex, alpha) {
	var h = hex.replace('#', '');
	var r = parseInt(h.substring(0, 2), 16);
	var g = parseInt(h.substring(2, 4), 16);
	var b = parseInt(h.substring(4, 6), 16);
	return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
}

// Smooth Catmull-Rom to cubic Bezier spline path (clamped so overshoots never go below zero/baseline)
function traceSmoothPath(ctx, pts, minY, maxY) {
	if (!pts.length) return;
	ctx.moveTo(pts[0].x, pts[0].y);
	if (pts.length === 1) return;
	if (pts.length === 2) {
		ctx.lineTo(pts[1].x, pts[1].y);
		return;
	}
	var clamp = function(y) { return Math.max(minY, Math.min(maxY, y)); };
	for (var i = 0; i < pts.length - 1; i++) {
		var p0 = pts[Math.max(0, i - 1)];
		var p1 = pts[i];
		var p2 = pts[i + 1];
		var p3 = pts[Math.min(pts.length - 1, i + 2)];
		var cp1x = p1.x + (p2.x - p0.x) / 6;
		var cp1y = clamp(p1.y + (p2.y - p0.y) / 6);
		var cp2x = p2.x - (p3.x - p1.x) / 6;
		var cp2y = clamp(p2.y - (p3.y - p1.y) / 6);
		ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
	}
}

function makeSvg(markup) {
	var wrap = document.createElement('span');
	wrap.className = 'onu-tele-ico';
	wrap.innerHTML = markup;
	return wrap;
}

var CARD_ICONS = {
	net: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',
	temp: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/></svg>',
	freq: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>',
	mem: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10v4M10 10v4M14 10v4M18 10v4"/></svg>'
};

// Reusable HiDPI Interactive Spline Chart Controller
function SplineChart(canvas, tooltipEl, opts) {
	this.canvas = canvas;
	this.tooltip = tooltipEl;
	this.opts = opts || {};
	this.hoverIdx = -1;
	this.lastArgs = null;

	var self = this;
	var updateHover = function(clientX) {
		var rect = canvas.getBoundingClientRect();
		if (!self.lastArgs || !self.lastArgs.count || rect.width <= 0) return;
		var padL = 46, padR = 12;
		var plotW = Math.max(1, rect.width - padL - padR);
		var relX = Math.max(0, Math.min(plotW, clientX - rect.left - padL));
		var n = self.lastArgs.count;
		var idx = n <= 1 ? 0 : Math.round((relX / plotW) * (n - 1));
		idx = Math.max(0, Math.min(n - 1, idx));
		if (self.hoverIdx !== idx) {
			self.hoverIdx = idx;
			self.draw(self.lastArgs);
		}
		self.positionTooltip(idx, rect);
	};

	canvas.addEventListener('pointermove', function(ev) { updateHover(ev.clientX); });
	canvas.addEventListener('pointerdown', function(ev) { updateHover(ev.clientX); });
	canvas.addEventListener('pointerleave', function() {
		if (self.hoverIdx !== -1) {
			self.hoverIdx = -1;
			if (self.lastArgs) self.draw(self.lastArgs);
		}
		tooltipEl.style.opacity = '0';
		tooltipEl.style.visibility = 'hidden';
	});
}

SplineChart.prototype.positionTooltip = function(idx, rect) {
	var a = this.lastArgs;
	if (!a || !a.formatTooltip || idx < 0 || idx >= a.count) return;
	var html = a.formatTooltip(idx);
	if (!html) return;

	this.tooltip.innerHTML = html;
	this.tooltip.style.opacity = '1';
	this.tooltip.style.visibility = 'visible';

	var padL = 46, padR = 12;
	var plotW = Math.max(1, rect.width - padL - padR);
	var px = padL + (a.count <= 1 ? plotW : (idx / (a.count - 1)) * plotW);
	var tw = this.tooltip.offsetWidth || 150;
	var left = (px + tw + 16 > rect.width) ? Math.max(6, px - tw - 12) : (px + 12);
	this.tooltip.style.left = left + 'px';
	this.tooltip.style.top = '8px';
};

SplineChart.prototype.draw = function(args) {
	this.lastArgs = args;
	var canvas = this.canvas;
	var rect = canvas.getBoundingClientRect();
	var w = Math.floor(rect.width);
	var h = Math.floor(rect.height);
	if (w < 40 || h < 40) return;

	var dpr = Math.min(window.devicePixelRatio || 1, 2);
	if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
		canvas.width = Math.floor(w * dpr);
		canvas.height = Math.floor(h * dpr);
	}

	var ctx = canvas.getContext('2d');
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	ctx.clearRect(0, 0, w, h);

	var light = isLightMode();
	var gridColor = light ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.07)';
	var textColor = light ? 'rgba(30, 41, 59, 0.56)' : 'rgba(226, 232, 240, 0.48)';
	var crossColor = light ? 'rgba(57, 78, 255, 0.35)' : 'rgba(171, 202, 255, 0.38)';

	var padL = 46, padR = 12, padT = 14, padB = 22;
	var plotW = Math.max(1, w - padL - padR);
	var plotH = Math.max(1, h - padT - padB);

	var yMin = args.yMin;
	var yMax = args.yMax;
	if (yMax <= yMin) yMax = yMin + 1;

	// Horizontal dashed gridlines & Y-axis labels
	var steps = args.ySteps || 3;
	ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
	ctx.textAlign = 'right';
	ctx.textBaseline = 'middle';
	for (var g = 0; g <= steps; g++) {
		var frac = g / steps;
		var gy = padT + plotH * (1 - frac);
		var gv = yMin + (yMax - yMin) * frac;

		ctx.save();
		ctx.beginPath();
		ctx.strokeStyle = gridColor;
		ctx.lineWidth = 1;
		if (g > 0) ctx.setLineDash([3, 4]);
		ctx.moveTo(padL, Math.round(gy) + 0.5);
		ctx.lineTo(w - padR, Math.round(gy) + 0.5);
		ctx.stroke();
		ctx.restore();

		ctx.fillStyle = textColor;
		ctx.fillText(args.formatY ? args.formatY(gv) : String(Math.round(gv)), padL - 7, gy);
	}

	// Time axis subtle ticks (left / mid / right)
	var times = args.times || [];
	if (times.length >= 2) {
		ctx.fillStyle = textColor;
		ctx.textBaseline = 'top';
		ctx.textAlign = 'left';
		ctx.fillText(fmtTime(times[0]), padL, padT + plotH + 6);
		if (times.length >= 6) {
			ctx.textAlign = 'center';
			ctx.fillText(fmtTime(times[Math.floor(times.length / 2)]), padL + plotW / 2, padT + plotH + 6);
		}
		ctx.textAlign = 'right';
		ctx.fillText(fmtTime(times[times.length - 1]), w - padR, padT + plotH + 6);
	}

	var seriesList = args.series || [];
	var n = args.count || 0;
	if (n === 0) {
		ctx.fillStyle = textColor;
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.font = '12px var(--onu-font-sans, sans-serif)';
		ctx.fillText(tr('正在采集实时数据...', 'Collecting live telemetry...'), padL + plotW / 2, padT + plotH / 2);
		return;
	}

	var toY = function(v) {
		var ratio = (v - yMin) / (yMax - yMin);
		return padT + plotH * (1 - Math.max(0, Math.min(1, ratio)));
	};

	// Draw each series (fill gradient -> smooth glowing stroke -> live tip dot)
	for (var s = 0; s < seriesList.length; s++) {
		var ser = seriesList[s];
		var pts = [];
		for (var i = 0; i < n; i++) {
			var v = ser.values[i];
			if (v == null || isNaN(v)) continue;
			var px = padL + (n <= 1 ? plotW : (i / (n - 1)) * plotW);
			pts.push({ x: px, y: toY(v), idx: i, val: v });
		}
		if (!pts.length) continue;

		// Single point fallback: render clean horizontal baseline across plot
		var renderPts = pts.length === 1
			? [{ x: padL, y: pts[0].y }, { x: padL + plotW, y: pts[0].y }]
			: pts;

		// Translucent vertical gradient area fill
		var grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
		grad.addColorStop(0, hexToRgba(ser.color, light ? 0.24 : 0.30));
		grad.addColorStop(0.7, hexToRgba(ser.color, light ? 0.06 : 0.08));
		grad.addColorStop(1, hexToRgba(ser.color, 0.0));

		ctx.save();
		ctx.beginPath();
		traceSmoothPath(ctx, renderPts, padT, padT + plotH);
		ctx.lineTo(renderPts[renderPts.length - 1].x, padT + plotH);
		ctx.lineTo(renderPts[0].x, padT + plotH);
		ctx.closePath();
		ctx.fillStyle = grad;
		ctx.fill();
		ctx.restore();

		// Smooth glowing spline line
		ctx.save();
		ctx.beginPath();
		traceSmoothPath(ctx, renderPts, padT, padT + plotH);
		ctx.strokeStyle = ser.color;
		ctx.lineWidth = ser.lineWidth || 2.2;
		ctx.lineJoin = 'round';
		ctx.lineCap = 'round';
		if (!light) {
			ctx.shadowColor = hexToRgba(ser.color, 0.55);
			ctx.shadowBlur = 8;
		}
		ctx.stroke();
		ctx.restore();

		// Live endpoint beacon dot
		var lastPt = renderPts[renderPts.length - 1];
		ctx.save();
		ctx.beginPath();
		ctx.arc(lastPt.x, lastPt.y, 5.5, 0, Math.PI * 2);
		ctx.fillStyle = hexToRgba(ser.color, 0.24);
		ctx.fill();
		ctx.beginPath();
		ctx.arc(lastPt.x, lastPt.y, 3, 0, Math.PI * 2);
		ctx.fillStyle = ser.color;
		ctx.fill();
		ctx.restore();
	}

	// Interactive Hover Crosshair & Highlight Rings
	if (this.hoverIdx >= 0 && this.hoverIdx < n) {
		var hx = padL + (n <= 1 ? plotW : (this.hoverIdx / (n - 1)) * plotW);
		ctx.save();
		ctx.beginPath();
		ctx.strokeStyle = crossColor;
		ctx.lineWidth = 1;
		ctx.setLineDash([4, 3]);
		ctx.moveTo(Math.round(hx) + 0.5, padT);
		ctx.lineTo(Math.round(hx) + 0.5, padT + plotH);
		ctx.stroke();
		ctx.restore();

		for (var s2 = 0; s2 < seriesList.length; s2++) {
			var ser2 = seriesList[s2];
			var hv = ser2.values[this.hoverIdx];
			if (hv == null || isNaN(hv)) continue;
			var hy = toY(hv);
			ctx.save();
			ctx.beginPath();
			ctx.arc(hx, hy, 6, 0, Math.PI * 2);
			ctx.fillStyle = hexToRgba(ser2.color, 0.28);
			ctx.fill();
			ctx.beginPath();
			ctx.arc(hx, hy, 3.5, 0, Math.PI * 2);
			ctx.fillStyle = ser2.color;
			ctx.strokeStyle = light ? '#ffffff' : '#11131b';
			ctx.lineWidth = 1.6;
			ctx.fill();
			ctx.stroke();
			ctx.restore();
		}
	}
};

return baseclass.extend({
	title: tr('实时遥测监控', 'Live Telemetry'),

	__init__: function() {
		this._root = null;
		this._id = '';
		this._lastSeq = 0;
		this._samples = [];
		this._meta = {};
		this._step = 2000;
		this._selectedIface = '';
		this._speedUnit = 'bytes';
		try {
			var savedUnit = localStorage.getItem('openonu-tele-unit');
			if (savedUnit === 'bits' || savedUnit === 'bytes')
				this._speedUnit = savedUnit;
			var savedIface = localStorage.getItem('openonu-tele-iface');
			if (savedIface)
				this._selectedIface = savedIface;
		} catch (e) {}
		this._charts = {};
		this._els = {};
		this._pollAdded = false;
		this._themeObserver = null;
		this._resizeObserver = null;
		this._inFlight = false;
		this._enabled = isOpenOnuTheme();
	},

	load: function() {
		if (!isOpenOnuTheme()) {
			this._enabled = false;
			return Promise.resolve(null);
		}
		return this.fetchDelta();
	},

	fetchDelta: function() {
		var self = this;
		if (!isOpenOnuTheme()) {
			this._enabled = false;
			return Promise.resolve(null);
		}
		if (this._inFlight)
			return Promise.resolve(null);
		this._inFlight = true;
		return L.resolveDefault(callTelemetry(this._lastSeq, this._id), null).then(function(res) {
			self._inFlight = false;
			if (!res || typeof res !== 'object')
				return null;
			if (res.enabled === false) {
				self._enabled = false;
				return null;
			}
			self._enabled = true;
			self.ingest(res);
			return res;
		}, function() {
			self._inFlight = false;
			return null;
		});
	},

	ingest: function(res) {
		var wallNow = Date.now();
		var srvNow = Number(res.now) || 0;

		if (res.id && res.id !== this._id) {
			this._id = res.id;
			this._samples = [];
			this._lastSeq = 0;
		}
		if (res.step) this._step = res.step;
		if (res.meta) this._meta = res.meta;

		var incoming = Array.isArray(res.samples) ? res.samples : [];
		for (var i = 0; i < incoming.length; i++) {
			var row = incoming[i];
			if (!Array.isArray(row) || row.length < 8) continue;
			var s = row[0];
			if (s <= this._lastSeq) continue;
			this._lastSeq = s;
			var tsMs = srvNow > 0 ? (wallNow - Math.max(0, srvNow - Number(row[1] || 0))) : wallNow;
			this._samples.push({
				seq: s,
				ts: tsMs,
				cpu: row[2],
				temp: row[3],
				freq: row[4],
				memPct: row[5],
				memUsedKb: row[6],
				net: row[7] || {}
			});
		}

		var limit = res.slots || MAX_POINTS;
		while (this._samples.length > limit)
			this._samples.shift();

		var ifaces = Array.isArray(this._meta.ifaces) ? this._meta.ifaces : [];
		if (ifaces.length && (!this._selectedIface || ifaces.indexOf(this._selectedIface) === -1)) {
			this._selectedIface = (this._meta.default_wan && ifaces.indexOf(this._meta.default_wan) !== -1)
				? this._meta.default_wan : ifaces[0];
		}
	},

	buildCard: function(key, iconMarkup, titleText, extraHead) {
		var card = document.createElement('div');
		card.className = 'onu-tele-card onu-tele-card-' + key;

		var head = document.createElement('div');
		head.className = 'onu-tele-card-head';

		var titleWrap = document.createElement('div');
		titleWrap.className = 'onu-tele-card-title';
		titleWrap.appendChild(makeSvg(iconMarkup));
		var titleSpan = document.createElement('span');
		titleSpan.textContent = titleText;
		titleWrap.appendChild(titleSpan);
		head.appendChild(titleWrap);

		var headRight = document.createElement('div');
		headRight.className = 'onu-tele-card-tools';
		if (extraHead) headRight.appendChild(extraHead);
		head.appendChild(headRight);

		var metricRow = document.createElement('div');
		metricRow.className = 'onu-tele-metric-row';

		var plotWrap = document.createElement('div');
		plotWrap.className = 'onu-tele-plot';
		var canvas = document.createElement('canvas');
		canvas.className = 'onu-tele-canvas';
		var tooltip = document.createElement('div');
		tooltip.className = 'onu-tele-tooltip';
		plotWrap.appendChild(canvas);
		plotWrap.appendChild(tooltip);

		var foot = document.createElement('div');
		foot.className = 'onu-tele-card-foot';

		card.appendChild(head);
		card.appendChild(metricRow);
		card.appendChild(plotWrap);
		card.appendChild(foot);

		this._charts[key] = new SplineChart(canvas, tooltip);
		return { card: card, headRight: headRight, metricRow: metricRow, foot: foot, canvas: canvas };
	},

	buildDOM: function() {
		var self = this;
		var root = document.createElement('div');
		root.className = 'onu-tele-wrap';

		// Top Status & KPI Strip
		var bar = document.createElement('div');
		bar.className = 'onu-tele-bar';

		var barLeft = document.createElement('div');
		barLeft.className = 'onu-tele-bar-left';
		barLeft.innerHTML =
			'<span class="onu-tele-live-pill"><span class="onu-live-dot"></span>' +
			tr('实时采样 · 2s', 'Live · 2s') + '</span>' +
			'<span class="onu-tele-span-pill" id="onu-tele-window">' +
			tr('4 分钟历史曲线', '4 min history') + '</span>';

		var barRight = document.createElement('div');
		barRight.className = 'onu-tele-bar-right';

		var cpuChip = document.createElement('span');
		cpuChip.className = 'onu-tele-kpi';
		cpuChip.innerHTML = '<span class="onu-tele-kpi-lbl">CPU</span><strong class="onu-tele-kpi-val">--%</strong>';

		var ctChip = document.createElement('span');
		ctChip.className = 'onu-tele-kpi onu-tele-kpi-ct';
		ctChip.innerHTML =
			'<span class="onu-tele-kpi-lbl">' + tr('活动连接', 'Conntrack') + '</span>' +
			'<strong class="onu-tele-kpi-val">-- / 65536</strong>' +
			'<span class="onu-tele-mini-bar"><i></i></span>';

		var unitBtn = document.createElement('button');
		unitBtn.type = 'button';
		unitBtn.className = 'onu-tele-unit-btn';
		unitBtn.title = tr('切换网速单位 (MB/s / Mbps)', 'Toggle speed unit (MB/s / Mbps)');
		unitBtn.textContent = this._speedUnit === 'bits' ? 'Mbps' : 'MB/s';
		unitBtn.addEventListener('click', function() {
			self._speedUnit = (self._speedUnit === 'bits') ? 'bytes' : 'bits';
			unitBtn.textContent = self._speedUnit === 'bits' ? 'Mbps' : 'MB/s';
			try { localStorage.setItem('openonu-tele-unit', self._speedUnit); } catch (e) {}
			self.updateUI();
		});

		barRight.appendChild(cpuChip);
		barRight.appendChild(ctChip);
		barRight.appendChild(unitBtn);
		bar.appendChild(barLeft);
		bar.appendChild(barRight);
		root.appendChild(bar);

		// 2x2 Bento Chart Grid
		var grid = document.createElement('div');
		grid.className = 'onu-tele-grid';

		// 1. Network Speed Card
		var ifaceSel = document.createElement('select');
		ifaceSel.className = 'onu-tele-iface-sel';
		ifaceSel.setAttribute('aria-label', tr('选择监控接口', 'Select interface'));
		ifaceSel.addEventListener('change', function() {
			self._selectedIface = ifaceSel.value;
			try { localStorage.setItem('openonu-tele-iface', self._selectedIface); } catch (e) {}
			self.updateUI();
		});
		var cNet = this.buildCard('net', CARD_ICONS.net, tr('实时网速', 'Real-Time Network Speed'), ifaceSel);
		cNet.metricRow.innerHTML =
			'<div class="onu-tele-dual">' +
				'<span class="onu-tele-speed onu-tele-rx"><i class="onu-dot-rx"></i><em>↓</em><strong data-k="rx">--</strong></span>' +
				'<span class="onu-tele-speed onu-tele-tx"><i class="onu-dot-tx"></i><em>↑</em><strong data-k="tx">--</strong></span>' +
			'</div>';
		grid.appendChild(cNet.card);

		// 2. CPU Temperature Card
		var tempBadge = document.createElement('span');
		tempBadge.className = 'onu-tele-badge';
		tempBadge.textContent = '--';
		var cTemp = this.buildCard('temp', CARD_ICONS.temp, tr('CPU 温度历史', 'CPU Temperature History'), tempBadge);
		cTemp.metricRow.innerHTML =
			'<strong class="onu-tele-big" data-k="temp">-- °C</strong>' +
			'<span class="onu-tele-sub" data-k="temp-sub">SoC</span>';
		grid.appendChild(cTemp.card);

		// 3. CPU Frequency Card
		var freqBadge = document.createElement('span');
		freqBadge.className = 'onu-tele-badge';
		freqBadge.textContent = '--';
		var cFreq = this.buildCard('freq', CARD_ICONS.freq, tr('CPU 频率历史', 'CPU Frequency History'), freqBadge);
		cFreq.metricRow.innerHTML =
			'<strong class="onu-tele-big" data-k="freq">-- MHz</strong>' +
			'<span class="onu-tele-sub" data-k="freq-sub">--</span>';
		grid.appendChild(cFreq.card);

		// 4. Memory Usage Card
		var memBadge = document.createElement('span');
		memBadge.className = 'onu-tele-badge';
		memBadge.textContent = '--';
		var cMem = this.buildCard('mem', CARD_ICONS.mem, tr('内存占用历史', 'Memory Usage History'), memBadge);
		cMem.metricRow.innerHTML =
			'<strong class="onu-tele-big" data-k="mem">--%</strong>' +
			'<span class="onu-tele-sub" data-k="mem-sub">-- / --</span>';
		grid.appendChild(cMem.card);

		root.appendChild(grid);

		this._els = {
			cpuVal: cpuChip.querySelector('.onu-tele-kpi-val'),
			ctVal: ctChip.querySelector('.onu-tele-kpi-val'),
			ctFill: ctChip.querySelector('.onu-tele-mini-bar > i'),
			windowLbl: barLeft.querySelector('#onu-tele-window'),
			ifaceSel: ifaceSel,
			rxVal: cNet.metricRow.querySelector('[data-k="rx"]'),
			txVal: cNet.metricRow.querySelector('[data-k="tx"]'),
			netFoot: cNet.foot,
			tempVal: cTemp.metricRow.querySelector('[data-k="temp"]'),
			tempSub: cTemp.metricRow.querySelector('[data-k="temp-sub"]'),
			tempBadge: tempBadge,
			tempFoot: cTemp.foot,
			freqVal: cFreq.metricRow.querySelector('[data-k="freq"]'),
			freqSub: cFreq.metricRow.querySelector('[data-k="freq-sub"]'),
			freqBadge: freqBadge,
			freqFoot: cFreq.foot,
			memVal: cMem.metricRow.querySelector('[data-k="mem"]'),
			memSub: cMem.metricRow.querySelector('[data-k="mem-sub"]'),
			memBadge: memBadge,
			memFoot: cMem.foot
		};

		// Redraw automatically on dark/light toggle or container resize
		if (!this._themeObserver && typeof MutationObserver !== 'undefined') {
			this._themeObserver = new MutationObserver(function() {
				if (self._root && self._root.isConnected) self.updateUI();
			});
			this._themeObserver.observe(document.documentElement, {
				attributes: true,
				attributeFilter: ['data-onu-mode']
			});
		}
		if (!this._resizeObserver && typeof ResizeObserver !== 'undefined') {
			this._resizeObserver = new ResizeObserver(function() {
				if (self._root && self._root.isConnected) self.updateUI();
			});
			this._resizeObserver.observe(root);
		}

		return root;
	},

	syncIfaceOptions: function() {
		var sel = this._els.ifaceSel;
		if (!sel) return;
		var ifaces = Array.isArray(this._meta.ifaces) ? this._meta.ifaces : [];
		var defWan = this._meta.default_wan || '';
		var key = ifaces.join(',') + '|' + defWan;
		if (sel.dataset.key !== key) {
			sel.dataset.key = key;
			sel.innerHTML = '';
			if (!ifaces.length) {
				var o = document.createElement('option');
				o.value = '';
				o.textContent = 'WAN';
				sel.appendChild(o);
			} else {
				for (var i = 0; i < ifaces.length; i++) {
					var dev = ifaces[i];
					var opt = document.createElement('option');
					opt.value = dev;
					opt.textContent = (dev === defWan) ? (dev + ' (WAN)') : dev;
					sel.appendChild(opt);
				}
			}
		}
		if (this._selectedIface && sel.value !== this._selectedIface)
			sel.value = this._selectedIface;
	},

	updateUI: function() {
		if (!this._root || !this._els.cpuVal) return;

		var samples = this._samples;
		var n = samples.length;
		var last = n > 0 ? samples[n - 1] : null;
		var meta = this._meta || {};
		var unit = this._speedUnit;

		this.syncIfaceOptions();
		var dev = this._selectedIface || meta.default_wan || '';

		// Header KPI Strip
		if (last && last.cpu != null)
			this._els.cpuVal.textContent = last.cpu.toFixed(1) + '%';
		var ctCnt = meta.conntrack_count != null ? meta.conntrack_count : 0;
		var ctMax = meta.conntrack_max != null ? meta.conntrack_max : 65536;
		var ctPct = ctMax > 0 ? Math.min(100, (ctCnt / ctMax) * 100) : 0;
		this._els.ctVal.textContent = ctCnt.toLocaleString() + ' / ' + ctMax.toLocaleString();
		this._els.ctFill.style.width = Math.max(2, ctPct).toFixed(1) + '%';
		this._els.ctFill.style.background = ctPct >= 80 ? '#ff6b57' : ctPct >= 50 ? '#f59e0b' : '#38bdf8';

		if (n >= 2) {
			var spanSec = Math.max(2, Math.round((samples[n - 1].ts - samples[0].ts) / 1000));
			var spanText = spanSec >= 60
				? (Math.floor(spanSec / 60) + (isZh() ? ' 分 ' : 'm ') + (spanSec % 60) + (isZh() ? ' 秒' : 's'))
				: (spanSec + (isZh() ? ' 秒' : 's'));
			this._els.windowLbl.textContent = tr('历史窗口 ', 'Window ') + spanText + ' (' + n + ')';
		}

		var times = [];
		var rxArr = [], txArr = [];
		var tempArr = [], freqArr = [], memArr = [], memKbArr = [];
		var maxRx = 0, maxTx = 0;
		var minT = Infinity, maxT = -Infinity, sumT = 0, cntT = 0;
		var minF = Infinity, maxF = -Infinity;
		var minM = Infinity, maxM = -Infinity;

		for (var i = 0; i < n; i++) {
			var s = samples[i];
			times.push(s.ts);

			var pair = (dev && s.net && s.net[dev]) ? s.net[dev] : [0, 0];
			var rx = Number(pair[0]) || 0;
			var tx = Number(pair[1]) || 0;
			rxArr.push(rx);
			txArr.push(tx);
			if (rx > maxRx) maxRx = rx;
			if (tx > maxTx) maxTx = tx;

			tempArr.push(s.temp);
			if (s.temp != null) {
				if (s.temp < minT) minT = s.temp;
				if (s.temp > maxT) maxT = s.temp;
				sumT += s.temp;
				cntT++;
			}

			freqArr.push(s.freq);
			if (s.freq != null) {
				if (s.freq < minF) minF = s.freq;
				if (s.freq > maxF) maxF = s.freq;
			}

			memArr.push(s.memPct);
			memKbArr.push(s.memUsedKb);
			if (s.memPct != null) {
				if (s.memPct < minM) minM = s.memPct;
				if (s.memPct > maxM) maxM = s.memPct;
			}
		}

		// ---- 1. Real-Time Network Speed Chart ----
		var curRx = n > 0 ? rxArr[n - 1] : 0;
		var curTx = n > 0 ? txArr[n - 1] : 0;
		this._els.rxVal.textContent = fmtSpeed(curRx, unit);
		this._els.txVal.textContent = fmtSpeed(curTx, unit);
		this._els.netFoot.innerHTML =
			'<span>' + tr('峰值下载', 'Peak RX') + ' <b>' + fmtSpeed(maxRx, unit) + '</b></span>' +
			'<span>' + tr('峰值上传', 'Peak TX') + ' <b>' + fmtSpeed(maxTx, unit) + '</b></span>';

		var rawNetPeak = Math.max(maxRx, maxTx) * 1.15;
		var netCeil;
		if (unit === 'bits') {
			var bitsPeak = Math.max(rawNetPeak * 8, 1e6);
			var bDiv = bitsPeak >= 1e9 ? 1e9 : bitsPeak >= 1e6 ? 1e6 : 1e3;
			netCeil = (niceCeil(bitsPeak / bDiv, 1) * bDiv) / 8;
		} else {
			var bytesPeak = Math.max(rawNetPeak, 102400);
			var yDiv = bytesPeak >= 1073741824 ? 1073741824 : bytesPeak >= 1048576 ? 1048576 : 1024;
			netCeil = niceCeil(bytesPeak / yDiv, 1) * yDiv;
		}
		this._charts.net.draw({
			count: n,
			times: times,
			yMin: 0,
			yMax: netCeil,
			ySteps: 3,
			formatY: function(v) { return fmtSpeedShort(v, unit); },
			series: [
				{ color: '#38bdf8', values: rxArr, lineWidth: 2.3 },
				{ color: '#34d399', values: txArr, lineWidth: 2.0 }
			],
			formatTooltip: function(idx) {
				var r = rxArr[idx] || 0, t = txArr[idx] || 0;
				return '<div class="onu-tt-time">' + fmtTime(times[idx]) + ' · ' + (dev || 'WAN') + '</div>' +
					'<div class="onu-tt-row"><span style="color:#38bdf8">↓ RX</span><strong>' + fmtSpeed(r, unit) + '</strong></div>' +
					'<div class="onu-tt-row"><span style="color:#34d399">↑ TX</span><strong>' + fmtSpeed(t, unit) + '</strong></div>';
			}
		});

		// ---- 2. CPU Temperature History Chart ----
		var curTemp = last ? last.temp : null;
		var tempColor = (curTemp == null) ? '#38bdf8' : (curTemp >= 72 ? '#ff6b57' : curTemp >= 55 ? '#f59e0b' : '#22c55e');
		this._els.tempVal.textContent = curTemp != null ? (curTemp.toFixed(1) + ' °C') : tr('无传感器', 'N/A');
		this._els.tempVal.style.color = tempColor;
		this._els.tempSub.textContent = meta.thermal_label || 'SoC';
		if (curTemp == null) {
			this._els.tempBadge.textContent = '--';
			this._els.tempBadge.className = 'onu-tele-badge';
		} else if (curTemp >= 72) {
			this._els.tempBadge.textContent = tr('偏高', 'Warm');
			this._els.tempBadge.className = 'onu-tele-badge is-danger';
		} else if (curTemp >= 55) {
			this._els.tempBadge.textContent = tr('正常', 'Normal');
			this._els.tempBadge.className = 'onu-tele-badge is-warn';
		} else {
			this._els.tempBadge.textContent = tr('清凉', 'Cool');
			this._els.tempBadge.className = 'onu-tele-badge is-ok';
		}

		var tempFootHtml = cntT > 0
			? ('<span>' + tr('最低', 'Min') + ' <b>' + minT.toFixed(1) + '°C</b></span>' +
			   '<span>' + tr('平均', 'Avg') + ' <b>' + (sumT / cntT).toFixed(1) + '°C</b></span>' +
			   '<span>' + tr('峰值', 'Peak') + ' <b>' + maxT.toFixed(1) + '°C</b></span>')
			: ('<span>' + tr('等待温度读数...', 'Waiting for thermal sensor...') + '</span>');
		this._els.tempFoot.innerHTML = tempFootHtml;

		var tLo = cntT > 0 ? Math.max(0, Math.floor((minT - 8) / 10) * 10) : 20;
		var tSpan = cntT > 0 ? Math.max(45, Math.ceil((maxT + 8 - tLo) / 15) * 15) : 60;
		var tHi = tLo + tSpan;
		this._charts.temp.draw({
			count: n,
			times: times,
			yMin: tLo,
			yMax: tHi,
			ySteps: 3,
			formatY: function(v) { return Math.round(v) + '°'; },
			series: [{ color: tempColor, values: tempArr, lineWidth: 2.3 }],
			formatTooltip: function(idx) {
				var tv = tempArr[idx];
				return '<div class="onu-tt-time">' + fmtTime(times[idx]) + '</div>' +
					'<div class="onu-tt-row"><span style="color:' + tempColor + '">' + tr('CPU 温度', 'CPU Temp') + '</span>' +
					'<strong>' + (tv != null ? tv.toFixed(1) + ' °C' : '--') + '</strong></div>';
			}
		});

		// ---- 3. CPU Frequency History Chart ----
		var curFreq = last ? last.freq : null;
		var isTurbo = (curFreq != null && curFreq > 1200);
		var freqColor = isTurbo ? '#fbbf24' : '#818cf8';
		this._els.freqVal.textContent = curFreq != null ? (Math.round(curFreq) + ' MHz') : '-- MHz';
		this._els.freqVal.style.color = freqColor;
		this._els.freqSub.textContent = curFreq != null ? fmtFreq(curFreq) : (meta.governor || '--');
		this._els.freqBadge.textContent = isTurbo ? 'TURBO' : (meta.governor || 'auto');
		this._els.freqBadge.className = 'onu-tele-badge' + (isTurbo ? ' is-turbo' : ' is-info');

		var cfgMin = meta.cpu_min_mhz != null ? meta.cpu_min_mhz : (isFinite(minF) ? minF : 0);
		var cfgMax = meta.cpu_max_mhz != null ? meta.cpu_max_mhz : (isFinite(maxF) ? maxF : 1400);
		this._els.freqFoot.innerHTML = isFinite(maxF)
			? ('<span>' + tr('下限', 'Min') + ' <b>' + Math.round(cfgMin) + ' MHz</b></span>' +
			   '<span>' + tr('上限', 'Max') + ' <b>' + Math.round(cfgMax) + ' MHz</b></span>' +
			   '<span>' + tr('峰值', 'Peak') + ' <b>' + Math.round(maxF) + ' MHz</b></span>')
			: ('<span>' + tr('固定主频或未启用 cpufreq', 'Fixed clock / no cpufreq') + '</span>');

		var fLo = isFinite(minF) ? Math.max(0, Math.floor((Math.min(minF, cfgMin) - 100) / 200) * 200) : 0;
		var fHi = isFinite(maxF) ? Math.max(fLo + 600, Math.ceil((Math.max(maxF, cfgMax) + 100) / 200) * 200) : 1600;
		this._charts.freq.draw({
			count: n,
			times: times,
			yMin: fLo,
			yMax: fHi,
			ySteps: 3,
			formatY: function(v) { return v >= 1000 ? (v / 1000).toFixed(1) + 'G' : Math.round(v) + 'M'; },
			series: [{ color: freqColor, values: freqArr, lineWidth: 2.3 }],
			formatTooltip: function(idx) {
				var fv = freqArr[idx];
				return '<div class="onu-tt-time">' + fmtTime(times[idx]) + '</div>' +
					'<div class="onu-tt-row"><span style="color:' + freqColor + '">' + tr('CPU 频率', 'CPU Freq') + '</span>' +
					'<strong>' + (fv != null ? Math.round(fv) + ' MHz' : '--') + '</strong></div>';
			}
		});

		// ---- 4. Memory Usage History Chart ----
		var curMemPct = last ? last.memPct : null;
		var curMemKb = last ? last.memUsedKb : 0;
		var totMemKb = meta.mem_total_kb || 0;
		var memColor = (curMemPct == null) ? '#2dd4bf' : (curMemPct >= 88 ? '#ff6b57' : curMemPct >= 72 ? '#f59e0b' : '#2dd4bf');

		this._els.memVal.textContent = curMemPct != null ? (curMemPct.toFixed(1) + '%') : '--%';
		this._els.memVal.style.color = memColor;
		this._els.memSub.textContent = totMemKb > 0 ? (fmtMiB(curMemKb) + ' / ' + fmtMiB(totMemKb)) : '--';
		this._els.memBadge.textContent = totMemKb > 0 ? (tr('总计 ', 'Total ') + fmtMiB(totMemKb)) : '--';
		this._els.memBadge.className = 'onu-tele-badge' + (curMemPct >= 88 ? ' is-danger' : curMemPct >= 72 ? ' is-warn' : ' is-teal');

		this._els.memFoot.innerHTML = totMemKb > 0
			? ('<span>' + tr('可用', 'Avail') + ' <b>' + fmtMiB(meta.mem_avail_kb || 0) + '</b></span>' +
			   '<span>' + tr('缓存', 'Cached') + ' <b>' + fmtMiB(meta.mem_cached_kb || 0) + '</b></span>' +
			   '<span>' + tr('峰值', 'Peak') + ' <b>' + (isFinite(maxM) ? maxM.toFixed(1) + '%' : '--') + '</b></span>')
			: ('<span>' + tr('正在读取内存信息...', 'Reading memory stats...') + '</span>');

		this._charts.mem.draw({
			count: n,
			times: times,
			yMin: 0,
			yMax: 100,
			ySteps: 4,
			formatY: function(v) { return Math.round(v) + '%'; },
			series: [{ color: memColor, values: memArr, lineWidth: 2.3 }],
			formatTooltip: function(idx) {
				var mp = memArr[idx], mk = memKbArr[idx];
				return '<div class="onu-tt-time">' + fmtTime(times[idx]) + '</div>' +
					'<div class="onu-tt-row"><span style="color:' + memColor + '">' + tr('内存占用', 'Memory') + '</span>' +
					'<strong>' + (mp != null ? mp.toFixed(1) + '%' : '--') + '</strong></div>' +
					(totMemKb > 0 ? '<div class="onu-tt-sub">' + fmtMiB(mk) + ' / ' + fmtMiB(totMemKb) + '</div>' : '');
			}
		});
	},

	startFastPoll: function() {
		if (this._pollAdded) return;
		this._pollAdded = true;
		var self = this;
		poll.add(function() {
			if (!self._enabled || !isOpenOnuTheme() || document.hidden ||
			    !self._root || !self._root.isConnected ||
			    self._root.getClientRects().length === 0)
				return Promise.resolve();
			return self.fetchDelta().then(function() {
				if (!self._enabled) {
					var sec = self._root ? self._root.closest('.cbi-section') : null;
					if (sec) sec.style.display = 'none';
					return;
				}
				if (self._root && self._root.isConnected)
					self.updateUI();
			});
		}, 2);
	},

	render: function() {
		if (!this._enabled || !isOpenOnuTheme()) {
			var sec = this._root ? this._root.closest('.cbi-section') : null;
			if (sec) sec.style.display = 'none';
			return null;
		}

		var wasConnected = !!(this._root && this._root.isConnected);
		if (!this._root)
			this._root = this.buildDOM();

		this.startFastPoll();

		var self = this;
		window.requestAnimationFrame(function() {
			self.updateUI();
		});

		// Return null when already mounted so overview.js 5s poll never tears down hover state or dropdowns
		return wasConnected ? null : this._root;
	}
});
