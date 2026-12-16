'use strict';
'require ui';
'require view';

var SUN_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
var MOON_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

function syncLoginModeIcon(btn) {
	if (!btn) return;
	var dark = document.documentElement.getAttribute('data-onu-mode') !== 'light';
	btn.innerHTML = dark ? SUN_SVG : MOON_SVG;
}

return view.extend({
	render: function() {
		var form = document.querySelector('section > form');
		var btn = document.querySelector('section > button');
		var alerts = Array.from(document.querySelectorAll('section > .alert-message'));
		var hostname = document.body.getAttribute('data-hostname') || 'OpenONU';
		var board = document.body.getAttribute('data-board') || 'Optical Network Unit';

		var modeBtn = document.getElementById('onu-login-mode-toggle');
		syncLoginModeIcon(modeBtn);
		if (modeBtn) {
			modeBtn.addEventListener('click', function() {
				var cur = document.documentElement.getAttribute('data-onu-mode') === 'light' ? 'dark' : 'light';
				document.documentElement.setAttribute('data-onu-mode', cur);
				document.documentElement.setAttribute('data-darkmode', cur === 'dark' ? 'true' : 'false');
				try { localStorage.setItem('openonu-theme-mode', cur); } catch (e) {}
				syncLoginModeIcon(modeBtn);
			});
		}

		var cardBody = E('div', { 'class': 'onu-login-body' }, []);
		alerts.forEach(function(a) { cardBody.appendChild(a); });
		if (form) cardBody.appendChild(form);
		if (btn) cardBody.appendChild(btn);

		var card = E('div', { 'class': 'onu-login-card' }, [
			E('div', { 'class': 'onu-login-head' }, [
				E('img', { 'class': 'onu-login-logo', 'src': L.resource('../openonu/logo.svg'), 'alt': 'OpenONU' }),
				E('h1', { 'class': 'onu-login-title' }, hostname),
				E('p', { 'class': 'onu-login-sub' }, board)
			]),
			cardBody,
			E('div', { 'class': 'onu-login-foot' }, [
				E('span', { 'class': 'onu-live-dot' }),
				E('span', {}, 'OpenONU Control Center')
			])
		]);

		function doSubmit() {
			if (!form) return;
			cardBody.querySelectorAll('*').forEach(function(node) {
				node.style.display = 'none';
			});
			cardBody.appendChild(E('div', { 'class': 'spinning onu-login-spin' }, _('Logging in…')));
			form.submit();
		}

		if (form) {
			form.addEventListener('keydown', function(ev) {
				if (ev.key === 'Enter') {
					ev.preventDefault();
					doSubmit();
				}
			});
		}

		if (btn) {
			btn.addEventListener('click', doSubmit);
		}

		window.requestAnimationFrame(function() {
			var pw = document.querySelector('input[type="password"]');
			if (pw) pw.focus();
		});

		return card;
	},

	addFooter: function() {}
});
