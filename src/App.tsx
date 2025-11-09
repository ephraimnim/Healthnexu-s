import { Routes, Route } from "react-router-dom";
import { Toaster } from "./components/ui/toaster";
import Index from "./pages/Index";
import Records from "./pages/Records";
import Tracker from "./pages/Tracker";

function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Index />} />
        <Route path="/records" element={<Records />} />
        <Route path="/tracker" element={<Tracker />} />
      </Routes>
      <Toaster />
    </>
  );
}

export default App;
