'use strict';
'require baseclass';
'require ui';

var ICONS = {
	status: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',
	overview: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
	routes: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/></svg>',
	logs: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
	processes: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/></svg>',
	realtime: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
	system: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
	admin: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
	plugins: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v4"/><path d="M12 18v4"/><path d="M4.93 4.93l2.83 2.83"/><path d="M16.24 16.24l2.83 2.83"/><path d="M2 12h4"/><path d="M18 12h4"/></svg>',
	startup: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>',
	crontab: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
	leds: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.74V17h8v-2.26A7 7 0 0 0 12 2z"/></svg>',
	flash: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
	network: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
	interfaces: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/></svg>',
	dhcp: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>',
	pon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
	services: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
	vpn: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
	firewall: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>',
	wireless: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>',
	storage: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>',
	terminal: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>',
	package: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M16.5 9.4l-9-5.19"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
	power: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>',
	logout: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
	sun: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
	moon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
	grid: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>'
};

function isZh() {
	var lang = (document.documentElement.getAttribute('lang') || '').toLowerCase();
	return lang.indexOf('zh') === 0 || document.body.className.indexOf('lang_zh') !== -1;
}

function pickIcon(itemName, catName) {
	var n = String(itemName || '').toLowerCase();
	var c = String(catName || '').toLowerCase();
	if (n === 'overview') return ICONS.overview;
	if (n.indexOf('route') !== -1) return ICONS.routes;
	if (n.indexOf('log') !== -1) return ICONS.logs;
	if (n.indexOf('process') !== -1) return ICONS.processes;
	if (n.indexOf('realtime') !== -1) return ICONS.realtime;
	if (n === 'admin') return ICONS.admin;
	if (n.indexOf('plugin') !== -1) return ICONS.plugins;
	if (n.indexOf('startup') !== -1) return ICONS.startup;
	if (n.indexOf('cron') !== -1) return ICONS.crontab;
	if (n.indexOf('led') !== -1) return ICONS.leds;
	if (n.indexOf('flash') !== -1) return ICONS.flash;
	if (n.indexOf('reboot') !== -1) return ICONS.power;
	if (n.indexOf('package') !== -1 || n.indexOf('opkg') !== -1) return ICONS.package;
	if (n.indexOf('mount') !== -1 || n.indexOf('samba') !== -1 || n.indexOf('ksmbd') !== -1 || n.indexOf('hd_idle') !== -1 || n.indexOf('disk') !== -1) return ICONS.storage;
	if (n.indexOf('ttyd') !== -1 || n.indexOf('terminal') !== -1) return ICONS.terminal;
	if (n.indexOf('firewall') !== -1 || n.indexOf('nftables') !== -1) return ICONS.firewall;
	if (n.indexOf('wifi') !== -1 || n.indexOf('wireless') !== -1) return ICONS.wireless;
	if (n.indexOf('interface') !== -1) return ICONS.interfaces;
	if (n.indexOf('dhcp') !== -1) return ICONS.dhcp;
	if (n.indexOf('pon') !== -1 || c.indexOf('pon') !== -1) return ICONS.pon;
	if (n.indexOf('wireguard') !== -1 || n.indexOf('tailscale') !== -1 || n.indexOf('dae') !== -1 || n.indexOf('vpn') !== -1) return ICONS.vpn;
	if (n.indexOf('diag') !== -1 || n === 'status') return ICONS.status;
	if (n === 'system') return ICONS.system;
	if (n === 'network') return ICONS.network;
	if (n === 'services' || c === 'services') return ICONS.services;
	if (c === 'status') return ICONS.status;
	if (c === 'system') return ICONS.system;
	if (c === 'network') return ICONS.network;
	return ICONS.grid;
}

function svgEl(markup) {
	var span = E('span', { 'class': 'onu-svg-wrap' });
	span.innerHTML = markup;
	return span;
}

return baseclass.extend({
	__init__: function() {
		this.categories = [];
		this.directActions = [];
		this.allItems = [];
		this.activeCatIndex = 0;
		this.drawerOpen = false;
		this.searchHighlight = 0;
		this.bindThemeToggle();
		this.bindDropdownGuard();
		ui.menu.load().then(L.bind(this.render, this));
	},

	bindDropdownGuard: function() {
		var positionMenu = function(sb) {
			if (!sb || !sb.hasAttribute('open')) return;
			var ul = sb.querySelector(':scope > ul.dropdown');
			if (!ul) return;

			var vpH = window.innerHeight || document.documentElement.clientHeight || 600;
			var vpW = window.innerWidth || document.documentElement.clientWidth || 800;

			/* Modals use backdrop-filter (own fixed containing block); just clamp height */
			if (sb.closest('.modal')) {
				ul.style.maxHeight = Math.max(140, Math.min(340, Math.floor(vpH * 0.45))) + 'px';
				return;
			}

			var rect = sb.getBoundingClientRect();
			var topbar = document.querySelector('.onu-topbar');
			var safeTop = (topbar ? Math.max(topbar.getBoundingClientRect().bottom, 0) : 0) + 8;
			var spaceBelow = Math.max(0, vpH - rect.bottom - 12);
			var spaceAbove = Math.max(0, rect.top - safeTop);
			var openBelow = (spaceBelow >= 220 || spaceBelow >= spaceAbove);
			var maxH = Math.max(120, Math.min(360, Math.floor(openBelow ? spaceBelow : spaceAbove)));

			ul.style.position = 'fixed';
			ul.style.minWidth = Math.max(Math.ceil(rect.width), 160) + 'px';
			ul.style.maxHeight = maxH + 'px';
			ul.style.right = 'auto';

			if (openBelow) {
				ul.style.top = Math.round(rect.bottom + 4) + 'px';
				ul.style.bottom = 'auto';
			} else {
				ul.style.top = 'auto';
				ul.style.bottom = Math.round(vpH - rect.top + 4) + 'px';
			}

			var menuW = Math.min(ul.offsetWidth || Math.ceil(rect.width), vpW - 24);
			var alignRight = !!sb.closest('.cbi-page-actions') || (rect.left + menuW > vpW - 12);
			var left = alignRight ? (rect.right - menuW) : rect.left;
			left = Math.max(12, Math.min(left, vpW - menuW - 12));
			ul.style.left = Math.round(left) + 'px';
		};

		var resetMenu = function(sb) {
			if (!sb) return;
			var ul = sb.querySelector(':scope > ul');
			if (!ul) return;
			ul.style.position = '';
			ul.style.left = '';
			ul.style.right = '';
			ul.style.minWidth = '';
		};

		if (typeof MutationObserver !== 'undefined' && document.body) {
			var mo = new MutationObserver(function(mutations) {
				for (var i = 0; i < mutations.length; i++) {
					var el = mutations[i].target;
					if (!el || !el.classList || !el.classList.contains('cbi-dropdown'))
						continue;
					if (el.hasAttribute('open')) {
						(function(sb) {
							window.requestAnimationFrame(function() {
								positionMenu(sb);
							});
						})(el);
					} else {
						resetMenu(el);
					}
				}
			});
			mo.observe(document.body, {
				attributes: true,
				subtree: true,
				attributeFilter: ['open']
			});
		}

		var syncOpen = function(ev) {
			var open = document.querySelectorAll('.cbi-dropdown[open]');
			if (!open.length) return;
			if (ev && ev.type === 'scroll' && ev.target && ev.target.classList &&
			    ev.target.classList.contains('dropdown'))
				return;
			for (var i = 0; i < open.length; i++)
				positionMenu(open[i]);
		};
		window.addEventListener('resize', syncOpen, { passive: true });
		window.addEventListener('scroll', syncOpen, true);
	},

	bindThemeToggle: function() {
		var btn = document.getElementById('onu-mode-toggle');
		if (!btn) return;
		var sync = function() {
			var dark = document.documentElement.getAttribute('data-onu-mode') !== 'light';
			btn.innerHTML = dark ? ICONS.sun : ICONS.moon;
		};
		sync();
		btn.addEventListener('click', function() {
			var next = document.documentElement.getAttribute('data-onu-mode') === 'light' ? 'dark' : 'light';
			document.documentElement.setAttribute('data-onu-mode', next);
			document.documentElement.setAttribute('data-darkmode', next === 'dark' ? 'true' : 'false');
			try { localStorage.setItem('openonu-theme-mode', next); } catch (e) {}
			sync();
		});
	},

	render: function(tree) {
		var node = tree;
		var url = '';

		this.renderModeMenu(tree);

		if (L.env.dispatchpath.length >= 3) {
			for (var i = 0; i < 3 && node; i++) {
				node = node.children[L.env.dispatchpath[i]];
				url = url + (url ? '/' : '') + L.env.dispatchpath[i];
			}
			if (node)
				this.renderTabMenu(node, url);
		}

		var rootUrl = L.env.dispatchpath[0] || '';
		var rootNode = rootUrl && tree.children ? tree.children[rootUrl] : tree;
		this.buildMenuModel(rootNode || tree, rootUrl);
		this.renderTopNav();
		this.renderDrawerShell();
		this.bindDrawerEvents();
	},

	buildMenuModel: function(tree, baseUrl) {
		var topChildren = ui.menu.getChildren(tree);
		var dp = L.env.dispatchpath || [];
		this.categories = [];
		this.directActions = [];
		this.allItems = [];

		for (var i = 0; i < topChildren.length; i++) {
			var cat = topChildren[i];
			var catPath = (baseUrl ? baseUrl + '/' : '') + cat.name;
			var subChildren = ui.menu.getChildren(cat);
			var isCatActive = (dp[1] === cat.name);

			if (subChildren.length === 0) {
				this.directActions.push({
					name: cat.name,
					title: _(cat.title),
					url: L.url(catPath),
					path: catPath,
					active: isCatActive
				});
				continue;
			}

			if (isCatActive)
				this.activeCatIndex = this.categories.length;

			var items = [];
			for (var j = 0; j < subChildren.length; j++) {
				var sub = subChildren[j];
				var subPath = catPath + '/' + sub.name;
				var entry = {
					name: sub.name,
					title: _(sub.title),
					catName: cat.name,
					catTitle: _(cat.title),
					url: L.url(subPath),
					path: subPath,
					active: (dp[1] === cat.name && dp[2] === sub.name)
				};
				items.push(entry);
				this.allItems.push(entry);
			}

			this.categories.push({
				name: cat.name,
				title: _(cat.title),
				path: catPath,
				active: isCatActive,
				items: items
			});
		}
	},

	renderTopNav: function() {
		var ul = document.getElementById('topmenu');
		if (!ul) return;
		ul.innerHTML = '';

		var self = this;
		this.categories.forEach(function(cat, idx) {
			var btn = E('button', {
				'type': 'button',
				'class': 'onu-nav-btn' + (cat.active ? ' is-current' : ''),
				'data-cat-idx': String(idx),
				'click': function(ev) {
					ev.preventDefault();
					ev.stopPropagation();
					if (self.drawerOpen && self.activeCatIndex === idx && !self.getSearchQuery()) {
						self.closeDrawer();
					} else {
						self.openDrawer(idx, false);
					}
				},
				'mouseenter': function() {
					if (self.drawerOpen && !self.getSearchQuery() && self.activeCatIndex !== idx) {
						self.selectCategory(idx);
					}
				}
			}, [
				E('span', {}, cat.title),
				E('span', { 'class': 'onu-nav-caret' }, '▾')
			]);
			ul.appendChild(E('li', {}, [btn]));
		});

		ul.style.display = '';
	},

	renderDrawerShell: function() {
		var tabsEl = document.getElementById('onu-drawer-tabs');
		var actionsEl = document.getElementById('onu-drawer-actions');
		if (!tabsEl) return;
		tabsEl.innerHTML = '';

		var self = this;
		this.categories.forEach(function(cat, idx) {
			var tabBtn = E('button', {
				'type': 'button',
				'role': 'tab',
				'class': 'onu-drawer-tab' + (idx === self.activeCatIndex ? ' is-active' : '') + (cat.active ? ' is-current' : ''),
				'data-cat-idx': String(idx),
				'click': function() {
					self.clearSearch();
					self.selectCategory(idx);
				},
				'mouseenter': function() {
					if (window.innerWidth > 900 && !self.getSearchQuery()) {
						self.selectCategory(idx);
					}
				}
			}, [
				svgEl(pickIcon(cat.name, cat.name)),
				E('span', { 'class': 'onu-drawer-tab-label' }, cat.title),
				E('span', { 'class': 'onu-drawer-tab-count' }, String(cat.items.length))
			]);
			tabsEl.appendChild(tabBtn);
		});

		if (actionsEl) {
			actionsEl.innerHTML = '';
			this.directActions.forEach(function(act) {
				var cls = 'onu-foot-action' + (act.name === 'logout' ? ' is-danger' : '');
				actionsEl.appendChild(E('a', { 'class': cls, 'href': act.url }, [
					act.name === 'logout' ? svgEl(ICONS.logout) : svgEl(pickIcon(act.name, '')),
					E('span', {}, act.title)
				]));
			});
		}

		this.renderModuleGrid(this.activeCatIndex);
	},

	selectCategory: function(idx) {
		if (idx < 0 || idx >= this.categories.length) idx = 0;
		this.activeCatIndex = idx;

		document.querySelectorAll('#onu-drawer-tabs .onu-drawer-tab').forEach(function(el, i) {
			el.classList.toggle('is-active', i === idx);
		});
		document.querySelectorAll('#topmenu .onu-nav-btn').forEach(function(el, i) {
			el.classList.toggle('is-open', i === idx);
		});

		this.renderModuleGrid(idx);
	},

	renderModuleGrid: function(idx) {
		var grid = document.getElementById('onu-module-grid');
		var titleEl = document.getElementById('onu-panel-title');
		var countEl = document.getElementById('onu-panel-count');
		var cat = this.categories[idx];
		if (!grid || !cat) return;

		if (titleEl) titleEl.textContent = cat.title;
		if (countEl) countEl.textContent = isZh() ? (cat.items.length + ' 个模块') : (cat.items.length + ' modules');

		grid.innerHTML = '';
		cat.items.forEach(function(item) {
			grid.appendChild(E('a', {
				'class': 'onu-module-card' + (item.active ? ' is-current' : ''),
				'href': item.url
			}, [
				E('div', { 'class': 'onu-module-icon' }, [svgEl(pickIcon(item.name, item.catName))]),
				E('div', { 'class': 'onu-module-meta' }, [
					E('div', { 'class': 'onu-module-title' }, item.title),
					E('div', { 'class': 'onu-module-path' }, item.name)
				]),
				item.active ? E('span', { 'class': 'onu-active-dot', 'title': 'Active' }) : E('span', { 'class': 'onu-module-arrow' }, '→')
			]));
		});
	},

	renderSearchResults: function(query) {
		var grid = document.getElementById('onu-module-grid');
		var titleEl = document.getElementById('onu-panel-title');
		var countEl = document.getElementById('onu-panel-count');
		if (!grid) return;

		var q = query.trim().toLowerCase();
		if (!q) {
			this.renderModuleGrid(this.activeCatIndex);
			return;
		}

		var matches = this.allItems.filter(function(item) {
			return item.title.toLowerCase().indexOf(q) !== -1 ||
				item.name.toLowerCase().indexOf(q) !== -1 ||
				item.catTitle.toLowerCase().indexOf(q) !== -1 ||
				item.path.toLowerCase().indexOf(q) !== -1;
		});

		this.searchHighlight = 0;
		if (titleEl) titleEl.textContent = isZh() ? '搜索结果' : _('Search Results');
		if (countEl) countEl.textContent = isZh() ? (matches.length + ' 项匹配') : (matches.length + ' matches');

		grid.innerHTML = '';
		if (matches.length === 0) {
			grid.appendChild(E('div', { 'class': 'onu-empty-state' }, isZh() ? '未找到匹配的模块' : _('No matching modules found.')));
			return;
		}

		matches.forEach(function(item, i) {
			grid.appendChild(E('a', {
				'class': 'onu-module-card' + (item.active ? ' is-current' : '') + (i === 0 ? ' is-focused' : ''),
				'href': item.url
			}, [
				E('div', { 'class': 'onu-module-icon' }, [svgEl(pickIcon(item.name, item.catName))]),
				E('div', { 'class': 'onu-module-meta' }, [
					E('div', { 'class': 'onu-module-title' }, item.title),
					E('div', { 'class': 'onu-module-path' }, item.catTitle + ' · ' + item.name)
				]),
				E('span', { 'class': 'onu-module-arrow' }, '→')
			]));
		});
	},

	getSearchQuery: function() {
		var inp = document.getElementById('onu-search-input');
		return inp ? inp.value.trim() : '';
	},

	clearSearch: function() {
		var inp = document.getElementById('onu-search-input');
		if (inp) inp.value = '';
	},

	openDrawer: function(catIdx, focusSearch) {
		var drawer = document.getElementById('onu-drawer');
		var backdrop = document.getElementById('onu-drawer-backdrop');
		var modBtn = document.getElementById('onu-modules-btn');
		if (!drawer || !backdrop) return;

		this.drawerOpen = true;
		this.clearSearch();
		if (typeof catIdx === 'number')
			this.selectCategory(catIdx);
		else
			this.selectCategory(this.activeCatIndex);

		drawer.classList.add('is-open');
		drawer.setAttribute('aria-hidden', 'false');
		backdrop.classList.add('is-open');
		backdrop.setAttribute('aria-hidden', 'false');
		if (modBtn) modBtn.setAttribute('aria-expanded', 'true');

		if (focusSearch) {
			var inp = document.getElementById('onu-search-input');
			if (inp) window.setTimeout(function() { inp.focus(); }, 30);
		}
	},

	closeDrawer: function() {
		var drawer = document.getElementById('onu-drawer');
		var backdrop = document.getElementById('onu-drawer-backdrop');
		var modBtn = document.getElementById('onu-modules-btn');
		if (!drawer || !backdrop) return;

		this.drawerOpen = false;
		drawer.classList.remove('is-open');
		drawer.setAttribute('aria-hidden', 'true');
		backdrop.classList.remove('is-open');
		backdrop.setAttribute('aria-hidden', 'true');
		if (modBtn) modBtn.setAttribute('aria-expanded', 'false');
		document.querySelectorAll('#topmenu .onu-nav-btn').forEach(function(el) {
			el.classList.remove('is-open');
		});
	},

	bindDrawerEvents: function() {
		var self = this;
		var backdrop = document.getElementById('onu-drawer-backdrop');
		var closeBtn = document.getElementById('onu-drawer-close');
		var modBtn = document.getElementById('onu-modules-btn');
		var searchBtn = document.getElementById('onu-search-btn');
		var searchInp = document.getElementById('onu-search-input');

		if (backdrop) backdrop.addEventListener('click', function() { self.closeDrawer(); });
		if (closeBtn) closeBtn.addEventListener('click', function() { self.closeDrawer(); });
		if (modBtn) {
			modBtn.addEventListener('click', function(ev) {
				ev.stopPropagation();
				if (self.drawerOpen) self.closeDrawer();
				else self.openDrawer(self.activeCatIndex, false);
			});
		}
		if (searchBtn) {
			searchBtn.addEventListener('click', function(ev) {
				ev.stopPropagation();
				self.openDrawer(self.activeCatIndex, true);
			});
		}
		if (searchInp) {
			searchInp.addEventListener('input', function() {
				self.renderSearchResults(searchInp.value);
			});
			searchInp.addEventListener('keydown', function(ev) {
				var cards = document.querySelectorAll('#onu-module-grid .onu-module-card');
				if (!cards.length) return;
				if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
					ev.preventDefault();
					if (cards[self.searchHighlight])
						cards[self.searchHighlight].classList.remove('is-focused');
					self.searchHighlight = (self.searchHighlight + (ev.key === 'ArrowDown' ? 1 : cards.length - 1)) % cards.length;
					cards[self.searchHighlight].classList.add('is-focused');
					cards[self.searchHighlight].scrollIntoView({ block: 'nearest' });
				} else if (ev.key === 'Enter') {
					var target = cards[self.searchHighlight] || cards[0];
					if (target && target.href) window.location.href = target.href;
				}
			});
		}

		document.addEventListener('keydown', function(ev) {
			if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
				ev.preventDefault();
				if (self.drawerOpen) self.closeDrawer();
				else self.openDrawer(self.activeCatIndex, true);
			} else if (ev.key === 'Escape' && self.drawerOpen) {
				self.closeDrawer();
			}
		});
	},

	renderTabMenu: function(tree, url, level) {
		var container = document.querySelector('#tabmenu');
		var ul = E('ul', { 'class': 'tabs' });
		var children = ui.menu.getChildren(tree);
		var activeNode = null;

		if (!container || children.length === 0)
			return;

		for (var i = 0; i < children.length; i++) {
			var isActive = (L.env.dispatchpath[3 + (level || 0)] === children[i].name);
			var activeClass = isActive ? ' active' : '';
			var className = 'tabmenu-item-%s %s'.format(children[i].name, activeClass);

			ul.appendChild(E('li', { 'class': className }, [
				E('a', { 'href': L.url(url, children[i].name) }, [_(children[i].title)])
			]));

			if (isActive)
				activeNode = children[i];
		}

		container.appendChild(ul);
		container.style.display = '';

		if (activeNode)
			this.renderTabMenu(activeNode, url + '/' + activeNode.name, (level || 0) + 1);
	},

	renderModeMenu: function(tree) {
		var ul = document.querySelector('#modemenu');
		var children = ui.menu.getChildren(tree);
		if (!ul || children.length <= 1) return;

		for (var i = 0; i < children.length; i++) {
			var isActive = (L.env.requestpath.length ? children[i].name === L.env.requestpath[0] : i === 0);
			ul.appendChild(E('li', { 'class': isActive ? 'active' : '' }, [
				E('a', { 'href': L.url(children[i].name) }, [_(children[i].title)])
			]));
		}
		ul.style.display = '';
	}
});
