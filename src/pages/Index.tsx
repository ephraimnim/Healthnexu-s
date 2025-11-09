import { Link } from "react-router-dom";
import { Shield, Activity, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Navbar from "@/components/Navbar";

export default function Index() {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-900 transition-colors">
      <Navbar />

      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-teal-50 to-white dark:from-gray-800 dark:to-gray-900 py-20 px-4 sm:px-6 lg:px-8 transition-colors">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-3xl mx-auto">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900 dark:text-white mb-6">
              Your Digital Health Companion.{" "}
              <span className="text-teal-600">Simple. Secure.</span>
            </h1>
            <p className="text-lg sm:text-xl text-gray-600 dark:text-gray-300 mb-8 leading-relaxed">
              Manage your medical records and track your wellness journey with ease.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to="/records">
                <Button size="lg" className="bg-teal-600 hover:bg-teal-700 text-white px-8 py-6 text-lg rounded-xl">
                  Access My Records
                </Button>
              </Link>
              <Link to="/tracker">
                <Button size="lg" variant="outline" className="border-teal-600 text-teal-600 hover:bg-teal-50 dark:hover:bg-gray-800 px-8 py-6 text-lg rounded-xl">
                  Track My Health
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white dark:bg-gray-900 transition-colors">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-4">
              Simple Health Management
            </h2>
            <p className="text-lg text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
              Everything you need to manage your health data in one place
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            <Card className="border-2 border-gray-100 dark:border-gray-800 hover:border-teal-200 dark:hover:border-teal-600 transition-all rounded-2xl shadow-sm hover:shadow-md">
              <CardContent className="p-8">
                <div className="w-14 h-14 bg-teal-100 dark:bg-teal-900 rounded-xl flex items-center justify-center mb-6">
                  <Shield className="w-7 h-7 text-teal-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-3">Medical Records</h3>
                <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                  Upload and store your medical records securely. Access them anytime, anywhere.
                </p>
              </CardContent>
            </Card>

            <Card className="border-2 border-gray-100 dark:border-gray-800 hover:border-teal-200 dark:hover:border-teal-600 transition-all rounded-2xl shadow-sm hover:shadow-md">
              <CardContent className="p-8">
                <div className="w-14 h-14 bg-teal-100 dark:bg-teal-900 rounded-xl flex items-center justify-center mb-6">
                  <Heart className="w-7 h-7 text-teal-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-3">Health Tracker</h3>
                <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                  Monitor your wellness with motion sensors and manual logging for comprehensive health insights.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 dark:bg-black text-white py-12 px-4 sm:px-6 lg:px-8 transition-colors">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-2">
              <Activity className="w-6 h-6 text-teal-400" />
              <span className="text-lg font-bold">
                Health <span className="text-teal-400">Nexus</span>
              </span>
            </div>
            <div className="text-sm text-gray-400">
              © 2025 Health Nexus
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
