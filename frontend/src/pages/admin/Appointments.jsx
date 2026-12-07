import React, { useState, useMemo } from 'react';
import {
  Calendar as CalendarIcon, Clock, Plus, Trash2, Edit3, User,
  Phone, MapPin, Sparkles, CheckCircle2, AlertCircle
} from 'lucide-react';
import useAdminStore from '../../store/useAdminStore';
import DataTable from '../../components/admin/DataTable';
import Modal from '../../components/admin/Modal';
import StatusPill from '../../components/admin/StatusPill';
import { formatINR } from '../../utils/adminUtils';
import { useServices } from '../../context/ServiceContext';

export default function Appointments() {
  const { services: liveServices, artists: liveArtists } = useServices();
  const services = (liveServices || []).map(service => ({
    id: service.id || service._id,
    name: service.name,
    price: Number(service.price) || 0,
    duration: Number(service.durationMinutes || service.duration) || 60,
  }));
  const artists = (liveArtists || []).map(artist => artist.name).filter(Boolean);
  const defaultService = services[0];
  const defaultArtist = artists[0] || '';
  const {
    darkMode,
    appointments,
    addAppointment,
    updateAppointment,
    deleteAppointment,
    addToast,
  } = useAdminStore();

  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState(null);
  const [formData, setFormData] = useState({
    client: '',
    phone: '',
    service: defaultService?.name || '',
    price: defaultService?.price || 0,
    date: new Date().toISOString().split('T')[0],
    time: '12:00',
    duration: defaultService?.duration || 60,
    artist: defaultArtist,
    location: 'At salon – Bandra flagship',
    notes: '',
    status: 'Confirmed',
  });
  const [errors, setErrors] = useState({});

  const filteredAppointments = useMemo(() => {
    if (statusFilter === 'All') return appointments;
    return appointments.filter(a => a.status === statusFilter);
  }, [appointments, statusFilter]);

  // When service changes in modal, auto-fill price and duration
  const handleServiceChange = (serviceName) => {
    const s = services.find(srv => srv.name === serviceName);
    if (s) {
      setFormData(prev => ({
        ...prev,
        service: s.name,
        price: s.price,
        duration: s.duration,
      }));
    } else {
      setFormData(prev => ({ ...prev, service: serviceName }));
    }
  };

  const handleStatusChange = async (id, newStatus) => {
    const updated = await updateAppointment(id, { status: newStatus });
    if (updated) addToast({ type: 'success', message: `Booking ${id} set to ${newStatus}` });
  };

  const handleDeleteWithUndo = async (apt) => {
    const deleted = await deleteAppointment(apt.id);
    if (!deleted) return;
    addToast({
      type: 'info',
      message: `Deleted booking for ${apt.client}`,
      duration: 8000,
      undoAction: async () => {
        const restored = await addAppointment(apt);
        if (restored) addToast({ type: 'success', message: `Restored booking for ${apt.client}` });
      },
    });
  };

  const handleSaveBooking = async (e) => {
    e.preventDefault();
    const newErrors = {};
    if (!formData.client.trim()) newErrors.client = 'Client name is required';
    if (!formData.phone.trim()) newErrors.phone = 'Phone number is required';
    if (!formData.date) newErrors.date = 'Date is required';
    if (!formData.time) newErrors.time = 'Choose an appointment time';
    if (!Number.isInteger(Number(formData.duration)) || Number(formData.duration) <= 0) {
      newErrors.duration = 'Duration must be a positive number of minutes';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const payload = {
      ...formData,
      price: parseFloat(formData.price) || 0,
      duration: parseInt(formData.duration, 10) || 60,
    };
    const saved = editingAppointment
      ? await updateAppointment(editingAppointment.id, payload)
      : await addAppointment(payload);
    if (!saved) return;

    addToast({
      type: 'success',
      message: editingAppointment
        ? `Updated appointment for ${formData.client}`
        : `Booked appointment for ${formData.client}`,
    });
    setModalOpen(false);
    setEditingAppointment(null);
  };

  const openEditAppointment = (appointment) => {
    const time = appointment.time || appointment.timeSlot || '12:00';
    const timeMatch = time.match(/^(1[0-2]|0?[1-9]):([0-5]\d)\s*(AM|PM)$/i);
    let timeInput = time;
    if (timeMatch) {
      let hours = Number(timeMatch[1]) % 12;
      if (timeMatch[3].toUpperCase() === 'PM') hours += 12;
      timeInput = `${String(hours).padStart(2, '0')}:${timeMatch[2]}`;
    }
    setEditingAppointment(appointment);
    setFormData({
      client: appointment.client || '',
      phone: appointment.phone || '',
      service: appointment.service || defaultService?.name || '',
      price: appointment.price || 0,
      date: String(appointment.date || new Date().toISOString()).slice(0, 10),
      time: timeInput,
      duration: appointment.duration || defaultService?.duration || 60,
      artist: appointment.artist || defaultArtist,
      location: appointment.location || appointment.locationDetails || 'At salon',
      notes: appointment.notes || '',
      status: appointment.status || 'Confirmed'
    });
    setErrors({});
    setModalOpen(true);
  };

  const columns = [
    {
      key: 'client',
      header: 'Client & Phone',
      sortable: true,
      render: (val, row) => (
        <div>
          <span className="font-semibold block text-stone-900 dark:text-white">
            {val}
          </span>
          <span className="text-[11px] text-stone-400 block font-mono">
            {row.phone}
          </span>
        </div>
      ),
    },
    {
      key: 'service',
      header: 'Service requested',
      sortable: true,
      render: (val, row) => (
        <div>
          <span className="font-medium text-xs block text-[#1e1519] dark:text-stone-200">
            {val}
          </span>
          <span className="text-[11px] text-stone-400 block">
            Specialist: {row.artist || 'Unassigned'} • {row.duration} mins
          </span>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Date & Time',
      sortable: true,
      render: (val, row) => (
        <div>
          <span className="font-semibold text-xs block">
            {val}
          </span>
          <span className="text-[11px] text-stone-400 block">
            {row.time}
          </span>
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Service fee',
      sortable: true,
      render: (val) => (
        <span className="font-serif font-bold text-sm text-[#b58a2a]">
          {formatINR(val, { compact: false })}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Booking status',
      sortable: true,
      render: (val, row) => (
        <div className="flex items-center gap-2">
          <StatusPill status={val} size="xs" />
          <select
            value={val}
            onChange={(e) => handleStatusChange(row.id, e.target.value)}
            className={`text-[11px] font-medium py-1 px-2 rounded-lg border focus:outline-none focus:ring-1 focus:ring-[#b58a2a] cursor-pointer ${
              darkMode
                ? 'bg-[#181416] border-white/10 text-stone-300'
                : 'bg-stone-50 border-stone-200 text-stone-700'
            }`}
          >
            <option value="Confirmed">Confirmed</option>
            <option value="Pending">Pending</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (_, row) => (
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={`Edit booking for ${row.client}`}
            onClick={() => openEditAppointment(row)}
            className="rounded-lg p-1.5 text-stone-400 transition-colors hover:bg-stone-100 hover:text-[#b58a2a] dark:hover:bg-white/5"
          >
            <Edit3 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label={`Delete booking for ${row.client}`}
            onClick={() => handleDeleteWithUndo(row)}
            className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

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
            Salon & bridal appointments
          </h1>
          <p className={`text-xs sm:text-sm mt-0.5 ${darkMode ? 'text-stone-400' : 'text-stone-500'}`}>
            Manage luxury salon schedules, bridal suites, and master stylists
          </p>
        </div>
        <button
          onClick={() => {
            setEditingAppointment(null);
            setFormData({
              client: '',
              phone: '',
              service: defaultService?.name || '',
              price: defaultService?.price || 0,
              date: new Date().toISOString().split('T')[0],
              time: '12:00',
              duration: defaultService?.duration || 60,
              artist: defaultArtist,
              location: 'At salon – Bandra flagship',
              notes: '',
              status: 'Confirmed',
            });
            setErrors({});
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-90 self-start sm:self-auto"
          style={{ background: 'linear-gradient(135deg, #d9b45b, #b58a2a)' }}
        >
          <Plus className="w-4 h-4" />
          Add appointment
        </button>
      </div>

      {/* ── Status Filter Pills ── */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {['All', 'Confirmed', 'Pending', 'Completed', 'Cancelled'].map(st => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all border ${
              statusFilter === st
                ? 'bg-[#1e1519] text-white border-[#1e1519] dark:bg-amber-600 dark:border-amber-600 shadow-sm'
                : darkMode
                ? 'bg-[#181416] border-white/10 text-stone-400 hover:text-white'
                : 'bg-white border-[#e9e3dd] text-stone-600 hover:text-stone-900 shadow-sm'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* ── Appointments Table ── */}
      <DataTable
        columns={columns}
        data={filteredAppointments}
        keyField="id"
        searchPlaceholder="Search client name, phone, or service..."
        searchKeys={['client', 'phone', 'service', 'artist']}
        pageSize={10}
        emptyMessage="No salon appointments found for this status."
      />

      {/* ── Add Booking Modal ── */}
      <Modal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditingAppointment(null); }}
        title={editingAppointment ? 'Update appointment schedule' : 'Schedule salon appointment'}
        subtitle="Manage service, date, time and stylist while checking availability conflicts."
      >
        <form onSubmit={handleSaveBooking} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1 text-stone-700 dark:text-stone-300">
                Client name *
              </label>
              <input
                type="text"
                value={formData.client}
                onChange={(e) => setFormData(p => ({ ...p, client: e.target.value }))}
                placeholder="e.g. Radhika Roy"
                className={`w-full px-3.5 py-2 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-[#b58a2a] ${
                  darkMode ? 'bg-[#121010] border-white/10 text-white' : 'bg-white border-stone-200'
                }`}
              />
              {errors.client && <p className="text-[11px] text-rose-500 mt-1">{errors.client}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1 text-stone-700 dark:text-stone-300">
                Contact number *
              </label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData(p => ({ ...p, phone: e.target.value }))}
                placeholder="+91 98765 43210"
                className={`w-full px-3.5 py-2 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-[#b58a2a] ${
                  darkMode ? 'bg-[#121010] border-white/10 text-white' : 'bg-white border-stone-200'
                }`}
              />
              {errors.phone && <p className="text-[11px] text-rose-500 mt-1">{errors.phone}</p>}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-stone-700 dark:text-stone-300">
              Select service (Auto-fills price)
            </label>
            <select
              value={formData.service}
              onChange={(e) => handleServiceChange(e.target.value)}
              className={`w-full px-3.5 py-2 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-[#b58a2a] ${
                darkMode ? 'bg-[#121010] border-white/10 text-white' : 'bg-white border-stone-200'
              }`}
            >
              {!services.some((serviceOption) => serviceOption.name === formData.service) && (
                <option value={formData.service}>{formData.service}</option>
              )}
              {services.map(s => (
                <option key={s.id} value={s.name}>
                  {s.name} — ₹{s.price.toLocaleString('en-IN')} ({s.duration} mins)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1 text-stone-700 dark:text-stone-300">
                Fee (₹)
              </label>
              <input
                type="number"
                value={formData.price}
                onChange={(e) => setFormData(p => ({ ...p, price: e.target.value }))}
                className={`w-full px-3.5 py-2 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-[#b58a2a] ${
                  darkMode ? 'bg-[#121010] border-white/10 text-white' : 'bg-white border-stone-200'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-stone-700 dark:text-stone-300">
                Date *
              </label>
              <input
                type="date"
                value={formData.date}
                onChange={(e) => setFormData(p => ({ ...p, date: e.target.value }))}
                className={`w-full px-3.5 py-2 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-[#b58a2a] ${
                  darkMode ? 'bg-[#121010] border-white/10 text-white' : 'bg-white border-stone-200'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-stone-700 dark:text-stone-300">
                Time slot
              </label>
              <input
                type="time"
                value={formData.time}
                onChange={(e) => setFormData(p => ({ ...p, time: e.target.value }))}
                className={`w-full px-3.5 py-2 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-[#b58a2a] ${
                  darkMode ? 'bg-[#121010] border-white/10 text-white' : 'bg-white border-stone-200'
                }`}
              />
              {errors.time && <p className="text-[11px] text-rose-500 mt-1">{errors.time}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1 text-stone-700 dark:text-stone-300">
                Assigned lead stylist
              </label>
              <select
                value={formData.artist}
                onChange={(e) => setFormData(p => ({ ...p, artist: e.target.value }))}
                className={`w-full px-3.5 py-2 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-[#b58a2a] ${
                  darkMode ? 'bg-[#121010] border-white/10 text-white' : 'bg-white border-stone-200'
                }`}
              >
                {artists.map(a => (
                  <option key={a} value={a}>{a}</option>
                ))}
                {!artists.includes(formData.artist) && <option value={formData.artist}>{formData.artist}</option>}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-stone-700 dark:text-stone-300">
                Duration (minutes)
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={formData.duration}
                onChange={(e) => setFormData(p => ({ ...p, duration: e.target.value }))}
                className={`w-full px-3.5 py-2 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-[#b58a2a] ${
                  darkMode ? 'bg-[#121010] border-white/10 text-white' : 'bg-white border-stone-200'
                }`}
              />
              {errors.duration && <p className="text-[11px] text-rose-500 mt-1">{errors.duration}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-stone-700 dark:text-stone-300">
                Location
              </label>
              <input
                type="text"
                value={formData.location}
                onChange={(e) => setFormData(p => ({ ...p, location: e.target.value }))}
                placeholder="At salon or Client home address"
                className={`w-full px-3.5 py-2 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-[#b58a2a] ${
                  darkMode ? 'bg-[#121010] border-white/10 text-white' : 'bg-white border-stone-200'
                }`}
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-inherit">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-stone-300 dark:border-white/10"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-xs font-semibold text-white shadow-sm hover:opacity-90 transition-opacity"
              style={{ background: 'linear-gradient(135deg, #d9b45b, #b58a2a)' }}
            >
              {editingAppointment ? 'Save schedule' : 'Confirm booking'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
