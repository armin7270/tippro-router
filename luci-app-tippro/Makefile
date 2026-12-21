include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-tippro
PKG_VERSION:=1.1.10
PKG_RELEASE:=1
PKG_LICENSE:=GPL-3.0
PKG_MAINTAINER:=TipsTopNetwork

LUCI_TITLE:=TipPro Router panel (TipsTopNetwork)
LUCI_DEPENDS:=+luci-base +rpcd +uci
LUCI_PKGARCH:=all

define Package/$(PKG_NAME)/conffiles
/etc/config/tippro
endef

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
$(eval $(call BuildPackage,luci-app-tippro))
