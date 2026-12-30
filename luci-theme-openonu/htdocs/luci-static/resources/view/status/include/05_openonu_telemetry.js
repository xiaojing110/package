// SPDX-License-Identifier: Apache-2.0
// OpenONU Unified Live Status Center for LuCI Status Overview (05_openonu_telemetry.js)
// Three-tab minimalist frosted console replacing the single telemetry grid while
// preserving OpenONU's LuCI base chrome and dark/light design tokens:
//   1. Overview & Live Telemetry (Link Spine + 4 HiDPI spline area charts)
//   2. Data Path & Hardware Offload (3-lane live forwarding visualizer + flow KPIs)
//   3. Ports, Clients & Storage (interactive port faceplate + live clients + mounts)
'use strict';
'require baseclass';
'require rpc';
'require poll';

var callTelemetry = rpc.declare({
	object: 'luci.openonu',
	method: 'telemetry',
	params: ['since', 'id']
});

var callOverview = rpc.declare({
	object: 'luci.openonu',
	method: 'overview'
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

function escHtml(s) {
	return String(s == null ? '' : s)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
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

function fmtBytes(bytes) {
	var v = Math.max(0, Number(bytes) || 0);
	if (v >= 1099511627776) return (v / 1099511627776).toFixed(2) + ' TiB';
	if (v >= 1073741824) return (v / 1073741824).toFixed(2) + ' GiB';
	if (v >= 1048576) return (v / 1048576).toFixed(1) + ' MiB';
	if (v >= 1024) return (v / 1024).toFixed(1) + ' KiB';
	return Math.round(v) + ' B';
}

function fmtMiB(kb) {
	var v = Math.max(0, Number(kb) || 0);
	if (v >= 1048576) return (v / 1048576).toFixed(2) + ' GiB';
	return (v / 1024).toFixed(0) + ' MiB';
}

function fmtCapKb(kb) {
	var v = Math.max(0, Number(kb) || 0);
	if (v >= 1073741824) return (v / 1073741824).toFixed(2) + ' TiB';
	if (v >= 1048576) return (v / 1048576).toFixed(1) + ' GiB';
	if (v >= 1024) return (v / 1024).toFixed(1) + ' MiB';
	return Math.round(v) + ' KiB';
}

function fmtFreq(mhz) {
	if (mhz == null || isNaN(mhz)) return '--';
	if (mhz >= 1000) return (mhz / 1000).toFixed(2) + ' GHz';
	return Math.round(mhz) + ' MHz';
}

function fmtLinkSpeed(mbps) {
	if (mbps == null || mbps <= 0) return '--';
	if (mbps >= 10000) return (mbps / 1000).toFixed(0) + 'G';
	if (mbps >= 1000) return (mbps % 1000 === 0 ? (mbps / 1000) : (mbps / 1000).toFixed(1)) + 'G';
	return mbps + 'M';
}

function fmtLinkSpeedLong(mbps) {
	if (mbps == null || mbps <= 0) return tr('未知', 'Unknown');
	if (mbps >= 1000) return (mbps % 1000 === 0 ? (mbps / 1000) : (mbps / 1000).toFixed(1)) + ' Gb/s';
	return mbps + ' Mb/s';
}

function fmtDuration(sec) {
	var s = Math.max(0, Math.floor(Number(sec) || 0));
	if (s === 0) return '--';
	var d = Math.floor(s / 86400);
	var h = Math.floor((s % 86400) / 3600);
	var m = Math.floor((s % 3600) / 60);
	if (d > 0) return d + tr('天 ', 'd ') + h + tr('时', 'h');
	if (h > 0) return h + tr('时 ', 'h ') + m + tr('分', 'm');
	return m + tr('分 ', 'm ') + (s % 60) + tr('秒', 's');
}

function fmtTime(ms) {
	var d = new Date(ms);
	var hh = String(d.getHours()).padStart(2, '0');
	var mm = String(d.getMinutes()).padStart(2, '0');
	var ss = String(d.getSeconds()).padStart(2, '0');
	return hh + ':' + mm + ':' + ss;
}

function raw01uwToDbm(raw) {
	if (raw == null || raw <= 0) return null;
	var mw = raw / 10000.0;
	if (mw <= 0.00005) return null;
	return 10 * Math.log10(mw);
}

function ponRxDbm(pon) {
	if (!pon) return null;
	if (pon.rx_dbm != null && !isNaN(pon.rx_dbm)) return Number(pon.rx_dbm);
	return raw01uwToDbm(pon.rx_raw_01uw);
}

function ponTxDbm(pon) {
	if (!pon) return null;
	if (pon.tx_dbm != null && !isNaN(pon.tx_dbm)) return Number(pon.tx_dbm);
	return raw01uwToDbm(pon.tx_raw_01uw);
}

function fmtPonMode(mode) {
	var m = String(mode || '').toLowerCase();
	if (m === 'xgpon' || m === 'xg-pon') return 'XG-PON';
	if (m === 'xgspon' || m === 'xgs-pon') return 'XGS-PON';
	if (m === 'gpon') return 'GPON';
	if (m === 'epon-1g' || m === 'epon') return 'EPON';
	if (m === 'epon-10g-1g' || m === 'epon-10g-10g' || m === '10g-epon') return '10G-EPON';
	return mode ? String(mode).toUpperCase() : 'PON';
}

function fmtWanMode(wan) {
	if (!wan) return tr('路由模式', 'Router');
	if (wan.mode === 'pppoe') return tr('PPPoE 拨号', 'PPPoE');
	if (wan.mode === 'dhcp') return tr('DHCP 路由', 'DHCP');
	if (wan.mode === 'static') return tr('静态路由', 'Static');
	if (wan.mode === 'bridge' || wan.proto === 'none') return tr('透传桥接', 'Bridge');
	return String(wan.proto || 'WAN').toUpperCase();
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

// Smooth Catmull-Rom to cubic Bezier spline path (clamped so overshoots never dip below baseline)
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

var ICONS = {
	net: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',
	temp: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/></svg>',
	freq: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>',
	mem: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10v4M10 10v4M14 10v4M18 10v4"/></svg>',
	fiber: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
	router: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="13" width="20" height="7" rx="2"/><path d="M6 16.5h.01M10 16.5h.01M12 13V8M8.5 5.5a5 5 0 0 1 7 0"/></svg>',
	globe: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M2 12h20M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
	lane: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h7a4 4 0 0 1 4 4v8"/><path d="M4 18h4a4 4 0 0 0 4-4v-4a4 4 0 0 1 4-4h4"/><polyline points="17 3 20 6 17 9"/></svg>',
	port: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8v3M10.5 8v3M13.5 8v3M17 8v3M8 16h8"/></svg>',
	disk: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>'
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

		var renderPts = pts.length === 1
			? [{ x: padL, y: pts[0].y }, { x: padL + plotW, y: pts[0].y }]
			: pts;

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
	title: tr('实时状态中心', 'Live Status Center'),

	__init__: function() {
		this._root = null;
		this._id = '';
		this._lastSeq = 0;
		this._samples = [];
		this._meta = {};
		this._overview = null;
		this._overviewTs = 0;
		this._step = 2000;
		this._selectedIface = '';
		this._selectedPort = '';
		this._clientFilter = '';
		this._activeTab = 'overview';
		this._speedUnit = 'bytes';
		try {
			var savedUnit = localStorage.getItem('openonu-tele-unit');
			if (savedUnit === 'bits' || savedUnit === 'bytes')
				this._speedUnit = savedUnit;
			var savedIface = localStorage.getItem('openonu-tele-iface');
			if (savedIface)
				this._selectedIface = savedIface;
			var savedTab = localStorage.getItem('openonu-tele-tab');
			if (savedTab === 'overview' || savedTab === 'datapath' || savedTab === 'ports')
				this._activeTab = savedTab;
		} catch (e) {}
		this._charts = {};
		this._els = {};
		this._pollAdded = false;
		this._pollTick = 0;
		this._themeObserver = null;
		this._resizeObserver = null;
		this._inFlight = false;
		this._ovInFlight = false;
		this._enabled = isOpenOnuTheme();
	},

	load: function() {
		if (!isOpenOnuTheme()) {
			this._enabled = false;
			return Promise.resolve(null);
		}
		return Promise.all([this.fetchDelta(), this.fetchOverview(true)]);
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

	fetchOverview: function(force) {
		var self = this;
		if (!isOpenOnuTheme())
			return Promise.resolve(null);
		if (this._ovInFlight)
			return Promise.resolve(null);
		if (!force && this._overview && (Date.now() - this._overviewTs) < 3200)
			return Promise.resolve(this._overview);
		this._ovInFlight = true;
		return L.resolveDefault(callOverview(), null).then(function(res) {
			self._ovInFlight = false;
			if (!res || typeof res !== 'object' || res.enabled === false)
				return null;
			self._overview = res;
			self._overviewTs = Date.now();
			return res;
		}, function() {
			self._ovInFlight = false;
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

	switchTab: function(tabId) {
		if (tabId !== 'overview' && tabId !== 'datapath' && tabId !== 'ports')
			return;
		this._activeTab = tabId;
		try { localStorage.setItem('openonu-tele-tab', tabId); } catch (e) {}

		var tabs = this._els.tabBtns || {};
		var panels = this._els.panels || {};
		['overview', 'datapath', 'ports'].forEach(function(k) {
			if (tabs[k]) {
				var active = (k === tabId);
				tabs[k].classList.toggle('is-active', active);
				tabs[k].setAttribute('aria-selected', active ? 'true' : 'false');
			}
			if (panels[k])
				panels[k].classList.toggle('is-active', k === tabId);
		});

		var self = this;
		if ((Date.now() - this._overviewTs) > 2500) {
			this.fetchOverview(true).then(function() { self.updateUI(); });
		}
		window.requestAnimationFrame(function() {
			self.updateUI();
		});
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

		// ---- Unified Top Bar: Segmented Pill Tabs + Live KPI Controls ----
		var bar = document.createElement('div');
		bar.className = 'onu-tele-bar';

		var barLeft = document.createElement('div');
		barLeft.className = 'onu-tele-bar-left';

		var tabBar = document.createElement('div');
		tabBar.className = 'onu-sc-tabs';
		tabBar.setAttribute('role', 'tablist');

		var tabDefs = [
			{ id: 'overview', icon: ICONS.net, label: tr('概览遥测', 'Overview') },
			{ id: 'datapath', icon: ICONS.lane, label: tr('转发通路', 'Data Path') },
			{ id: 'ports', icon: ICONS.port, label: tr('端口终端', 'Ports & Clients'), hasCount: true }
		];
		var tabBtns = {};
		var tabCountEl = null;

		tabDefs.forEach(function(td) {
			var btn = document.createElement('button');
			btn.type = 'button';
			btn.className = 'onu-sc-tab' + (self._activeTab === td.id ? ' is-active' : '');
			btn.setAttribute('role', 'tab');
			btn.setAttribute('aria-selected', self._activeTab === td.id ? 'true' : 'false');
			btn.innerHTML = '<span class="onu-sc-tab-ico">' + td.icon + '</span><span>' + td.label + '</span>' +
				(td.hasCount ? '<em class="onu-sc-tab-cnt" data-k="tab-cnt"></em>' : '');
			if (td.hasCount)
				tabCountEl = btn.querySelector('[data-k="tab-cnt"]');
			btn.addEventListener('click', function() { self.switchTab(td.id); });
			tabBtns[td.id] = btn;
			tabBar.appendChild(btn);
		});

		var livePill = document.createElement('span');
		livePill.className = 'onu-tele-live-pill';
		livePill.innerHTML = '<span class="onu-live-dot"></span><span data-k="live-lbl">' + tr('实时 · 2s', 'Live · 2s') + '</span>';

		barLeft.appendChild(tabBar);
		barLeft.appendChild(livePill);

		var barRight = document.createElement('div');
		barRight.className = 'onu-tele-bar-right';

		var cpuChip = document.createElement('span');
		cpuChip.className = 'onu-tele-kpi';
		cpuChip.innerHTML = '<span class="onu-tele-kpi-lbl">CPU</span><strong class="onu-tele-kpi-val">--%</strong>';

		var ctChip = document.createElement('span');
		ctChip.className = 'onu-tele-kpi onu-tele-kpi-ct';
		ctChip.innerHTML =
			'<span class="onu-tele-kpi-lbl">' + tr('连接', 'Flows') + '</span>' +
			'<strong class="onu-tele-kpi-val">--</strong>' +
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

		// ====================================================================
		// PANEL 1: Overview & Live Telemetry
		// ====================================================================
		var pOverview = document.createElement('div');
		pOverview.className = 'onu-sc-panel' + (this._activeTab === 'overview' ? ' is-active' : '');

		// Compact 3-Node Link Spine Ribbon
		var spine = document.createElement('div');
		spine.className = 'onu-spine';
		spine.innerHTML =
			'<div class="onu-spine-node is-clickable" data-k="sp-uplink" title="' + tr('点击查看光口与物理端口详情', 'Click to view physical ports') + '">' +
				'<div class="onu-spine-ico is-cyan">' + ICONS.fiber + '</div>' +
				'<div class="onu-spine-body">' +
					'<div class="onu-spine-top"><strong data-k="sp-up-title">' + tr('上联链路', 'Uplink') + '</strong><span class="onu-pill-tag" data-k="sp-up-badge">--</span></div>' +
					'<div class="onu-spine-sub" data-k="sp-up-sub">' + tr('正在读取光路与链路状态...', 'Reading uplink status...') + '</div>' +
				'</div>' +
			'</div>' +
			'<div class="onu-spine-wire" data-k="sp-wire1"><i></i></div>' +
			'<div class="onu-spine-node is-clickable" data-k="sp-gw" title="' + tr('点击查看转发通路详情', 'Click to view Data Path') + '">' +
				'<div class="onu-spine-ico is-brand">' + ICONS.router + '</div>' +
				'<div class="onu-spine-body">' +
					'<div class="onu-spine-top"><strong data-k="sp-gw-title">' + tr('本机转发', 'Gateway') + '</strong><span class="onu-pill-tag is-info" data-k="sp-gw-badge">--</span></div>' +
					'<div class="onu-spine-sub" data-k="sp-gw-sub">--</div>' +
				'</div>' +
			'</div>' +
			'<div class="onu-spine-wire" data-k="sp-wire2"><i></i></div>' +
			'<div class="onu-spine-node" data-k="sp-net">' +
				'<div class="onu-spine-ico is-emerald">' + ICONS.globe + '</div>' +
				'<div class="onu-spine-body">' +
					'<div class="onu-spine-top"><strong>' + tr('互联网 · 局域网', 'Internet · LAN') + '</strong><span class="onu-spine-chips" data-k="sp-net-chips"></span></div>' +
					'<div class="onu-spine-sub" data-k="sp-net-sub">--</div>' +
				'</div>' +
			'</div>';
		spine.querySelector('[data-k="sp-uplink"]').addEventListener('click', function() {
			if (self._overview && Array.isArray(self._overview.ports)) {
				var up = self._overview.ports.filter(function(p) { return p.role === 'pon' || p.role === 'wan'; })[0];
				if (up) self._selectedPort = up.name;
			}
			self.switchTab('ports');
		});
		spine.querySelector('[data-k="sp-gw"]').addEventListener('click', function() {
			self.switchTab('datapath');
		});
		pOverview.appendChild(spine);

		// 2x2 Signature HiDPI Spline Grid
		var grid = document.createElement('div');
		grid.className = 'onu-tele-grid';

		var ifaceSel = document.createElement('select');
		ifaceSel.className = 'onu-tele-iface-sel';
		ifaceSel.setAttribute('aria-label', tr('选择监控接口', 'Select interface'));
		ifaceSel.addEventListener('change', function() {
			self._selectedIface = ifaceSel.value;
			try { localStorage.setItem('openonu-tele-iface', self._selectedIface); } catch (e) {}
			self.updateUI();
		});
		var cNet = this.buildCard('net', ICONS.net, tr('实时网速', 'Real-Time Network Speed'), ifaceSel);
		cNet.metricRow.innerHTML =
			'<div class="onu-tele-dual">' +
				'<span class="onu-tele-speed onu-tele-rx"><i class="onu-dot-rx"></i><em>↓</em><strong data-k="rx">--</strong></span>' +
				'<span class="onu-tele-speed onu-tele-tx"><i class="onu-dot-tx"></i><em>↑</em><strong data-k="tx">--</strong></span>' +
			'</div>';
		grid.appendChild(cNet.card);

		var tempBadge = document.createElement('span');
		tempBadge.className = 'onu-tele-badge';
		tempBadge.textContent = '--';
		var cTemp = this.buildCard('temp', ICONS.temp, tr('SoC 温度历史', 'SoC Temperature'), tempBadge);
		cTemp.metricRow.innerHTML =
			'<strong class="onu-tele-big" data-k="temp">-- °C</strong>' +
			'<span class="onu-tele-sub" data-k="temp-sub">SoC</span>';
		grid.appendChild(cTemp.card);

		var freqBadge = document.createElement('span');
		freqBadge.className = 'onu-tele-badge';
		freqBadge.textContent = '--';
		var cFreq = this.buildCard('freq', ICONS.freq, tr('CPU 频率历史', 'CPU Frequency'), freqBadge);
		cFreq.metricRow.innerHTML =
			'<strong class="onu-tele-big" data-k="freq">-- MHz</strong>' +
			'<span class="onu-tele-sub" data-k="freq-sub">--</span>';
		grid.appendChild(cFreq.card);

		var memBadge = document.createElement('span');
		memBadge.className = 'onu-tele-badge';
		memBadge.textContent = '--';
		var cMem = this.buildCard('mem', ICONS.mem, tr('内存占用历史', 'Memory Usage'), memBadge);
		cMem.metricRow.innerHTML =
			'<strong class="onu-tele-big" data-k="mem">--%</strong>' +
			'<span class="onu-tele-sub" data-k="mem-sub">-- / --</span>';
		grid.appendChild(cMem.card);

		pOverview.appendChild(grid);
		root.appendChild(pOverview);

		// ====================================================================
		// PANEL 2: Data Path & Hardware Offload Fastpath
		// ====================================================================
		var pDataPath = document.createElement('div');
		pDataPath.className = 'onu-sc-panel' + (this._activeTab === 'datapath' ? ' is-active' : '');

		var dpStage = document.createElement('div');
		dpStage.className = 'onu-dp-stage';
		dpStage.innerHTML =
			'<div class="onu-dp-head">' +
				'<div class="onu-dp-head-l">' +
					'<span class="onu-tele-ico is-brand">' + ICONS.lane + '</span>' +
					'<div><strong>' + tr('实时转发分流', 'Live Forwarding Lanes') + '</strong>' +
					'<span class="onu-dp-hint">' + tr('硬件快车道 / 软流表 / CPU 慢车道实时连接分布', 'Hardware fastpath vs software flowtable & CPU slowpath') + '</span></div>' +
				'</div>' +
				'<div class="onu-dp-head-r" data-k="dp-head-badges"></div>' +
			'</div>' +
			'<div class="onu-dp-canvas-wrap">' +
				'<svg class="onu-dp-svg" data-k="dp-svg" aria-hidden="true"></svg>' +
				'<div class="onu-dp-grid">' +
					'<div class="onu-dp-col" data-k="dp-col-in">' +
						'<div class="onu-dp-col-lbl">' + tr('流量入口', 'Ingress') + '</div>' +
						'<div class="onu-dp-box" data-k="dp-in-wan"></div>' +
						'<div class="onu-dp-box" data-k="dp-in-lan"></div>' +
					'</div>' +
					'<div class="onu-dp-col" data-k="dp-col-mid">' +
						'<div class="onu-dp-col-lbl">' + tr('转发引擎车道', 'Forwarding Engine') + '</div>' +
						'<div class="onu-dp-box onu-dp-lane-hw" data-k="dp-lane-hw"></div>' +
						'<div class="onu-dp-box onu-dp-lane-sw" data-k="dp-lane-sw"></div>' +
						'<div class="onu-dp-box onu-dp-lane-cpu" data-k="dp-lane-cpu"></div>' +
					'</div>' +
					'<div class="onu-dp-col" data-k="dp-col-out">' +
						'<div class="onu-dp-col-lbl">' +
							'<span>' + tr('活跃终端 Top 5', 'Top Active Clients') + '</span>' +
							'<button type="button" class="onu-dp-more-btn" data-k="dp-more-cli">' + tr('全部 →', 'All →') + '</button>' +
						'</div>' +
						'<div class="onu-dp-clients" data-k="dp-top-clients"></div>' +
					'</div>' +
				'</div>' +
			'</div>';
		dpStage.querySelector('[data-k="dp-more-cli"]').addEventListener('click', function() {
			self.switchTab('ports');
		});

		var dpKpis = document.createElement('div');
		dpKpis.className = 'onu-dp-kpis';
		dpKpis.setAttribute('data-k', 'dp-kpis');

		pDataPath.appendChild(dpStage);
		pDataPath.appendChild(dpKpis);
		root.appendChild(pDataPath);

		// ====================================================================
		// PANEL 3: Physical Ports, Online Clients & Storage
		// ====================================================================
		var pPorts = document.createElement('div');
		pPorts.className = 'onu-sc-panel' + (this._activeTab === 'ports' ? ' is-active' : '');

		// 3A. Physical Port Faceplate Rack + Single-Row Detail Strip
		var portCard = document.createElement('div');
		portCard.className = 'onu-sc-card';
		portCard.innerHTML =
			'<div class="onu-sc-card-head">' +
				'<div class="onu-sc-card-title"><span class="onu-tele-ico is-cyan">' + ICONS.port + '</span><span>' + tr('物理端口', 'Physical Ports') + '</span><span class="onu-pill-tag" data-k="ports-summary">--</span></div>' +
				'<span class="onu-sc-card-hint">' + tr('点击端口查看速率、累计流量与错误统计', 'Click a port to inspect counters') + '</span>' +
			'</div>' +
			'<div class="onu-port-rack" data-k="port-rack"></div>' +
			'<div class="onu-port-detail" data-k="port-detail"></div>';
		pPorts.appendChild(portCard);

		// 3B. Minimal Online Clients Panel with Quick Filter
		var cliCard = document.createElement('div');
		cliCard.className = 'onu-sc-card';
		cliCard.innerHTML =
			'<div class="onu-sc-card-head">' +
				'<div class="onu-sc-card-title"><span class="onu-tele-ico is-emerald">' + ICONS.globe + '</span><span>' + tr('在线终端', 'Active Clients') + '</span><span class="onu-pill-tag is-ok" data-k="cli-summary">--</span></div>' +
				'<input type="search" class="onu-cli-search" data-k="cli-search" placeholder="' + tr('筛选名称 / IP / MAC...', 'Filter host / IP / MAC...') + '" autocomplete="off" spellcheck="false">' +
			'</div>' +
			'<div class="onu-cli-table-wrap"><table class="onu-cli-table"><thead><tr>' +
				'<th>' + tr('终端', 'Client') + '</th>' +
				'<th>' + tr('接入端口', 'Port') + '</th>' +
				'<th>' + tr('连接 / 加速', 'Flows / Offload') + '</th>' +
				'<th>' + tr('流量统计', 'Traffic') + '</th>' +
				'<th class="is-right">' + tr('状态', 'State') + '</th>' +
			'</tr></thead><tbody data-k="cli-tbody"></tbody></table></div>';
		var cliSearch = cliCard.querySelector('[data-k="cli-search"]');
		cliSearch.addEventListener('input', function() {
			self._clientFilter = (cliSearch.value || '').trim().toLowerCase();
			self.renderClients();
		});
		pPorts.appendChild(cliCard);

		// 3C. Compact Storage & USB Mounts Strip
		var storCard = document.createElement('div');
		storCard.className = 'onu-sc-card onu-stor-card';
		storCard.innerHTML =
			'<div class="onu-sc-card-head">' +
				'<div class="onu-sc-card-title"><span class="onu-tele-ico is-amber">' + ICONS.disk + '</span><span>' + tr('存储与外置磁盘', 'Storage & Mounts') + '</span><span class="onu-pill-tag" data-k="stor-summary">--</span></div>' +
			'</div>' +
			'<div class="onu-stor-grid" data-k="stor-grid"></div>';
		pPorts.appendChild(storCard);

		root.appendChild(pPorts);

		this._els = {
			tabBtns: tabBtns,
			tabCount: tabCountEl,
			panels: { overview: pOverview, datapath: pDataPath, ports: pPorts },
			liveLbl: livePill.querySelector('[data-k="live-lbl"]'),
			cpuVal: cpuChip.querySelector('.onu-tele-kpi-val'),
			ctVal: ctChip.querySelector('.onu-tele-kpi-val'),
			ctFill: ctChip.querySelector('.onu-tele-mini-bar > i'),
			// Spine
			spUpTitle: spine.querySelector('[data-k="sp-up-title"]'),
			spUpBadge: spine.querySelector('[data-k="sp-up-badge"]'),
			spUpSub: spine.querySelector('[data-k="sp-up-sub"]'),
			spWire1: spine.querySelector('[data-k="sp-wire1"]'),
			spGwTitle: spine.querySelector('[data-k="sp-gw-title"]'),
			spGwBadge: spine.querySelector('[data-k="sp-gw-badge"]'),
			spGwSub: spine.querySelector('[data-k="sp-gw-sub"]'),
			spWire2: spine.querySelector('[data-k="sp-wire2"]'),
			spNetChips: spine.querySelector('[data-k="sp-net-chips"]'),
			spNetSub: spine.querySelector('[data-k="sp-net-sub"]'),
			// Charts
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
			memFoot: cMem.foot,
			// Data Path
			dpHeadBadges: dpStage.querySelector('[data-k="dp-head-badges"]'),
			dpSvg: dpStage.querySelector('[data-k="dp-svg"]'),
			dpInWan: dpStage.querySelector('[data-k="dp-in-wan"]'),
			dpInLan: dpStage.querySelector('[data-k="dp-in-lan"]'),
			dpLaneHw: dpStage.querySelector('[data-k="dp-lane-hw"]'),
			dpLaneSw: dpStage.querySelector('[data-k="dp-lane-sw"]'),
			dpLaneCpu: dpStage.querySelector('[data-k="dp-lane-cpu"]'),
			dpTopClients: dpStage.querySelector('[data-k="dp-top-clients"]'),
			dpKpis: dpKpis,
			// Ports & Clients & Storage
			portsSummary: portCard.querySelector('[data-k="ports-summary"]'),
			portRack: portCard.querySelector('[data-k="port-rack"]'),
			portDetail: portCard.querySelector('[data-k="port-detail"]'),
			cliSummary: cliCard.querySelector('[data-k="cli-summary"]'),
			cliTbody: cliCard.querySelector('[data-k="cli-tbody"]'),
			storSummary: storCard.querySelector('[data-k="stor-summary"]'),
			storGrid: storCard.querySelector('[data-k="stor-grid"]')
		};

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
				if (self._root && self._root.isConnected) {
					if (self._activeTab === 'overview') self.updateCharts();
					else if (self._activeTab === 'datapath') self.drawDataPathLines();
				}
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

	renderSpine: function() {
		var self = this;
		var ov = this._overview;
		if (!ov) return;
		var pon = ov.pon || {};
		var wan = ov.wan || {};
		var off = ov.offload || {};
		var ports = Array.isArray(ov.ports) ? ov.ports : [];
		var stor = Array.isArray(ov.storage) ? ov.storage : [];

		// Node 1: Optical PON or physical WAN carrier
		if (pon.present) {
			this._els.spUpTitle.textContent = fmtPonMode(pon.mode);
			var online = !!pon.online;
			this._els.spUpBadge.textContent = pon.state ? (online ? (pon.state + ' ' + tr('已注册', 'Online')) : pon.state) : (online ? tr('已注册', 'Online') : tr('待注册', 'Syncing'));
			this._els.spUpBadge.className = 'onu-pill-tag ' + (online ? 'is-ok' : (pon.signal ? 'is-warn' : 'is-danger'));
			this._els.spWire1.className = 'onu-spine-wire' + (online ? ' is-live' : '');

			var rx = ponRxDbm(pon);
			var tx = ponTxDbm(pon);
			var parts = [];
			if (rx != null) {
				var rxCls = (rx < -29 || rx > -7) ? 'is-danger' : (rx < -27 || rx > -8.5) ? 'is-warn' : 'is-ok';
				parts.push('<span class="onu-opt-val ' + rxCls + '">' + tr('收', 'RX') + ' ' + rx.toFixed(2) + ' dBm</span>');
			}
			if (tx != null)
				parts.push('<span class="onu-opt-val">' + tr('发', 'TX') + ' ' + (tx >= 0 ? '+' : '') + tx.toFixed(2) + ' dBm</span>');
			if (pon.temp_c != null)
				parts.push('<span>' + Number(pon.temp_c).toFixed(1) + '°C</span>');
			this._els.spUpSub.innerHTML = parts.length ? parts.join(' <i class="onu-sep">·</i> ') : (pon.signal ? tr('光信号正常', 'Optical signal detected') : tr('无光信号 / LOS', 'No optical signal'));
		} else {
			var wanPort = ports.filter(function(p) { return p.role === 'wan' || (wan.hw_dev && p.name === wan.hw_dev); })[0];
			this._els.spUpTitle.textContent = wanPort ? wanPort.name.toUpperCase() : tr('上联口', 'Uplink');
			var upOk = wanPort ? wanPort.up : !!wan.up;
			this._els.spUpBadge.textContent = upOk ? (wanPort && wanPort.speed ? fmtLinkSpeed(wanPort.speed) : tr('已连接', 'Up')) : tr('未连接', 'Down');
			this._els.spUpBadge.className = 'onu-pill-tag ' + (upOk ? 'is-ok' : 'is-muted');
			this._els.spWire1.className = 'onu-spine-wire' + (upOk ? ' is-live' : '');
			this._els.spUpSub.textContent = wanPort && wanPort.up
				? (fmtLinkSpeedLong(wanPort.speed) + (wanPort.duplex ? (' · ' + (wanPort.duplex === 'full' ? tr('全双工', 'Full') : tr('半双工', 'Half'))) : ''))
				: (wan.device || tr('以太网上联', 'Ethernet Uplink'));
		}

		// Node 2: Gateway / Offload mode
		this._els.spGwTitle.textContent = fmtWanMode(wan);
		var hwActive = (off.effective_hw > 0 || off.fw_hw || off.fw_sw || !!off.native_engine);
		this._els.spGwBadge.textContent = (off.engine || 'CPU') + (off.effective_hw > 0 ? (' · ' + off.effective_hw) : '');
		this._els.spGwBadge.className = 'onu-pill-tag ' + (off.effective_hw > 0 ? 'is-ok' : (hwActive ? 'is-info' : 'is-muted'));
		this._els.spGwSub.textContent = (wan.device || wan.hw_dev || 'br-lan') +
			(wan.uptime > 0 ? (' · ' + tr('在线 ', 'Up ') + fmtDuration(wan.uptime)) : '');
		this._els.spWire2.className = 'onu-spine-wire' + ((wan.up || (ov.lan && ov.lan.up)) ? ' is-live' : '');

		// Node 3: Internet & LAN compact status pills
		var v4Ok = !!wan.ipv4;
		var v6Ok = !!(wan.ipv6 || wan.ipv6_prefix);
		var extMounts = stor.filter(function(m) { return m.kind === 'external'; });
		var chipsHtml =
			'<span class="onu-mini-pill ' + (v4Ok ? 'is-ok' : 'is-muted') + '"><i></i>IPv4</span>' +
			'<span class="onu-mini-pill ' + (v6Ok ? 'is-ok' : 'is-muted') + '"><i></i>IPv6</span>' +
			'<button type="button" class="onu-mini-pill is-link" data-jump="ports">' + tr('终端 ', '') + (ov.client_online || 0) + tr(' 台', ' clients') + '</button>';
		if (extMounts.length > 0) {
			var ext0 = extMounts[0];
			chipsHtml += '<button type="button" class="onu-mini-pill is-link is-amber" data-jump="ports">USB · ' + fmtCapKb(ext0.avail_kb) + '</button>';
		}
		this._els.spNetChips.innerHTML = chipsHtml;
		var jumpBtns = this._els.spNetChips.querySelectorAll('[data-jump]');
		for (var j = 0; j < jumpBtns.length; j++) {
			jumpBtns[j].addEventListener('click', function(ev) {
				ev.stopPropagation();
				self.switchTab(this.getAttribute('data-jump'));
			});
		}

		var netSub = [];
		if (wan.ipv4) netSub.push(wan.ipv4.split('/')[0]);
		if (wan.ipv6_prefix) netSub.push('PD ' + wan.ipv6_prefix);
		else if (wan.ipv6) netSub.push(wan.ipv6.split('/')[0]);
		if (!netSub.length && ov.lan && ov.lan.ipv4)
			netSub.push('LAN ' + ov.lan.ipv4);
		this._els.spNetSub.textContent = netSub.length ? netSub.join(' · ') : tr('等待网络就绪', 'Waiting for network');
	},

	updateCharts: function() {
		var samples = this._samples;
		var n = samples.length;
		var last = n > 0 ? samples[n - 1] : null;
		var meta = this._meta || {};
		var unit = this._speedUnit;

		this.syncIfaceOptions();
		var dev = this._selectedIface || meta.default_wan || '';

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

		// 1. Real-Time Network Speed Chart
		var curRx = n > 0 ? rxArr[n - 1] : 0;
		var curTx = n > 0 ? txArr[n - 1] : 0;
		this._els.rxVal.textContent = fmtSpeed(curRx, unit);
		this._els.txVal.textContent = fmtSpeed(curTx, unit);

		var portMatch = null;
		if (this._overview && Array.isArray(this._overview.ports)) {
			for (var p = 0; p < this._overview.ports.length; p++) {
				if (this._overview.ports[p].name === dev) {
					portMatch = this._overview.ports[p];
					break;
				}
			}
		}
		var totRx = portMatch ? portMatch.rx_bytes : (dev === meta.default_wan ? meta.wan_rx_bytes : null);
		var totTx = portMatch ? portMatch.tx_bytes : (dev === meta.default_wan ? meta.wan_tx_bytes : null);
		this._els.netFoot.innerHTML =
			'<span>' + tr('峰值 ↓/↑', 'Peak ↓/↑') + ' <b>' + fmtSpeed(maxRx, unit) + ' / ' + fmtSpeed(maxTx, unit) + '</b></span>' +
			(totRx != null ? ('<span>' + tr('累计 ↓/↑', 'Total ↓/↑') + ' <b>' + fmtBytes(totRx) + ' / ' + fmtBytes(totTx) + '</b></span>') : '');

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
				return '<div class="onu-tt-time">' + fmtTime(times[idx]) + ' · ' + escHtml(dev || 'WAN') + '</div>' +
					'<div class="onu-tt-row"><span style="color:#38bdf8">↓ RX</span><strong>' + fmtSpeed(r, unit) + '</strong></div>' +
					'<div class="onu-tt-row"><span style="color:#34d399">↑ TX</span><strong>' + fmtSpeed(t, unit) + '</strong></div>';
			}
		});

		// 2. SoC Temperature History Chart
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

		var sensors = Array.isArray(meta.sensors) ? meta.sensors : [];
		this._els.tempFoot.innerHTML = cntT > 0
			? ('<span>' + tr('最低', 'Min') + ' <b>' + minT.toFixed(1) + '°C</b></span>' +
			   '<span>' + tr('平均', 'Avg') + ' <b>' + (sumT / cntT).toFixed(1) + '°C</b></span>' +
			   '<span>' + tr('峰值', 'Peak') + ' <b>' + maxT.toFixed(1) + '°C</b></span>')
			: ('<span>' + tr('等待温度读数...', 'Waiting for thermal sensor...') + '</span>');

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
				var extra = '';
				if (sensors.length > 1) {
					var extraList = [];
					for (var si = 1; si < Math.min(sensors.length, 3); si++)
						extraList.push(escHtml(sensors[si].label) + ' ' + Number(sensors[si].temp_c).toFixed(1) + '°C');
					extra = '<div class="onu-tt-sub">' + extraList.join(' · ') + '</div>';
				}
				return '<div class="onu-tt-time">' + fmtTime(times[idx]) + '</div>' +
					'<div class="onu-tt-row"><span style="color:' + tempColor + '">' + tr('SoC 温度', 'SoC Temp') + '</span>' +
					'<strong>' + (tv != null ? tv.toFixed(1) + ' °C' : '--') + '</strong></div>' + extra;
			}
		});

		// 3. CPU Frequency Chart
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

		// 4. Memory Usage Chart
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

	renderDataPath: function() {
		var ov = this._overview;
		if (!ov) return;
		var unit = this._speedUnit;
		var meta = this._meta || {};
		var last = this._samples.length ? this._samples[this._samples.length - 1] : null;
		var wan = ov.wan || {};
		var off = ov.offload || {};
		var ports = Array.isArray(ov.ports) ? ov.ports : [];
		var clients = Array.isArray(ov.clients) ? ov.clients : [];

		// Header badges
		var hwPct = Number(off.hw_pct) || 0;
		var hwBadgeCls = hwPct >= 50 ? 'is-ok' : (off.effective_hw > 0 ? 'is-info' : 'is-muted');
		this._els.dpHeadBadges.innerHTML =
			'<span class="onu-pill-tag ' + hwBadgeCls + '">' + tr('硬件加速 ', 'HW ') + hwPct.toFixed(1) + '%</span>' +
			'<span class="onu-pill-tag is-info">' + escHtml(off.engine || 'CPU') + '</span>';

		// Left Col: WAN & LAN Ingress boxes
		var wanDev = wan.hw_dev || meta.default_wan || '';
		var wanRate = (last && last.net && wanDev && last.net[wanDev]) ? last.net[wanDev] : [0, 0];
		var wanPort = ports.filter(function(p) { return p.name === wanDev; })[0];
		var wanRxTot = wanPort ? wanPort.rx_bytes : (meta.wan_rx_bytes || 0);
		var wanTxTot = wanPort ? wanPort.tx_bytes : (meta.wan_tx_bytes || 0);
		this._els.dpInWan.innerHTML =
			'<div class="onu-dp-box-top"><strong>' + tr('外网 / 上游', 'WAN / Uplink') + '</strong><span class="onu-dp-dev">' + escHtml(wan.device || wanDev || 'WAN') + '</span></div>' +
			'<div class="onu-dp-rates">' +
				'<span class="onu-tele-rx">↓ ' + fmtSpeed(wanRate[0], unit) + '</span>' +
				'<span class="onu-tele-tx">↑ ' + fmtSpeed(wanRate[1], unit) + '</span>' +
			'</div>' +
			'<div class="onu-dp-sub">' + tr('累计', 'Total') + ' ↓ ' + fmtBytes(wanRxTot) + ' · ↑ ' + fmtBytes(wanTxTot) + '</div>';

		var lanPorts = ports.filter(function(p) { return p.role === 'lan'; });
		var lanUp = lanPorts.filter(function(p) { return p.up; });
		var lanRxBps = 0, lanTxBps = 0;
		for (var i = 0; i < lanUp.length; i++) {
			lanRxBps += Number(lanUp[i].rx_bps) || 0;
			lanTxBps += Number(lanUp[i].tx_bps) || 0;
		}
		this._els.dpInLan.innerHTML =
			'<div class="onu-dp-box-top"><strong>' + tr('局域网交换', 'LAN Switch') + '</strong><span class="onu-dp-dev">' + lanUp.length + '/' + lanPorts.length + ' ' + tr('口在线', 'up') + '</span></div>' +
			'<div class="onu-dp-rates">' +
				'<span class="onu-tele-rx">↓ ' + fmtSpeed(lanRxBps, unit) + '</span>' +
				'<span class="onu-tele-tx">↑ ' + fmtSpeed(lanTxBps, unit) + '</span>' +
			'</div>' +
			'<div class="onu-dp-sub">' + (lanUp.length ? lanUp.map(function(p) { return p.name + ' ' + fmtLinkSpeed(p.speed); }).join(' · ') : tr('暂无物理 LAN 口接入', 'No active LAN ports')) + '</div>';

		// Center Col: 3 Forwarding Lanes
		var totalF = Math.max(1, (off.hw_flows || 0) + (off.sw_flows || 0) + (off.cpu_flows || 0));
		var swPct = ((off.sw_flows || 0) * 100) / totalF;
		var cpuPctFlow = ((off.cpu_flows || 0) * 100) / totalF;
		var hwSubParts = [];
		if (off.hw_entries > 0) hwSubParts.push(tr('硬件表项 ', 'HW Bind ') + off.hw_entries + (off.l2b_entries > 0 ? (' (L2B ' + off.l2b_entries + ')') : ''));
		if (off.hw_flows > 0) hwSubParts.push('HW_OFFLOAD ' + off.hw_flows);
		if (!hwSubParts.length) hwSubParts.push(off.fw_hw ? tr('Firewall4 硬件流表已启用，等待活跃流', 'HW flowtable armed, awaiting flows') : tr('未开启硬件流表卸载', 'HW offload inactive'));

		this._els.dpLaneHw.innerHTML =
			'<div class="onu-dp-box-top"><strong>⚡ ' + escHtml(off.engine || tr('硬件快车道', 'HW Fastpath')) + '</strong><span class="onu-dp-pct is-ok">' + hwPct.toFixed(1) + '%</span></div>' +
			'<div class="onu-dp-big-row"><strong class="is-ok">' + (off.effective_hw || 0) + '</strong><span>' + tr('条硬件加速流', 'HW-offloaded flows') + '</span></div>' +
			'<div class="onu-dp-bar"><i class="is-ok" style="width:' + Math.max(off.effective_hw > 0 ? 4 : 0, Math.min(100, hwPct)).toFixed(1) + '%"></i></div>' +
			'<div class="onu-dp-sub">' + escHtml(hwSubParts.join(' · ')) + '</div>';

		this._els.dpLaneSw.innerHTML =
			'<div class="onu-dp-box-top"><strong>' + tr('软件流表快车道', 'SW Flowtable') + '</strong><span class="onu-dp-pct is-info">' + swPct.toFixed(1) + '%</span></div>' +
			'<div class="onu-dp-big-row"><strong class="is-info">' + (off.sw_flows || 0) + '</strong><span>' + tr('条软件卸载流', 'SW-offloaded flows') + '</span></div>' +
			'<div class="onu-dp-bar"><i class="is-info" style="width:' + Math.max(off.sw_flows > 0 ? 4 : 0, Math.min(100, swPct)).toFixed(1) + '%"></i></div>' +
			'<div class="onu-dp-sub">' + (off.fw_sw ? tr('内核 Flowtable 软件卸载已启用', 'Kernel SW flowtable enabled') : tr('未启用软件流表卸载', 'SW flowtable disabled')) + '</div>';

		var cpuUse = (last && last.cpu != null) ? last.cpu.toFixed(1) + '%' : '--%';
		this._els.dpLaneCpu.innerHTML =
			'<div class="onu-dp-box-top"><strong>' + tr('CPU 慢车道', 'CPU Slowpath') + '</strong><span class="onu-dp-pct is-warn">' + cpuPctFlow.toFixed(1) + '%</span></div>' +
			'<div class="onu-dp-big-row"><strong class="is-warn">' + (off.cpu_flows || 0) + '</strong><span>' + tr('条常规 / 首包流', 'CPU-handled flows') + '</span></div>' +
			'<div class="onu-dp-bar"><i class="is-warn" style="width:' + Math.max(off.cpu_flows > 0 ? 4 : 0, Math.min(100, cpuPctFlow)).toFixed(1) + '%"></i></div>' +
			'<div class="onu-dp-sub">CPU ' + cpuUse + ' · ' + tr('负载 ', 'Load ') + escHtml(off.load1 || '0.00') + ' / ' + escHtml(off.load5 || '0.00') + '</div>';

		// Right Col: Top 5 Active Clients
		var top5 = clients.slice(0, 5);
		if (!top5.length) {
			this._els.dpTopClients.innerHTML = '<div class="onu-dp-empty">' + tr('暂无活跃终端', 'No active clients detected') + '</div>';
		} else {
			var html = '';
			for (var c = 0; c < top5.length; c++) {
				var cl = top5[c];
				var cname = cl.name || cl.ip;
				var portLbl = (cl.port || 'br-lan') + (cl.port_speed ? (' · ' + fmtLinkSpeed(cl.port_speed)) : '');
				var rateTxt = off.acct && (cl.rx_bps + cl.tx_bps > 0)
					? fmtSpeed(cl.rx_bps + cl.tx_bps, unit)
					: (cl.flows > 0 ? (cl.flows + tr(' 流', ' flows')) : tr('待机', 'Idle'));
				var badges = '';
				if (cl.hw_flows > 0)
					badges += '<span class="onu-flow-tag is-ok">HW ' + cl.hw_flows + '</span>';
				if (cl.sw_flows > 0)
					badges += '<span class="onu-flow-tag is-info">SW ' + cl.sw_flows + '</span>';
				if (cl.cpu_flows > 0 && cl.hw_flows === 0)
					badges += '<span class="onu-flow-tag is-warn">CPU ' + cl.cpu_flows + '</span>';
				html +=
					'<div class="onu-dp-cli-row' + (cl.hw_flows > 0 ? ' is-hw' : '') + '">' +
						'<div class="onu-dp-cli-top">' +
							'<strong title="' + escHtml(cname + ' (' + cl.ip + ')') + '">' + escHtml(cname) + '</strong>' +
							'<span class="onu-dp-cli-rate">' + escHtml(rateTxt) + '</span>' +
						'</div>' +
						'<div class="onu-dp-cli-bot">' +
							'<span class="onu-dp-cli-port">' + escHtml(portLbl) + (cl.name ? (' · ' + escHtml(cl.ip)) : '') + '</span>' +
							'<span class="onu-dp-cli-tags">' + badges + '</span>' +
						'</div>' +
					'</div>';
			}
			this._els.dpTopClients.innerHTML = html;
		}

		// Bottom 4-Tile Health Bar
		var ctCnt = meta.conntrack_count != null ? meta.conntrack_count : (off.total_flows || 0);
		var ctMax = meta.conntrack_max != null ? meta.conntrack_max : 65536;
		var dnsStr = (Array.isArray(wan.dns) && wan.dns.length) ? wan.dns.slice(0, 2).join(', ') : tr('自动 / 本地解析', 'Auto / Local');
		this._els.dpKpis.innerHTML =
			'<div class="onu-dp-kpi">' +
				'<span>' + tr('加速引擎', 'Offload Engine') + '</span>' +
				'<strong>' + escHtml(off.engine || 'CPU') + '</strong>' +
				'<em>' + (off.fw_hw ? tr('Firewall4 HW 已启用', 'Firewall4 HW On') : (off.fw_sw ? tr('Firewall4 SW 已启用', 'Firewall4 SW On') : tr('未启用流表卸载', 'Flowtable Off'))) + '</em>' +
			'</div>' +
			'<div class="onu-dp-kpi">' +
				'<span>' + tr('协议分布 / 连接池', 'Protocol / Conntrack') + '</span>' +
				'<strong>TCP ' + (off.tcp_flows || 0) + ' · UDP ' + (off.udp_flows || 0) + '</strong>' +
				'<em>' + ctCnt.toLocaleString() + ' / ' + ctMax.toLocaleString() + (off.truncated ? ' (' + tr('采样前 4096', 'top 4096') + ')' : '') + '</em>' +
			'</div>' +
			'<div class="onu-dp-kpi">' +
				'<span>' + tr('出口地址 / 网关', 'WAN IP / Gateway') + '</span>' +
				'<strong>' + escHtml(wan.ipv4 ? wan.ipv4.split('/')[0] : (wan.ipv6 ? wan.ipv6.split('/')[0] : '--')) + '</strong>' +
				'<em>' + escHtml(wan.ipv4_gateway ? ('GW ' + wan.ipv4_gateway) : (wan.ipv6_prefix ? ('IPv6 ' + wan.ipv6_prefix) : fmtWanMode(wan))) + '</em>' +
			'</div>' +
			'<div class="onu-dp-kpi">' +
				'<span>' + tr('上游 DNS / 运行时长', 'Upstream DNS / Uptime') + '</span>' +
				'<strong>' + escHtml(fmtDuration(ov.uptime)) + '</strong>' +
				'<em title="' + escHtml(dnsStr) + '">' + escHtml(dnsStr) + '</em>' +
			'</div>';

		var self = this;
		window.requestAnimationFrame(function() {
			self.drawDataPathLines();
		});
	},

	drawDataPathLines: function() {
		var svg = this._els.dpSvg;
		if (!svg || this._activeTab !== 'datapath') return;
		var wrap = svg.parentElement;
		if (!wrap) return;
		var wr = wrap.getBoundingClientRect();
		if (wr.width < 680 || wr.height < 60) {
			svg.innerHTML = '';
			return;
		}
		svg.setAttribute('viewBox', '0 0 ' + Math.round(wr.width) + ' ' + Math.round(wr.height));

		function anchor(el, side) {
			if (!el) return null;
			var r = el.getBoundingClientRect();
			if (r.width === 0 || r.height === 0) return null;
			return {
				x: (side === 'right' ? r.right : r.left) - wr.left,
				y: (r.top + r.height / 2) - wr.top
			};
		}

		function bez(a, b, color, active) {
			if (!a || !b) return '';
			var dx = Math.max(24, (b.x - a.x) * 0.48);
			var d = 'M ' + a.x.toFixed(1) + ' ' + a.y.toFixed(1) +
				' C ' + (a.x + dx).toFixed(1) + ' ' + a.y.toFixed(1) +
				', ' + (b.x - dx).toFixed(1) + ' ' + b.y.toFixed(1) +
				', ' + b.x.toFixed(1) + ' ' + b.y.toFixed(1);
			return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + (active ? '2' : '1.4') +
				'" stroke-opacity="' + (active ? '0.68' : '0.26') + '"' +
				(active ? ' stroke-dasharray="6 5" class="onu-dp-anim-path"' : ' stroke-dasharray="4 4"') + '/>';
		}

		var off = (this._overview && this._overview.offload) || {};
		var pWan = anchor(this._els.dpInWan, 'right');
		var pLan = anchor(this._els.dpInLan, 'right');
		var mHwL = anchor(this._els.dpLaneHw, 'left');
		var mHwR = anchor(this._els.dpLaneHw, 'right');
		var mSwL = anchor(this._els.dpLaneSw, 'left');
		var mSwR = anchor(this._els.dpLaneSw, 'right');
		var mCpuL = anchor(this._els.dpLaneCpu, 'left');
		var mCpuR = anchor(this._els.dpLaneCpu, 'right');

		var hwOn = (off.effective_hw || 0) > 0;
		var swOn = (off.sw_flows || 0) > 0;
		var cpuOn = (off.cpu_flows || 0) > 0;

		var light = isLightMode();
		var cHw = light ? '#059669' : '#34d399';
		var cSw = light ? '#0284c7' : '#38bdf8';
		var cCpu = light ? '#d97706' : '#f59e0b';

		var paths = '';
		paths += bez(pWan, mHwL, cHw, hwOn);
		paths += bez(pWan, mSwL, cSw, swOn);
		paths += bez(pWan, mCpuL, cCpu, cpuOn);
		paths += bez(pLan, mHwL, cHw, hwOn);
		paths += bez(pLan, mCpuL, cCpu, cpuOn);

		var cliRows = this._els.dpTopClients.querySelectorAll('.onu-dp-cli-row');
		for (var i = 0; i < cliRows.length; i++) {
			var cL = anchor(cliRows[i], 'left');
			var isHw = cliRows[i].classList.contains('is-hw');
			paths += bez(isHw ? mHwR : (swOn ? mSwR : mCpuR), cL, isHw ? cHw : (swOn ? cSw : cCpu), isHw || swOn || cpuOn);
		}
		svg.innerHTML = paths;
	},

	renderPorts: function() {
		var self = this;
		var ov = this._overview;
		if (!ov) return;
		var unit = this._speedUnit;
		var ports = Array.isArray(ov.ports) ? ov.ports : [];
		var pon = ov.pon || {};

		var upCnt = ports.filter(function(p) { return p.up; }).length;
		this._els.portsSummary.textContent = upCnt + ' / ' + ports.length + ' ' + tr('已连接', 'Up');
		this._els.portsSummary.className = 'onu-pill-tag ' + (upCnt > 0 ? 'is-ok' : 'is-muted');

		if (!ports.length) {
			this._els.portRack.innerHTML = '<div class="onu-dp-empty">' + tr('未检测到物理以太网 / PON 端口', 'No physical ports detected') + '</div>';
			this._els.portDetail.innerHTML = '';
			return;
		}

		// Pick default selected port: prefer previously selected, else first connected port, else first port
		var selPort = null;
		for (var i = 0; i < ports.length; i++) {
			if (ports[i].name === this._selectedPort) {
				selPort = ports[i];
				break;
			}
		}
		if (!selPort) {
			selPort = ports.filter(function(p) { return p.up; })[0] || ports[0];
			this._selectedPort = selPort.name;
		}

		var rackHtml = '';
		for (var j = 0; j < ports.length; j++) {
			var p = ports[j];
			var isSel = (p.name === selPort.name);
			var speedTxt;
			if (!p.up) {
				speedTxt = tr('未连接', 'Down');
			} else if (p.role === 'pon' && pon.present) {
				speedTxt = fmtPonMode(pon.mode) + (pon.state ? (' · ' + pon.state) : '');
			} else if (p.speed) {
				speedTxt = fmtLinkSpeed(p.speed);
			} else {
				speedTxt = tr('已连接', 'Up');
			}
			var ico = (p.role === 'pon') ? ICONS.fiber : ICONS.port;
			rackHtml +=
				'<button type="button" class="onu-port-tile' + (p.up ? ' is-up' : '') + (isSel ? ' is-sel' : '') + '" data-port="' + escHtml(p.name) + '">' +
					'<div class="onu-port-top">' +
						'<span class="onu-port-ico">' + ico + '</span>' +
						'<strong>' + escHtml(p.name.toUpperCase()) + '</strong>' +
						'<i class="onu-port-led"></i>' +
					'</div>' +
					'<div class="onu-port-spd">' + escHtml(speedTxt) + '</div>' +
					'<div class="onu-port-rate">' +
						(p.up ? ('<span>↓' + fmtSpeedShort(p.rx_bps, unit) + '</span><span>↑' + fmtSpeedShort(p.tx_bps, unit) + '</span>') : '<span>—</span>') +
					'</div>' +
				'</button>';
		}
		this._els.portRack.innerHTML = rackHtml;

		var tiles = this._els.portRack.querySelectorAll('.onu-port-tile');
		for (var t = 0; t < tiles.length; t++) {
			tiles[t].addEventListener('click', function() {
				self._selectedPort = this.getAttribute('data-port');
				self.renderPorts();
			});
		}

		// Selected Port Detail Strip
		var sp = selPort;
		var roleLabel = sp.role === 'pon' ? tr('光纤上联', 'Optical PON')
			: sp.role === 'wan' ? tr('以太网 WAN', 'WAN Uplink')
			: (sp.bridge ? (tr('局域网 · ', 'LAN · ') + sp.bridge) : 'LAN');
		var errs = (sp.rx_errors || 0) + (sp.tx_errors || 0);
		var drops = (sp.rx_dropped || 0) + (sp.tx_dropped || 0);
		var dupText = sp.duplex === 'full' ? tr('全双工', 'Full') : sp.duplex === 'half' ? tr('半双工', 'Half') : '--';
		var spdDetail = sp.up ? (sp.speed ? (fmtLinkSpeedLong(sp.speed) + ' · ' + dupText) : (sp.role === 'pon' && pon.present ? (fmtPonMode(pon.mode) + ' · ' + (pon.state || 'Up')) : tr('链路已连接', 'Link Up'))) : tr('未连接', 'Link Down');

		this._els.portDetail.innerHTML =
			'<div class="onu-pd-item"><span>' + escHtml(sp.name.toUpperCase()) + ' · ' + escHtml(roleLabel) + '</span><strong>' + escHtml(spdDetail) + '</strong></div>' +
			'<div class="onu-pd-item"><span>' + tr('实时速率 ↓ / ↑', 'Live Rate ↓ / ↑') + '</span><strong>' + fmtSpeed(sp.rx_bps, unit) + ' / ' + fmtSpeed(sp.tx_bps, unit) + '</strong></div>' +
			'<div class="onu-pd-item"><span>' + tr('累计流量 ↓ / ↑', 'Total ↓ / ↑') + '</span><strong>' + fmtBytes(sp.rx_bytes) + ' / ' + fmtBytes(sp.tx_bytes) + '</strong></div>' +
			'<div class="onu-pd-item"><span>' + tr('收 / 发包', 'RX / TX Pkts') + '</span><strong>' + (sp.rx_packets || 0).toLocaleString() + ' / ' + (sp.tx_packets || 0).toLocaleString() + '</strong></div>' +
			'<div class="onu-pd-item"><span>' + tr('错误 / 丢包', 'Errors / Drops') + '</span><strong class="' + (errs > 0 ? 'is-danger' : drops > 0 ? 'is-warn' : '') + '">' + errs + ' / ' + drops + '</strong></div>' +
			'<div class="onu-pd-item"><span>MTU · MAC</span><strong>' + (sp.mtu || 1500) + ' · ' + escHtml(sp.mac || '--') + '</strong></div>';
	},

	renderClients: function() {
		var ov = this._overview;
		if (!ov) return;
		var unit = this._speedUnit;
		var off = ov.offload || {};
		var all = Array.isArray(ov.clients) ? ov.clients : [];
		var q = this._clientFilter;

		this._els.cliSummary.textContent = tr('在线 ', 'Online ') + (ov.client_online || 0) + ' / ' + (ov.client_total || all.length);

		var list = q ? all.filter(function(c) {
			return (c.name && c.name.toLowerCase().indexOf(q) !== -1) ||
				(c.ip && c.ip.toLowerCase().indexOf(q) !== -1) ||
				(c.mac && c.mac.toLowerCase().indexOf(q) !== -1) ||
				(c.port && c.port.toLowerCase().indexOf(q) !== -1);
		}) : all;

		if (!list.length) {
			this._els.cliTbody.innerHTML = '<tr><td colspan="5" class="onu-cli-empty">' +
				(q ? tr('未找到匹配的终端', 'No matching clients') : tr('暂无已检测终端', 'No clients detected')) + '</td></tr>';
			return;
		}

		var rows = '';
		for (var i = 0; i < list.length; i++) {
			var c = list[i];
			var portPill = escHtml(c.port || 'br-lan') + (c.port_speed ? (' · ' + fmtLinkSpeed(c.port_speed)) : '');
			var flowCell = '<span class="onu-cli-flow-tot">' + (c.flows || 0) + tr(' 流', '') + '</span>';
			if (c.hw_flows > 0)
				flowCell += ' <span class="onu-flow-tag is-ok">HW ' + c.hw_flows + '</span>';
			if (c.sw_flows > 0)
				flowCell += ' <span class="onu-flow-tag is-info">SW ' + c.sw_flows + '</span>';

			var trafficCell;
			if (off.acct && (c.rx_bytes > 0 || c.tx_bytes > 0 || c.rx_bps > 0 || c.tx_bps > 0)) {
				trafficCell =
					'<div class="onu-cli-traf-live"><span class="onu-tele-rx">↓ ' + fmtSpeed(c.rx_bps, unit) + '</span> <span class="onu-tele-tx">↑ ' + fmtSpeed(c.tx_bps, unit) + '</span></div>' +
					'<div class="onu-cli-traf-tot">↓ ' + fmtBytes(c.rx_bytes) + ' · ↑ ' + fmtBytes(c.tx_bytes) + '</div>';
			} else {
				var pathTxt = c.hw_flows > 0 ? tr('⚡ 硬件快车道', '⚡ HW Fastpath')
					: c.sw_flows > 0 ? tr('软件流表转发', 'SW Flowtable')
					: c.flows > 0 ? tr('CPU 常规转发', 'CPU Path')
					: tr('待机', 'Idle');
				trafficCell = '<span class="onu-cli-muted">' + pathTxt + '</span>';
			}

			rows +=
				'<tr>' +
					'<td><div class="onu-cli-name">' + escHtml(c.name || c.ip) + '</div>' +
						'<div class="onu-cli-meta">' + (c.name ? (escHtml(c.ip) + ' · ') : '') + escHtml(c.mac || '--') + '</div></td>' +
					'<td><span class="onu-port-pill">' + portPill + '</span></td>' +
					'<td>' + flowCell + '</td>' +
					'<td>' + trafficCell + '</td>' +
					'<td class="is-right"><span class="onu-mini-pill ' + (c.reachable ? 'is-ok' : 'is-muted') + '"><i></i>' + (c.reachable ? tr('在线', 'Online') : tr('租约', 'Lease')) + '</span></td>' +
				'</tr>';
		}
		this._els.cliTbody.innerHTML = rows;
	},

	renderStorage: function() {
		var ov = this._overview;
		if (!ov) return;
		var mounts = Array.isArray(ov.storage) ? ov.storage : [];
		var extCnt = mounts.filter(function(m) { return m.kind === 'external'; }).length;
		this._els.storSummary.textContent = extCnt > 0
			? (tr('系统 + ', 'System + ') + extCnt + tr(' 块外置盘', ' External'))
			: tr('系统空间', 'System Flash');

		if (!mounts.length) {
			this._els.storGrid.innerHTML = '<div class="onu-dp-empty">' + tr('未检测到挂载存储', 'No mounted storage') + '</div>';
			return;
		}

		var html = '';
		for (var i = 0; i < mounts.length; i++) {
			var m = mounts[i];
			var pct = Math.max(0, Math.min(100, Number(m.pct) || 0));
			var barCls = pct >= 90 ? 'is-danger' : pct >= 75 ? 'is-warn' : (m.kind === 'external' ? 'is-ok' : 'is-info');
			html +=
				'<div class="onu-stor-item">' +
					'<div class="onu-stor-top">' +
						'<strong>' + escHtml(m.model || m.mount) + '</strong>' +
						'<span class="onu-pill-tag ' + (m.kind === 'external' ? 'is-ok' : 'is-muted') + '">' + escHtml(m.fstype) + ' · ' + escHtml(m.mount) + '</span>' +
					'</div>' +
					'<div class="onu-dp-bar"><i class="' + barCls + '" style="width:' + Math.max(2, pct).toFixed(1) + '%"></i></div>' +
					'<div class="onu-stor-bot">' +
						'<span>' + tr('已用 ', 'Used ') + '<b>' + fmtCapKb(m.used_kb) + '</b> / ' + fmtCapKb(m.total_kb) + ' (' + pct.toFixed(1) + '%)</span>' +
						'<span>' + tr('可用 ', 'Free ') + '<b>' + fmtCapKb(m.avail_kb) + '</b></span>' +
					'</div>' +
				'</div>';
		}
		this._els.storGrid.innerHTML = html;
	},

	updateUI: function() {
		if (!this._root || !this._els.cpuVal) return;

		var samples = this._samples;
		var n = samples.length;
		var last = n > 0 ? samples[n - 1] : null;
		var meta = this._meta || {};

		// Persistent Top Header KPIs
		if (last && last.cpu != null)
			this._els.cpuVal.textContent = last.cpu.toFixed(1) + '%';
		var ctCnt = meta.conntrack_count != null ? meta.conntrack_count : 0;
		var ctMax = meta.conntrack_max != null ? meta.conntrack_max : 65536;
		var ctPct = ctMax > 0 ? Math.min(100, (ctCnt / ctMax) * 100) : 0;
		this._els.ctVal.textContent = ctCnt.toLocaleString();
		this._els.ctVal.title = ctCnt.toLocaleString() + ' / ' + ctMax.toLocaleString();
		this._els.ctFill.style.width = Math.max(2, ctPct).toFixed(1) + '%';
		this._els.ctFill.style.background = ctPct >= 80 ? '#ff6b57' : ctPct >= 50 ? '#f59e0b' : '#38bdf8';

		if (n >= 2) {
			var spanSec = Math.max(2, Math.round((samples[n - 1].ts - samples[0].ts) / 1000));
			var spanText = spanSec >= 60 ? (Math.floor(spanSec / 60) + 'm') : (spanSec + 's');
			this._els.liveLbl.textContent = tr('实时 · ', 'Live · ') + spanText;
		}

		if (this._overview && this._els.tabCount) {
			var onl = this._overview.client_online || 0;
			this._els.tabCount.textContent = onl > 0 ? String(onl) : '';
			this._els.tabCount.style.display = onl > 0 ? 'inline-flex' : 'none';
		}

		if (this._activeTab === 'overview') {
			this.renderSpine();
			this.updateCharts();
		} else if (this._activeTab === 'datapath') {
			this.renderDataPath();
		} else if (this._activeTab === 'ports') {
			this.renderPorts();
			this.renderClients();
			this.renderStorage();
		}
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
			self._pollTick++;
			var wantOv = (self._pollTick % 2 === 0) || !self._overview;
			var reqs = [self.fetchDelta()];
			if (wantOv) reqs.push(self.fetchOverview(false));
			return Promise.all(reqs).then(function() {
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

		// Return null when already mounted so overview.js 5s poll never tears down tabs, search input, or hover state
		return wasConnected ? null : this._root;
	}
});
