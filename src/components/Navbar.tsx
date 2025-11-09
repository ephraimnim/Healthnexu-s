import { Link, useLocation } from "react-router-dom";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { Activity, Moon, Sun } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";
import { Button } from "@/components/ui/button";

export default function Navbar() {
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();

  const isActive = (path: string) => location.pathname === path;

  return (
    <nav className="sticky top-0 z-50 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 shadow-sm transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-2">
            <Activity className="w-8 h-8 text-teal-600" />
            <span className="text-xl font-bold text-gray-900 dark:text-white">
              Health <span className="text-teal-600">Nexus</span>
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-8">
            <Link
              to="/records"
              className={`text-sm font-medium transition-colors ${
                isActive("/records")
                  ? "text-teal-600"
                  : "text-gray-700 dark:text-gray-300 hover:text-teal-600"
              }`}
            >
              Records
            </Link>
            <Link
              to="/tracker"
              className={`text-sm font-medium transition-colors ${
                isActive("/tracker")
                  ? "text-teal-600"
                  : "text-gray-700 dark:text-gray-300 hover:text-teal-600"
              }`}
            >
              Tracker
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              className="rounded-full"
              aria-label="Toggle theme"
            >
              {theme === "light" ? (
                <Moon className="w-5 h-5" />
              ) : (
                <Sun className="w-5 h-5" />
              )}
            </Button>
            <ConnectButton showBalance={false} chainStatus="none" accountStatus="avatar" label="Sign In" />
          </div>
        </div>
      </div>
    </nav>
  );
}
