import { Route, Switch } from 'wouter'
import Navbar from './components/Navbar.jsx'
import FlashMessage from './components/FlashMessage.jsx'
import CraftIdeasPage from './pages/CraftIdeasPage.jsx'
import PlannerPage from './pages/PlannerPage.jsx'
import CartPage from './pages/CartPage.jsx'
import OrdersPage from './pages/OrdersPage.jsx'
import CustomerChat from './components/CustomerChat.jsx'

export default function App() {
  return <>
    <Navbar />
    <FlashMessage />
    <main className="page-shell">
      <Switch>
        <Route path="/" component={CraftIdeasPage} />
        <Route path="/planner" component={PlannerPage} />
        <Route path="/cart" component={CartPage} />
        <Route path="/orders" component={OrdersPage} />
        <Route><div className="container py-5"><h1>Page not found</h1><p>Use the navigation to return to CraftMate.</p></div></Route>
      </Switch>
    </main>
    <footer className="site-footer">CraftMate <span>·</span> Small ideas, made by hand.</footer>
    <CustomerChat />
  </>
}
