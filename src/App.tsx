import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import Home from './pages/Home';

const Setup = lazy(() => import('./pages/Setup'));
const Cards = lazy(() => import('./pages/Cards'));
const About = lazy(() => import('./pages/About'));
const Resources = lazy(() => import('./pages/Resources'));
const Board = lazy(() => import('./pages/Board'));
const Strategy = lazy(() => import('./pages/Strategy'));

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <Suspense fallback={<div className="h-dvh bg-bg" />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/setup" element={<Setup />} />
          <Route path="/cards" element={<Cards />} />
          <Route path="/resources" element={<Resources />} />
          <Route path="/board" element={<Board />} />
          <Route path="/strategy" element={<Strategy />} />
          <Route path="/about" element={<About />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
