include $(TOPDIR)/rules.mk

LUCI_TITLE:=OpenONU Theme
LUCI_DEPENDS:=+luci-base +ucode-mod-uci +ucode-mod-uloop
PKG_LICENSE:=Apache-2.0
PKG_VERSION:=1.0.0
PKG_RELEASE:=8

# Preserve modern CSS variables, 8-digit hex alpha colors, and backdrop-filter
LUCI_MINIFY_CSS:=0
LUCI_MINIFY_JS:=0

define Package/luci-theme-openonu/postrm
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || {
	uci -q delete luci.themes.OpenONU
	uci commit luci
}
endef

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
