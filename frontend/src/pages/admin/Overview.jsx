import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  TrendingUp, Package, ShoppingBag, AlertTriangle,
  ArrowRight, Plus, Tag, Calendar, ExternalLink, CheckCircle2,
  IndianRupee, Image
} from 'lucide-react';
import useAdminStore from '../../store/useAdminStore';
import StatCard from '../../components/admin/StatCard';
import ChartCard from '../../components/admin/ChartCard';
import { formatINR, calcMargin } from '../../utils/adminUtils';

export default function Overview() {
  const navigate = useNavigate();
  const { darkMode, products, orders, appointments, settings } = useAdminStore();

  const ordersToShip = useMemo(
    () => orders.filter((o) => o.status === 'Processing'),
    [orders]
  );

  const todaysBookings = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return appointments.filter((appointment) => {
      if (appointment.status === 'Cancelled') return false;
      const date = new Date(appointment.date);
      if (Number.isNaN(date.getTime())) return false;
      date.setHours(0, 0, 0, 0);
      return date.getTime() === today.getTime();
    });
  }, [appointments]);

  const lowStockThreshold = settings.lowStockThreshold || 5;

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.status === 'Live' && (p.stock == null || p.stock <= lowStockThreshold)),
    [products, lowStockThreshold]
  );

  const todaysRevenue = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return orders.reduce((sum, order) => {
      if (order.status === 'Cancelled') return sum;
      const orderDate = new Date(order.createdAt || order.date || order.placedDate);
      if (Number.isNaN(orderDate.getTime())) return sum;
      orderDate.setHours(0, 0, 0, 0);
      if (orderDate.getTime() !== today.getTime()) return sum;
      return sum + (Number(order.total ?? order.totalAmount) || 0);
    }, 0);
  }, [orders]);

  const recentActivities = useMemo(() => [
    ...orders.slice(0, 5).map((order) => ({
      id: `order-${order.id}`,
      type: 'order',
      title: `Order ${order.orderId || order.id}`,
      subtitle: `${order.customer || 'Customer'} • ${formatINR(order.total ?? order.totalAmount ?? 0)}`,
      time: order.placedDate || order.date || '',
    })),
    ...appointments.slice(0, 5).map((appointment) => ({
      id: `appointment-${appointment.id}`,
      type: 'booking',
      title: `Appointment ${appointment.bookingId || appointment.id}`,
      subtitle: `${appointment.client || 'Customer'} • ${appointment.service || appointment.title || 'Salon service'}`,
      time: appointment.date || '',
    })),
  ].sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 6), [orders, appointments]);

  // Generate Today's To-Do list
  const todoItems = useMemo(() => {
    const list = [];

    if (ordersToShip.length > 0) {
      list.push({
        id: 'orders-ship',
        title: `${ordersToShip.length} order${ordersToShip.length > 1 ? 's' : ''} waiting to be shipped`,
        desc: 'Review and mark as Shipped once dispatched',
        icon: ShoppingBag,
        color: '#c4425e',
        actionText: 'View orders',
        onClick: () => navigate('/admin/orders?status=Processing'),
      });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const upcomingBookings = appointments.filter((appointment) => {
      const date = new Date(appointment.date);
      if (Number.isNaN(date.getTime()) || appointment.status === 'Cancelled') return false;
      date.setHours(0, 0, 0, 0);
      return date.getTime() === today.getTime() || date.getTime() === tomorrow.getTime();
    });
    if (upcomingBookings.length > 0) {
      list.push({
        id: 'bookings-near',
        title: `${upcomingBookings.length} salon booking${upcomingBookings.length > 1 ? 's' : ''} scheduled for today/tomorrow`,
        desc: 'Confirm specialists and preparation kits',
        icon: Calendar,
        color: '#b58a2a',
        actionText: 'View appointments',
        onClick: () => navigate('/admin/appointments'),
      });
    }

    const oosLive = products.filter((p) => p.status === 'Live' && (p.stock === 0 || p.stock == null));
    if (oosLive.length > 0) {
      list.push({
        id: 'oos-live',
        title: `${oosLive.length} product${oosLive.length > 1 ? 's' : ''} out of stock but marked Live`,
        desc: 'Restock immediately or move to Draft',
        icon: AlertTriangle,
        color: '#c4425e',
        actionText: 'View out of stock',
        onClick: () => navigate('/admin/products?filter=out_of_stock'),
      });
    }

    const lowStock = products.filter((p) => p.status === 'Live' && p.stock > 0 && p.stock <= lowStockThreshold);
    if (lowStock.length > 0) {
      list.push({
        id: 'low-stock',
        title: `${lowStock.length} product${lowStock.length > 1 ? 's' : ''} below low-stock threshold (≤ ${lowStockThreshold})`,
        desc: 'Reorder from suppliers',
        icon: Package,
        color: '#d9801a',
        actionText: 'Review stock',
        onClick: () => navigate('/admin/products?filter=low_stock'),
      });
    }

    const targetMargins = settings.targetMargins || { Jewellery: 18, Makeup: 45, Nails: 55, Candles: 60 };
    const belowMargin = products.filter((p) => {
      const margin = calcMargin(p.cost, p.price);
      const target = targetMargins[p.collection] || 25;
      return margin < target;
    });
    if (belowMargin.length > 0) {
      list.push({
        id: 'below-margin',
        title: `${belowMargin.length} products pricing below target collection margin`,
        desc: 'Review supplier costs or raise retail price',
        icon: TrendingUp,
        color: '#7a4fd1',
        actionText: 'Check margins',
        onClick: () => navigate('/admin/products?filter=below_margin'),
      });
    }

    return list;
  }, [ordersToShip, appointments, products, lowStockThreshold, settings, navigate]);

  return (
    <div className="space-y-6">
      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1
            className={`text-2xl sm:text-3xl font-bold tracking-tight ${
              darkMode ? 'text-white' : 'text-[#1e1519]'
            }`}
            style={{ fontFamily: '"Cormorant Garamond", serif' }}
          >
            Today's overview
          </h1>
          <p className={`text-xs sm:text-sm mt-0.5 ${darkMode ? 'text-stone-400' : 'text-stone-500'}`}>
            Daily orders, appointments, and stock alerts at a glance
          </p>
        </div>
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors self-start sm:self-auto ${
            darkMode
              ? 'border-white/10 text-stone-300 hover:bg-white/5'
              : 'border-[#e9e3dd] text-stone-700 bg-white hover:bg-stone-50 shadow-sm'
          }`}
        >
          <ExternalLink className="w-3.5 h-3.5" />
          View live store
        </a>
      </div>

      {/* ── Quick Actions Bar ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => navigate('/admin/products')}
          className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-90"
          style={{ background: 'linear-gradient(135deg, #d9b45b, #b58a2a)' }}
        >
          <Plus className="w-4 h-4" />
          Add Product
        </button>
        <button
          type="button"
          onClick={() => navigate('/admin/banners')}
          className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold border transition-colors ${
            darkMode
              ? 'bg-[#181416] border-white/10 text-stone-200 hover:border-[#b58a2a]'
              : 'bg-white border-[#e9e3dd] text-stone-800 hover:border-[#b58a2a] shadow-sm'
          }`}
        >
          <Image className="w-4 h-4 text-[#b58a2a]" />
          Add Banner
        </button>
        <button
          type="button"
          onClick={() => navigate('/admin/orders?status=Processing')}
          className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold border transition-colors ${
            darkMode
              ? 'bg-[#181416] border-white/10 text-stone-200 hover:border-[#b58a2a]'
              : 'bg-white border-[#e9e3dd] text-stone-800 hover:border-[#b58a2a] shadow-sm'
          }`}
        >
          <ShoppingBag className="w-4 h-4 text-[#c4425e]" />
          <span>Pending Orders</span>
          {ordersToShip.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">
              {ordersToShip.length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => navigate('/admin/appointments')}
          className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold border transition-colors ${
            darkMode
              ? 'bg-[#181416] border-white/10 text-stone-200 hover:border-[#b58a2a]'
              : 'bg-white border-[#e9e3dd] text-stone-800 hover:border-[#b58a2a] shadow-sm'
          }`}
        >
          <Calendar className="w-4 h-4 text-[#7a4fd1]" />
          <span>Today's Bookings</span>
          {todaysBookings.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-[#7a4fd1] text-white text-[10px] font-bold">
              {todaysBookings.length}
            </span>
          )}
        </button>
      </div>

      {/* ── 4 Daily Stat Cards ("Aaj ka Kaam") ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div onClick={() => navigate('/admin/orders?status=Processing')} className="cursor-pointer">
          <StatCard
            label="Pending Orders"
            value={ordersToShip.length}
            icon={ShoppingBag}
            iconBg="linear-gradient(135deg, #c4425e, #962a42)"
          />
        </div>
        <div onClick={() => navigate('/admin/appointments')} className="cursor-pointer">
          <StatCard
            label="Today's Appointments"
            value={todaysBookings.length}
            icon={Calendar}
            iconBg="linear-gradient(135deg, #7a4fd1, #5a34a8)"
          />
        </div>
        <div onClick={() => navigate('/admin/products?filter=low_stock')} className="cursor-pointer">
          <StatCard
            label="Low Stock Alerts"
            value={lowStockProducts.length}
            icon={AlertTriangle}
            iconBg="linear-gradient(135deg, #d9801a, #b0620c)"
          />
        </div>
        <div onClick={() => navigate('/admin/analytics')} className="cursor-pointer">
          <StatCard
            label="Today's Revenue"
            value={formatINR(todaysRevenue, { compact: false })}
            icon={IndianRupee}
            iconBg="linear-gradient(135deg, #d9b45b, #b58a2a)"
          />
        </div>
      </div>

      {/* ── Main 2-Column Section: Today's To-Do & Recent Activity ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <ChartCard
            title="Today's to-do"
            subtitle={`${todoItems.length} task${todoItems.length === 1 ? '' : 's'} needing your attention`}
            action={
              <span className="text-xs px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-medium">
                Auto-updated
              </span>
            }
          >
            <div className="space-y-2.5">
              {todoItems.length === 0 ? (
                <div className="text-center py-8 text-stone-400 text-sm">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                  All caught up! No urgent tasks right now.
                </div>
              ) : (
                todoItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={item.onClick}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start gap-3.5 group hover:border-[#b58a2a] focus:outline-none focus:ring-2 focus:ring-[#b58a2a] ${
                        darkMode
                          ? 'bg-[#121010] border-white/5 hover:bg-white/[0.03]'
                          : 'bg-[#faf9f7] border-stone-200/70 hover:bg-white'
                      }`}
                    >
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
                        style={{
                          backgroundColor: `${item.color}18`,
                          color: item.color,
                        }}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h4
                            className={`text-xs sm:text-sm font-semibold truncate ${
                              darkMode ? 'text-white' : 'text-stone-900'
                            }`}
                          >
                            {item.title}
                          </h4>
                          <span
                            className="text-[11px] font-medium flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                            style={{ color: item.color }}
                          >
                            {item.actionText}
                            <ArrowRight className="w-3 h-3" />
                          </span>
                        </div>
                        <p className={`text-xs mt-0.5 ${darkMode ? 'text-stone-400' : 'text-stone-500'}`}>
                          {item.desc}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </ChartCard>
        </div>

        <div className="lg:col-span-5">
          <ChartCard
            title="Recent activity"
            subtitle="Latest orders and salon bookings"
          >
            <div className="space-y-3.5">
              {recentActivities.length === 0 ? (
                <p className="text-xs text-stone-400">No recent orders or appointments yet.</p>
              ) : recentActivities.map((act) => (
                <div key={act.id} className="flex items-start gap-3 text-xs">
                  <div
                    className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0"
                    style={{
                      backgroundColor: act.type === 'order' ? '#1d8f6a' : '#7a4fd1',
                    }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className={`font-medium ${darkMode ? 'text-stone-200' : 'text-stone-800'}`}>
                      {act.title}
                    </p>
                    <p className={`text-[11px] truncate ${darkMode ? 'text-stone-400' : 'text-stone-500'}`}>
                      {act.subtitle}
                    </p>
                  </div>
                  <span className="text-[10px] text-stone-400 whitespace-nowrap">
                    {act.time}
                  </span>
                </div>
              ))}
            </div>
          </ChartCard>
        </div>
      </div>
    </div>
  );
}
