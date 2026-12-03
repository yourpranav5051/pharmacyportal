import { Routes, Route } from 'react-router-dom';

function HomePlaceholder() {
  return (
    <main className="app-shell">
      <h1>MedStock</h1>
      <p>Pharmacy batch and expiry tracking MVP — foundation ready.</p>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="*" element={<HomePlaceholder />} />
    </Routes>
  );
}
