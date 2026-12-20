import { Routes, Route } from "react-router-dom";
import HomePage from "./pages/HomePage.jsx";
import TripPage from "./pages/TripPage.jsx";
import SharePage from "./pages/SharePage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/trips/:id" element={<TripPage />} />
      <Route path="/share/:token" element={<SharePage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
