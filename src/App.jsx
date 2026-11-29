import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Home from "./pages/Home";
import Activity from "./pages/Activity";
import Alerts from "./pages/Alerts";
import DoseCalc from "./pages/DoseCalc";
import Messages from "./pages/Messages";
import More from "./pages/More";
import Orders from "./pages/Orders";
import PatientDetail from "./pages/PatientDetail";
import PatientHome from "./pages/PatientHome";
import PatientView from "./pages/PatientView";
import Patients from "./pages/Patients";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/home" element={<Home />} />
        <Route path="/activity" element={<Activity />} />
        <Route path="/alerts" element={<Alerts />} />
        <Route path="/dose-calc" element={<DoseCalc />} />
        <Route path="/messages" element={<Messages />} />
        <Route path="/more" element={<More />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/patients" element={<Patients />} />
        <Route path="/patients/:id" element={<PatientDetail />} />
        <Route path="/patient/:id" element={<PatientDetail />} />
        <Route path="/patient-home" element={<PatientHome />} />
        <Route path="/patient-view" element={<PatientView />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
