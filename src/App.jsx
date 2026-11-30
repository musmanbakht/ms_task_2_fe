import { BrowserRouter as Router, Route, Routes, Navigate } from "react-router-dom";
import "./App.css";
import DeleteModal from "./components/Modals/DeleteModal";
import Sidebar from "./components/Sidebar/Sidebar";
import Navbar from "./components/Navbar/Navbar";
import Dashboard from "./pages/Dashboard";
import Staff from "./pages/Staff";
import Patents from "./pages/Patents";
import LayoutWithSidebar from "./layouts/LayouWithSidebar";
import MapDashboard from "./pages/MapDashboard";
import Analysis from "./pages/Analysis";
import MapExport from "./pages/MapExport";
import SupervisedClassification from "./pages/SupervisedClassification";
import ChangeDetection from "./pages/ChangeDetection";
import EarthEngineConnect from "./pages/EarthEngineConnect";

function DefaultLanding() {
  const params = new URLSearchParams(window.location.search);
  if (!sessionStorage.getItem("default_page_seen") && !params.has("auth_status")) {
    sessionStorage.setItem("default_page_seen", "1");
    return <Navigate to="/supervised-classification" replace />;
  }
  return <MapDashboard />;
}
function App() {
  return (
    <Router>
      <Routes>
        {/* Direct route */}

        {/* Uncomment and organize routes under layout if needed */}
        <Route element={<LayoutWithSidebar />}>
          <Route path="/" element={<DefaultLanding />} />
          <Route path="/supervised-classification" element={<SupervisedClassification />} />
          <Route path="/map-export" element={<MapExport />} />
          <Route path="/analysis" element={<Analysis />} />
          <Route path="/change-detection" element={<ChangeDetection />} />
          <Route path="/publications" element={<Dashboard />} />
          <Route path="/staff" element={<Staff />} />
          <Route path="/patents" element={<Patents />} />
          <Route path="/earth-engine-auth" element={<EarthEngineConnect />} />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
