import { useState, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import Header from "../components/Header";
import Sidebar from "../components/SideBar";

const Layout = () => {
  const location = useLocation();
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const isAnyModalOpen = useSelector((state) => state.userInfo.isAnyModalOpen);

  // Close sidebar automatically when resizing across tablet/mobile (< 1024px) and desktop
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1024) {
        setIsMobileOpen(false);
      } else if (window.innerWidth >= 1024 && window.innerWidth < 1280) {
        setIsMinimized(true);
      } else {
        setIsMinimized(false);
      }
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const toggleSidebar = () => {
    if (window.innerWidth < 1024) {
      setIsMobileOpen((prev) => !prev);
    } else {
      setIsMinimized((prev) => !prev);
    }
  };

  const isChatPage = location.pathname.includes('/chats');

  return (
    <div className="flex h-screen h-dvh w-screen overflow-hidden bg-white font-sans text-[#1f2933] safe-area-shell">
      {/* Sidebar Area - Desktop (>= 1024px) */}
      {!isAnyModalOpen && (
        <div className="hidden lg:flex relative z-20 h-full bg-white">
          <Sidebar
            isMinimized={isMinimized}
            toggleSidebar={toggleSidebar}
            isMobile={false}
          />
        </div>
      )}

      {/* Tablet / Mobile Sidebar Overlay (< 1024px) */}
      {isMobileOpen && !isAnyModalOpen && (
        <div
          className="fixed inset-0 z-60 bg-black/50 lg:hidden transition-opacity"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Tablet / Mobile Sidebar Drawer (< 1024px) */}
      {!isAnyModalOpen && (
        <div className={`lg:hidden fixed inset-y-0 left-0 z-70 bg-white shadow-xl transition-transform duration-300 ${isMobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
          <Sidebar
            isMinimized={false}
            toggleSidebar={() => setIsMobileOpen(false)}
            isMobile={true}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-col flex-1 min-w-0 min-h-0 relative z-50 bg-white">
        {/* Header - Sticky top with border */}
        {!isAnyModalOpen && (
          <div className="sticky top-0 z-20 w-full border-b border-gray-200 bg-white/95">
            <Header isMinimized={isMinimized} toggleSidebar={toggleSidebar} isMobileOpen={isMobileOpen} />
          </div>
        )}

        <main className={`flex flex-col flex-1 w-full min-w-0 min-h-0 custom-scrollbar relative ${isAnyModalOpen ? 'p-0' : 'p-4 md:p-6'} ${isChatPage ? 'overflow-hidden' : 'overflow-y-auto overflow-x-hidden'}`}>
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;
