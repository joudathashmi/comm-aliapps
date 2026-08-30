import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Home, Star, Archive, Settings, ChevronLeft, ChevronRight, BarChart3, Calculator, CheckSquare, FileText, Calendar, User } from "lucide-react";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { useLanguage } from "@/lib/i18n/LanguageContext";

// Navigation stack manager
const useNavigationStack = () => {
  const [stacks, setStacks] = React.useState({
    main: [],
    favorites: [],
    archive: [],
    settings: [],
  });

  const pushToStack = (tab, page) => {
    setStacks(prev => ({
      ...prev,
      [tab]: [...prev[tab], page]
    }));
  };

  const popFromStack = (tab) => {
    setStacks(prev => ({
      ...prev,
      [tab]: prev[tab].slice(0, -1)
    }));
    return stacks[tab][stacks[tab].length - 1];
  };

  const clearStack = (tab) => {
    setStacks(prev => ({
      ...prev,
      [tab]: []
    }));
  };

  const getCurrentPage = (tab) => {
    return stacks[tab][stacks[tab].length - 1];
  };

  return { stacks, pushToStack, popFromStack, clearStack, getCurrentPage };
};

export default function MobileTabBar({ 
  activeTab,
  onTabChange,
  activeSystem,
  onSystemChange,
  systemsMenuItems = [],
  approvalsSystemItems = [],
  tasksSystemItems = [],
  templatesSystemItems = [],
  cardWalletSystemItems = [],
  signaturesSystemItems = [],
  settingsNavigationItems = [],
  favorites = [],
  canAccessSettings = false,
  onRemoveFromFavorites,
  pendingApprovalsCount = 0,
  assignedTasksCount = 0
}) {
  const location = useLocation();
  const { t, dir, isRTL } = useLanguage();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [selectedTab, setSelectedTab] = React.useState(null);
  const [drawerActiveSystem, setDrawerActiveSystem] = React.useState(null);
  const BackChevron = isRTL ? ChevronLeft : ChevronRight;

  const tabs = [
    {
      titleKey: "nav.main",
      value: "main",
      icon: Home,
    },
    {
      titleKey: "nav.favorites",
      value: "favorites",
      icon: Star,
    },
    {
      titleKey: "nav.archive",
      value: "archive",
      icon: Archive,
    },
    {
      titleKey: "nav.settings",
      value: "settings",
      icon: Settings,
    },
  ];

  const { stacks, pushToStack, popFromStack, clearStack, getCurrentPage } = useNavigationStack();
  const navigate = useNavigate();

  // Handle Android back button
  React.useEffect(() => {
    const handlePopState = () => {
      const currentTab = selectedTab || 'main';
      const stackPage = getCurrentPage(currentTab);
      
      if (stackPage) {
        // Navigate back in the stack
        popFromStack(currentTab);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [selectedTab, stacks]);

  const handleTabClick = (tabValue) => {
    // Clear stack when switching tabs
    if (selectedTab !== tabValue) {
      clearStack(tabValue);
    }
    
    setSelectedTab(tabValue);
    setDrawerActiveSystem(null);
    setDrawerOpen(true);
    onTabChange(tabValue);
  };

  const handleSystemClick = (systemKey) => {
    setDrawerActiveSystem(systemKey);
    onSystemChange(systemKey);
    
    // Push to navigation stack
    if (selectedTab) {
      pushToStack(selectedTab, { type: 'system', key: systemKey });
    }
  };

  const handleBackToMain = () => {
    setDrawerActiveSystem(null);
    onSystemChange(null);
    
    // Pop from navigation stack
    if (selectedTab) {
      popFromStack(selectedTab);
    }
  };

  const getDrawerContent = () => {
    if (selectedTab === "main") {
      if (drawerActiveSystem === "approvals") {
        return {
          title: t("nav.approvals_system"),
          showBack: true,
          items: approvalsSystemItems.filter(item => item.show).map(item => ({
            ...item,
            title: item.titleKey ? t(item.titleKey) : item.title,
            badge: item.url === createPageUrl("Requests") ? pendingApprovalsCount : 0
          }))
        };
      } else if (drawerActiveSystem === "tasks") {
        return {
          title: t("nav.tasks_system"),
          showBack: true,
          items: tasksSystemItems.filter(item => item.show).map(item => ({
            ...item,
            title: item.titleKey ? t(item.titleKey) : item.title,
            badge: item.url === createPageUrl("TasksList") ? assignedTasksCount : 0
          }))
        };
      } else if (drawerActiveSystem === "templates") {
        return {
          title: t("nav.templates_system"),
          showBack: true,
          items: templatesSystemItems.filter(item => item.show).map(item => ({
            ...item,
            title: item.titleKey ? t(item.titleKey) : item.title,
          }))
        };
      } else if (drawerActiveSystem === "card_wallet") {
        return {
          title: t("nav.card_wallet"),
          showBack: true,
          items: cardWalletSystemItems.filter(item => item.show).map(item => ({
            ...item,
            title: item.titleKey ? t(item.titleKey) : item.title,
          }))
        };
      } else if (drawerActiveSystem === "signatures") {
        return {
          title: t("nav.signatures_system"),
          showBack: true,
          items: signaturesSystemItems.filter(item => item.show).map(item => ({
            ...item,
            title: item.titleKey ? t(item.titleKey) : item.title,
          })),
        };
      } else {
        return {
          title: t("nav.main"),
          showBack: false,
          items: systemsMenuItems.filter(item => item.show).map(item => ({
            ...item,
            title: item.titleKey ? t(item.titleKey) : item.title,
          }))
        };
      }
    } else if (selectedTab === "favorites") {
      return {
        title: t("nav.favorites"),
        showBack: false,
        items: favorites.map(fav => ({
          title: fav.titleKey ? t(fav.titleKey) : fav.title,
          url: fav.url,
          icon: fav.icon === "FileText" ? FileText : fav.icon === "CheckSquare" ? CheckSquare : Star,
          show: true
        }))
      };
    } else if (selectedTab === "archive") {
      return {
        title: t("nav.archive"),
        showBack: false,
        items: []
      };
    } else if (selectedTab === "settings") {
      return {
        title: t("nav.settings"),
        showBack: false,
        items: settingsNavigationItems.filter(item => item.show).map(item => ({
          ...item,
          title: item.titleKey ? t(item.titleKey) : item.title,
        }))
      };
    }
    return { title: "", showBack: false, items: [] };
  };

  const drawerContent = getDrawerContent();

  return (
    <>
      <div 
        className="lg:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 shadow-lg z-50 flex flex-col"
      >
        <div className="flex justify-around items-center" style={{ height: '60px' }} dir={dir}>
          {tabs.map((tab) => {
            const isActive = activeTab === tab.value;
            const Icon = tab.icon;
            
            return (
              <button
                key={tab.value}
                onClick={() => handleTabClick(tab.value)}
                className="flex flex-col items-center justify-center flex-1 h-full relative select-none touch-manipulation min-h-[44px] tab-bar-item"
              >
                <Icon 
                  className={`w-6 h-6 transition-colors ${isActive ? 'primary-text' : 'text-gray-400 dark:text-gray-500'}`}
                  style={isActive ? { color: 'var(--primary-color)' } : {}}
                />
                <span 
                  className={`text-xs mt-1 transition-colors ${isActive ? 'font-semibold' : 'text-gray-500 dark:text-gray-400'}`}
                  style={isActive ? { color: 'var(--primary-color)' } : {}}
                >
                  {t(tab.titleKey)}
                </span>
              </button>
            );
          })}
        </div>
        {/* Safe area spacer for home indicator */}
        <div style={{ height: 'env(safe-area-inset-bottom, 0px)', minHeight: '0px' }} />
      </div>

      <Drawer open={drawerOpen} onOpenChange={(open) => {
        setDrawerOpen(open);
        if (!open) {
          setDrawerActiveSystem(null);
        }
      }}>
        <DrawerContent dir={dir}>
          <DrawerHeader className={`${isRTL ? 'text-right' : 'text-left'} border-b`}>
            <div className="flex items-center gap-2">
              {drawerContent.showBack && (
                <button
                  onClick={handleBackToMain}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors select-none touch-manipulation"
                >
                  <BackChevron className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                </button>
              )}
              <DrawerTitle className="flex-1">{drawerContent.title}</DrawerTitle>
            </div>
          </DrawerHeader>
          <div className="px-4 pb-8 max-h-[60vh] overflow-y-auto">
            {drawerContent.items.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                {selectedTab === "archive" ? "لا توجد عناصر مؤرشفة" : "لا توجد عناصر"}
              </div>
            ) : (
              <div className="space-y-2 py-4">
                {drawerContent.items.map((item) => {
                  let isActive = location.pathname === item.url || location.pathname.startsWith(item.url?.split('?')[0] || '');
                  if (item.tabKey) {
                    const tp = new URLSearchParams(location.search).get('tab');
                    isActive = location.pathname.includes('/CardWallet') && tp === item.tabKey;
                  }
                  const Icon = item.icon;
                  
                  if (item.isSystem) {
                    // System navigation item - don't close drawer, just navigate
                    return (
                      <button
                        key={item.title}
                        onClick={() => handleSystemClick(item.systemKey)}
                        className="w-full flex items-center justify-between p-4 rounded-lg hover:bg-teal-50 dark:hover:bg-teal-900/30 transition-colors min-h-[44px]"
                        style={{ fontSize: '14px' }}
                      >
                        <div className="flex items-center gap-3">
                          <Icon className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                          <span className="font-medium text-gray-700 dark:text-gray-300">{item.title}</span>
                        </div>
                        <ChevronLeft className="w-5 h-5 text-gray-400" />
                      </button>
                    );
                  } else {
                    // Regular link item - close drawer on click
                    return (
                      <Link
                        key={item.title}
                        to={item.url}
                        onClick={() => setDrawerOpen(false)}
                        className={`w-full flex items-center justify-between p-4 rounded-lg transition-colors min-h-[44px] ${
                          isActive 
                            ? 'bg-teal-50 dark:bg-teal-900/30 border-r-4' 
                            : 'hover:bg-gray-50 dark:hover:bg-gray-700'
                        }`}
                        style={isActive ? { borderColor: 'var(--primary-color)', fontSize: '14px' } : { fontSize: '14px' }}
                      >
                        <div className="flex items-center gap-3 flex-1">
                          <Icon 
                            className={`w-5 h-5 ${isActive ? 'primary-text' : 'text-teal-600 dark:text-teal-400'}`}
                            style={isActive ? { color: 'var(--primary-color)' } : {}}
                          />
                          <span className={`font-medium ${isActive ? 'primary-text' : 'text-gray-700 dark:text-gray-300'}`}>
                            {item.title}
                          </span>
                        </div>
                        {item.badge > 0 && (
                          <span className="bg-red-500 text-white text-xs px-2 py-1 rounded-full min-w-[20px] text-center">
                            {item.badge}
                          </span>
                        )}
                        <ChevronLeft className="w-5 h-5 text-gray-400" />
                      </Link>
                    );
                  }
                })}
              </div>
            )}
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}