import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import Layout, { RequireAuth, RequireSeller } from './components/Layout'
import { AuthProvider, ToastProvider } from './store'
import HomePage from './pages/HomePage'
import BrowsePage from './pages/BrowsePage'
import BookDetailPage from './pages/BookDetailPage'
import SellerPage from './pages/SellerPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import CartPage from './pages/CartPage'
import CheckoutPage from './pages/CheckoutPage'
import OrdersPage from './pages/OrdersPage'
import OrderDetailPage from './pages/OrderDetailPage'
import FavoritesPage from './pages/FavoritesPage'
import SellerCenterPage from './pages/SellerCenterPage'
import BookFormPage from './pages/BookFormPage'
import MessagesPage from './pages/MessagesPage'
import ProfilePage from './pages/ProfilePage'
import NotFoundPage from './pages/NotFoundPage'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [pathname])
  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <ScrollToTop />
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/books" element={<BrowsePage />} />
              <Route path="/books/:id" element={<BookDetailPage />} />
              <Route path="/sellers/:id" element={<SellerPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              <Route path="/cart" element={<RequireAuth><CartPage /></RequireAuth>} />
              <Route path="/checkout" element={<RequireAuth><CheckoutPage /></RequireAuth>} />
              <Route path="/orders" element={<RequireAuth><OrdersPage /></RequireAuth>} />
              <Route path="/orders/:id" element={<RequireAuth><OrderDetailPage /></RequireAuth>} />
              <Route path="/favorites" element={<RequireAuth><FavoritesPage /></RequireAuth>} />
              <Route path="/messages" element={<RequireAuth><MessagesPage /></RequireAuth>} />
              <Route path="/me" element={<RequireAuth><ProfilePage /></RequireAuth>} />
              <Route path="/sell" element={<RequireAuth><SellerCenterPage /></RequireAuth>} />
              <Route path="/sell/new" element={<RequireSeller><BookFormPage /></RequireSeller>} />
              <Route path="/sell/edit/:id" element={<RequireSeller><BookFormPage /></RequireSeller>} />

              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
