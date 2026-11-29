import { useEffect, useState } from 'react';
import { trendApi, getAuthToken, extractArray } from '../api/trendApi';

export const PENDING_ACCEPT_WINDOW_SECONDS = 180; // 3 minutes

export function getPendingRemainingSeconds(
  createdAt?: number,
  nowMs: number = Date.now(),
  fallbackSeconds: number = 179
): number {
  if (!createdAt || !Number.isFinite(createdAt)) return fallbackSeconds;
  const elapsedSec = Math.max(0, Math.floor((nowMs - createdAt) / 1000));
  return Math.max(0, PENDING_ACCEPT_WINDOW_SECONDS - elapsedSec);
}

export function formatCountdownSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function formatPendingCountdown(
  createdAt?: number,
  nowMs: number = Date.now(),
  fallbackSeconds: number = 179
): string {
  return formatCountdownSeconds(getPendingRemainingSeconds(createdAt, nowMs, fallbackSeconds));
}

export function formatElapsedFromTimestamp(isoOrMs?: string | number | null): string {
  if (!isoOrMs) return '0:00:00';
  const ts = typeof isoOrMs === 'number' ? isoOrMs : new Date(isoOrMs).getTime();
  if (!Number.isFinite(ts)) return '0:00:00';
  const totalSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
const FULL_MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatBookingFullDate(raw?: string | null): string {
  if (!raw) {
    const now = new Date();
    return `${now.getDate()} ${FULL_MONTH_NAMES[now.getMonth()]}, ${now.getFullYear()}`;
  }
  const iso = String(raw).trim();
  const ymd = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) {
    const year = parseInt(ymd[1], 10);
    const monthIdx = Math.max(0, Math.min(11, parseInt(ymd[2], 10) - 1));
    const day = parseInt(ymd[3], 10);
    return `${day} ${FULL_MONTH_NAMES[monthIdx]}, ${year}`;
  }
  const dt = new Date(iso);
  if (!Number.isNaN(dt.getTime())) {
    return `${dt.getDate()} ${FULL_MONTH_NAMES[dt.getMonth()]}, ${dt.getFullYear()}`;
  }
  return iso;
}

function formatBookingShortDate(raw?: string | null): string {
  if (!raw) return 'Soon';
  const iso = String(raw).trim();
  const ymd = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) {
    const monthIdx = Math.max(0, Math.min(11, parseInt(ymd[2], 10) - 1));
    const day = parseInt(ymd[3], 10);
    return `${MONTH_NAMES[monthIdx]} ${day}`;
  }
  const dt = new Date(iso);
  if (!Number.isNaN(dt.getTime())) {
    return `${MONTH_NAMES[dt.getMonth()]} ${dt.getDate()}`;
  }
  return iso;
}

function isStrictlyFutureBookingDate(raw?: string | null): boolean {
  if (!raw) return false;
  const iso = String(raw).trim();
  const ymd = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!ymd) return false;
  const target = new Date(parseInt(ymd[1], 10), parseInt(ymd[2], 10) - 1, parseInt(ymd[3], 10));
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return target.getTime() > today.getTime();
}

let hasHydratedBookings = false;

export function resetProviderBookingsHydration(): void {
  hasHydratedBookings = false;
  appointmentsState = [];
  awaitingAppointmentsState = [];
  ongoingAppointmentsState = [];
  cancelledAppointmentsState = [];
  completedAppointmentsState = [];
  upcomingAppointmentsState = [];
  notify();
  notifyAwaiting();
  notifyOngoing();
  notifyCancelled();
  notifyCompleted();
  notifyUpcoming();
}

export async function hydrateProviderBookingsFromApi(force = false): Promise<void> {
  if (hasHydratedBookings && !force) return;
  try {
    const token = await getAuthToken('business');
    if (!token) return;
    hasHydratedBookings = true;
    const res = await trendApi.bookings.list(undefined, 'business');
    if (!res.ok || !res.data) return;
    const rows = extractArray<any>(res.data, ['bookings', 'appointments']);
    if (rows.length === 0) return;

    const pending: AppointmentItem[] = [];
    const awaiting: AwaitingAppointmentItem[] = [];
    const ongoing: OngoingAppointmentItem[] = [];
    const cancelled: CancelledAppointmentItem[] = [];
    const completed: CompletedAppointmentItem[] = [];
    const upcoming: UpcomingAppointmentItem[] = [];

    rows.forEach((b: any) => {
      const status = String(b.status || '').toLowerCase();
      const id = String(b.id || `bk_${Date.now()}`);
      const numericPrice = Number(b.total_price ?? b.price ?? 0);
      const formattedPrice = `₦${numericPrice.toLocaleString()}`;
      const rawImage = b.service_image || b.service?.images?.[0];
      const resolvedImage =
        typeof rawImage === 'string' && rawImage.trim().length > 0
          ? { uri: rawImage }
          : rawImage || require('../../assets/images/appointments/hair_cut.jpg');
      const paymentLabel =
        b.payment_method === 'cash'
          ? 'Cash Payment'
          : b.payment_method === 'card'
          ? 'Card Payment'
          : 'Inter - Bank Transfer';
      const typeLabel = b.appointment_type === 'home_service' ? 'Home Service' : 'In-Person';
      const displayDate = formatBookingFullDate(b.date || b.updated_at || b.created_at);
      const displayTime = b.start_time || b.start || 'Now';

      const baseFields = {
        id,
        title: b.service_name || b.service?.name || 'Service',
        duration: b.duration ? `${b.duration}min` : '1hr',
        rating: String(b.rating || '5.0'),
        price: formattedPrice,
        numericPrice,
        image: resolvedImage,
        clientName: b.client_name || b.client?.name || 'Client',
        clientStatus: 'Verified Client',
        staffId: b.staff_id ? String(b.staff_id) : undefined,
        specialist: b.staff_name || b.staff?.name || 'Specialist',
        specialistRole: b.staff_title || b.staff?.title || 'Specialist',
        staff: b.staff_name || b.staff?.name || 'Specialist',
        customerType: 'verified' as const,
        paymentMethod: (b.payment_method === 'cash' ? 'cash' : 'transfer') as 'cash' | 'transfer',
        appointmentType: (b.appointment_type === 'home_service' ? 'home-service' : 'in-person') as
          | 'in-person'
          | 'home-service',
        bookedPackage: 'basic' as const,
      };

      if (status === 'in_progress' || status === 'ongoing') {
        ongoing.push({
          ...baseFields,
          status: 'in-progress',
          statusText: 'Appointment In-Progress',
          elapsedTime: formatElapsedFromTimestamp(b.started_at || b.updated_at || b.created_at),
          appointmentDate: displayDate,
          appointmentTime: displayTime,
          note: b.notes || '',
        });
      } else if (status === 'completed') {
        completed.push({
          id,
          title: baseFields.title,
          serviceTitle: baseFields.title,
          duration: baseFields.duration,
          rating: baseFields.rating,
          price: formattedPrice,
          image: resolvedImage,
          completedDate: formatBookingFullDate(b.completed_at || b.date || b.updated_at),
          time: displayTime,
          clientName: baseFields.clientName,
          clientStatus: baseFields.clientStatus,
          gender: 'Client',
          membership: 'TREND Client',
          specialist: baseFields.specialist,
          specialistRole: baseFields.specialistRole,
          type: typeLabel,
          paymentType: paymentLabel,
          appointmentCost: formattedPrice,
          ticketNumber: `#${id.slice(-6).toUpperCase()}`,
          packagePrice: '₦0',
          total: formattedPrice,
        });
      } else if (status === 'cancelled' || status === 'declined') {
        cancelled.push({
          id,
          title: baseFields.title,
          duration: baseFields.duration,
          rating: baseFields.rating,
          price: formattedPrice,
          image: resolvedImage,
          cancelledDate: formatBookingFullDate(b.updated_at || b.date || b.created_at),
          time: displayTime,
          clientName: baseFields.clientName,
          clientStatus: baseFields.clientStatus,
          gender: 'Client',
          membership: 'TREND Client',
          specialist: baseFields.specialist,
          specialistRole: baseFields.specialistRole,
          type: typeLabel,
          paymentType: paymentLabel,
        });
      } else if (status === 'awaiting_arrival') {
        awaiting.push({
          ...baseFields,
          status: 'awaiting',
          statusText: 'Awaiting client arrival',
          appointmentDate: displayDate,
          appointmentTime: displayTime,
          note: b.notes || '',
        });
      } else if (status === 'upcoming' || status === 'accepted') {
        if (isStrictlyFutureBookingDate(b.date)) {
          upcoming.push({
            id,
            title: baseFields.title,
            serviceTitle: baseFields.title,
            duration: baseFields.duration,
            rating: baseFields.rating,
            price: formattedPrice,
            beginsDate: formatBookingShortDate(b.date),
            appointmentDate: displayDate,
            image: resolvedImage,
            clientName: baseFields.clientName,
            clientStatus: baseFields.clientStatus,
            gender: 'Client',
            membership: 'TREND Client',
            specialist: baseFields.specialist,
            specialistRole: baseFields.specialistRole,
            type: typeLabel,
            paymentType: paymentLabel,
            packagePrice: '₦0',
            total: formattedPrice,
          });
        } else {
          awaiting.push({
            ...baseFields,
            status: 'awaiting',
            statusText: 'Awaiting client arrival',
            appointmentDate: displayDate,
            appointmentTime: displayTime,
            note: b.notes || '',
          });
        }
      } else if (status === 'pending') {
        const parsedCreatedAt = b.created_at ? new Date(b.created_at).getTime() : Date.now();
        const createdAt = Number.isFinite(parsedCreatedAt) ? parsedCreatedAt : Date.now();
        pending.push({
          ...baseFields,
          createdAt,
          countdown: formatPendingCountdown(createdAt),
          statusText: 'Waiting for you to Accept',
          date: b.date || '',
          time: b.start_time || b.start || '',
        });
      }
    });

    const allLiveIds = new Set(rows.map((r: any) => String(r.id || '')));

    appointmentsState = [
      ...pending,
      ...appointmentsState.filter((a) => !allLiveIds.has(a.id)),
    ];
    notify();

    awaitingAppointmentsState = [
      ...awaiting,
      ...awaitingAppointmentsState.filter((a) => !allLiveIds.has(a.id)),
    ];
    notifyAwaiting();

    ongoingAppointmentsState = [
      ...ongoing,
      ...ongoingAppointmentsState.filter((a) => !allLiveIds.has(a.id)),
    ];
    notifyOngoing();

    cancelledAppointmentsState = [
      ...cancelled,
      ...cancelledAppointmentsState.filter((a) => !allLiveIds.has(a.id)),
    ];
    notifyCancelled();

    completedAppointmentsState = [
      ...completed,
      ...completedAppointmentsState.filter((a) => !allLiveIds.has(a.id)),
    ];
    notifyCompleted();

    upcomingAppointmentsState = [
      ...upcoming,
      ...upcomingAppointmentsState.filter((a) => !allLiveIds.has(a.id)),
    ];
    notifyUpcoming();
  } catch {
    // Keep local store intact if offline
  }
}

export interface AppointmentItem {
  id: string;
  title: string;
  duration: string;
  rating: string;
  price: string;
  numericPrice?: number;
  createdAt?: number;
  countdown: string;
  statusText: string;
  image: any;
  clientName?: string;
  clientStatus?: string;
  gender?: string;
  membership?: string;
  staffId?: string;
  staff?: string;
  specialistRole?: string;
  date?: string;
  time?: string;
  customerType?: 'verified' | 'non-verified';
  paymentMethod?: 'cash' | 'transfer';
  appointmentType?: 'in-person' | 'home-service';
  bookedPackage?: 'basic' | 'premium' | 'exclusive';
  paymentType?: string;
  appointmentCost?: string;
  ticketNumber?: string;
  packagePrice?: string;
  total?: string;
}

export const DEFAULT_INITIAL_APPOINTMENTS: AppointmentItem[] = [
  {
    id: '1',
    title: 'Hair cut',
    duration: '1hr',
    rating: '4.8',
    price: '₦22,700',
    numericPrice: 22700,
    countdown: '2:59',
    statusText: 'Waiting for you to Accept',
    image: require('../../assets/images/appointments/hair_cut.jpg'),
    clientName: 'Ayobami Isaac',
    clientStatus: 'New Client',
    gender: 'Male',
    membership: '5 Days ago',
    staff: 'Bisola Olarewaju',
    specialistRole: 'Nail Artist',
    date: 'Nov 19, 2026',
    time: '9:30am',
    customerType: 'non-verified',
    paymentMethod: 'transfer',
    paymentType: 'Opay (Transfer)',
    appointmentType: 'home-service',
    bookedPackage: 'basic',
  },
  {
    id: '2',
    title: 'Male facial',
    duration: '1hr 15m',
    rating: '4.7',
    price: '₦32,500',
    numericPrice: 32500,
    countdown: '2:59',
    statusText: 'Waiting for you to Accept',
    image: require('../../assets/images/appointments/hair_cut.jpg'),
    clientName: 'Chukwuma Eze',
    clientStatus: 'New Client',
    gender: 'Male',
    membership: 'Joined 3 months ago',
    staff: 'Chioma Okeke',
    specialistRole: 'Esthetician',
    date: 'Today, 3:30 PM',
    time: '03:30 PM',
    customerType: 'verified',
    paymentMethod: 'cash',
    appointmentType: 'in-person',
    bookedPackage: 'premium',
  },
  {
    id: '3',
    title: 'Nail art',
    duration: '45m',
    rating: '4.9',
    price: '₦18,500',
    numericPrice: 18500,
    countdown: '2:59',
    statusText: 'Waiting for you to Accept',
    image: require('../../assets/images/appointments/nail_art.png'),
    clientName: 'Fatima Bello',
    clientStatus: 'Subscriber Client',
    gender: 'Female',
    membership: 'Joined 1 mo ago',
    staff: 'Ahsia Musa',
    specialistRole: 'Nail Technician',
    date: 'Today, 4:15 PM',
    time: '04:15 PM',
    customerType: 'verified',
    paymentMethod: 'transfer',
    appointmentType: 'in-person',
    bookedPackage: 'basic',
  },
  {
    id: '4',
    title: 'Men Brade',
    duration: '2hrs',
    rating: '4.6',
    price: '₦28,000',
    numericPrice: 28000,
    countdown: '2:59',
    statusText: 'Waiting for you to Accept',
    image: require('../../assets/images/appointments/men_braids.jpg'),
    clientName: 'David Adeleke',
    clientStatus: 'Verified Client',
    gender: 'Male',
    membership: 'Joined 6 months ago',
    staff: 'Bisola Olarewaju',
    specialistRole: 'Master Stylist',
    date: 'Tomorrow, 10:00 AM',
    time: '10:00 AM',
    customerType: 'verified',
    paymentMethod: 'transfer',
    appointmentType: 'home-service',
    bookedPackage: 'exclusive',
  },
  {
    id: '5',
    title: 'Hair wash',
    duration: '40m',
    rating: '4.5',
    price: '₦15,000',
    numericPrice: 15000,
    countdown: '2:59',
    statusText: 'Waiting for you to Accept',
    image: require('../../assets/images/appointments/hair_cut.jpg'),
    clientName: 'Blessing Johnson',
    clientStatus: 'New Client',
    gender: 'Female',
    membership: 'Joined 2 days ago',
    staff: 'Chioma Okeke',
    specialistRole: 'Hair Stylist',
    date: 'Tomorrow, 11:30 AM',
    time: '11:30 AM',
    customerType: 'non-verified',
    paymentMethod: 'cash',
    appointmentType: 'in-person',
    bookedPackage: 'basic',
  },
  {
    id: '6',
    title: 'Hair cut & Styling',
    duration: '1hr 30m',
    rating: '5.0',
    price: '₦35,000',
    numericPrice: 35000,
    countdown: '2:59',
    statusText: 'Waiting for you to Accept',
    image: require('../../assets/images/appointments/hair_cut.jpg'),
    clientName: 'Babajide Sanwo',
    clientStatus: 'Verified Client',
    gender: 'Male',
    membership: 'Joined 1 yr ago',
    staff: 'Tunde Adebayo',
    specialistRole: 'Master Barber',
    date: 'Tomorrow, 01:00 PM',
    time: '01:00 PM',
    customerType: 'verified',
    paymentMethod: 'transfer',
    appointmentType: 'in-person',
    bookedPackage: 'premium',
  },
  {
    id: '7',
    title: 'Hair wash & Steam',
    duration: '1hr',
    rating: '4.4',
    price: '₦28,000',
    numericPrice: 28000,
    countdown: '2:59',
    statusText: 'Waiting for you to Accept',
    image: require('../../assets/images/appointments/hair_cut.jpg'),
    clientName: 'Amina Mohammed',
    clientStatus: 'Non Subscriber',
    gender: 'Female',
    membership: 'Joined 3 wks ago',
    staff: 'Chioma Okeke',
    specialistRole: 'Hair Specialist',
    date: 'Tomorrow, 02:30 PM',
    time: '02:30 PM',
    customerType: 'non-verified',
    paymentMethod: 'cash',
    appointmentType: 'home-service',
    bookedPackage: 'basic',
  },
  {
    id: '8',
    title: 'Deep Hair Conditioning',
    duration: '1hr 15m',
    rating: '4.8',
    price: '₦48,000',
    numericPrice: 48000,
    countdown: '2:59',
    statusText: 'Waiting for you to Accept',
    image: require('../../assets/images/appointments/hair_cut.jpg'),
    clientName: 'Halima Yusuf',
    clientStatus: 'Subscriber Client',
    gender: 'Female',
    membership: 'Joined 4 months ago',
    staff: 'Chioma Okeke',
    specialistRole: 'Hair Specialist',
    date: 'Thu, 11 May, 10:00 AM',
    time: '10:00 AM',
    customerType: 'verified',
    paymentMethod: 'transfer',
    appointmentType: 'in-person',
    bookedPackage: 'exclusive',
  },
  {
    id: '9',
    title: 'Luxury Manicure',
    duration: '50m',
    rating: '4.9',
    price: '₦25,000',
    numericPrice: 25000,
    countdown: '2:59',
    statusText: 'Waiting for you to Accept',
    image: require('../../assets/images/appointments/nail_art.png'),
    clientName: 'Ngozi Okonjo',
    clientStatus: 'New Client',
    gender: 'Female',
    membership: 'Joined 8 months ago',
    staff: 'Ahsia Musa',
    specialistRole: 'Senior Nail Artist',
    date: 'Thu, 11 May, 01:30 PM',
    time: '01:30 PM',
    customerType: 'verified',
    paymentMethod: 'cash',
    appointmentType: 'in-person',
    bookedPackage: 'premium',
  },
  {
    id: '10',
    title: 'Pedicure & Spa',
    duration: '1hr',
    rating: '4.7',
    price: '₦27,000',
    numericPrice: 27000,
    countdown: '2:59',
    statusText: 'Waiting for you to Accept',
    image: require('../../assets/images/appointments/nail_art.png'),
    clientName: 'Emeka Nnamdi',
    clientStatus: 'Verified Client',
    gender: 'Male',
    membership: 'Joined 5 months ago',
    staff: 'Adaeze Nwosu',
    specialistRole: 'Senior Pedicurist',
    date: 'Thu, 11 May, 03:00 PM',
    time: '03:00 PM',
    customerType: 'verified',
    paymentMethod: 'transfer',
    appointmentType: 'in-person',
    bookedPackage: 'basic',
  },
];

// In-memory state with listeners
let appointmentsState: AppointmentItem[] = [...DEFAULT_INITIAL_APPOINTMENTS];
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

export const appointmentStore = {
  getAppointments: (): AppointmentItem[] => {
    return appointmentsState;
  },

  getAppointmentById: (id: string): AppointmentItem | undefined => {
    return appointmentsState.find((item) => item.id === id);
  },

  cancelAppointment: (id: string): boolean => {
    const target = appointmentsState.find((item) => item.id === id);
    const prevCount = appointmentsState.length;
    appointmentsState = appointmentsState.filter((item) => item.id !== id);
    if (appointmentsState.length !== prevCount) {
      notify();
      if (target) {
        cancelledAppointmentStore.addCancelledAppointment({
          id: target.id,
          title: target.title,
          duration: target.duration,
          rating: target.rating,
          price: target.price,
          image: target.image,
          cancelledDate: formatBookingFullDate(target.date),
          time: target.time || 'Now',
          clientName: target.clientName || 'Client',
          clientStatus: target.clientStatus || 'Verified Client',
          gender: target.gender || 'Client',
          membership: target.membership || 'TREND Client',
          specialist: target.staff || 'Specialist',
          specialistRole: target.specialistRole || 'Specialist',
          type: target.appointmentType === 'home-service' ? 'Home Service' : 'In-Person',
          paymentType: target.paymentType || (target.paymentMethod === 'cash' ? 'Cash Payment' : 'Inter - Bank Transfer'),
        });
      }
      getAuthToken('business')
        .then((token) =>
          token ? trendApi.bookings.cancel(id, 'Cancelled by business', 'business') : null
        )
        .catch(() => {});
      return true;
    }
    return false;
  },

  resetAppointments: () => {
    appointmentsState = [...DEFAULT_INITIAL_APPOINTMENTS];
    notify();
  },
};

// ── Ongoing Appointments Store ───────────────────────────────────────────────

export interface OngoingAppointmentItem {
  id: string;
  title: string;
  duration: string;
  rating: string;
  price: string;
  numericPrice: number;
  image: any;
  status: 'in-progress';
  statusText: string;
  gender?: string;
  membership?: string;
  clientName: string;
  clientStatus: string;
  staffId?: string;
  specialist: string;
  specialistRole: string;
  staff: string;
  customerType: 'verified' | 'non-verified';
  paymentMethod: 'cash' | 'transfer';
  appointmentType: 'in-person' | 'home-service';
  bookedPackage: 'basic' | 'premium' | 'exclusive';
  elapsedTime: string;
  appointmentDate?: string;
  appointmentTime?: string;
  note?: string;
}

export const DEFAULT_ONGOING_APPOINTMENTS: OngoingAppointmentItem[] = [
  {
    id: 'ongoing-1',
    title: 'Crystal Nail Art',
    duration: '1hr',
    rating: '4.8',
    price: '₦22,700',
    numericPrice: 22700,
    image: require('../../assets/images/appointments/nail_art.png'),
    status: 'in-progress',
    statusText: 'Appointment In-Progress',
    clientName: 'Ayobami Isaac',
    clientStatus: 'Verified Client',
    gender: 'Male',
    membership: 'Joined 2 wks ago',
    specialist: 'Bisola Olarewaju',
    specialistRole: 'Master Stylist',
    staff: 'Chioma Okafor',
    customerType: 'verified',
    paymentMethod: 'transfer',
    appointmentType: 'home-service',
    bookedPackage: 'basic',
    elapsedTime: '1:25:30',
    appointmentDate: 'Nov 19, 2026',
    appointmentTime: '9:30am',
    note: '',
  },
  {
    id: 'ongoing-2',
    title: 'Luxury Men Grooming & Trim',
    duration: '1hr 30m',
    rating: '4.9',
    price: '₦35,000',
    numericPrice: 35000,
    image: require('../../assets/images/appointments/hair_cut.jpg'),
    status: 'in-progress',
    statusText: 'Appointment In-Progress',
    clientName: 'Fabulous Jude',
    clientStatus: 'New Client',
    gender: 'Male',
    membership: 'Joined 4 months ago',
    specialist: 'Aisha Bello',
    specialistRole: 'Master Barber',
    staff: 'Aisha Bello',
    customerType: 'verified',
    paymentMethod: 'cash',
    appointmentType: 'in-person',
    bookedPackage: 'premium',
    elapsedTime: '0:45:10',
    appointmentDate: 'Nov 19, 2026',
    appointmentTime: '10:30am',
    note: 'Please keep the side burns sharp.',
  },
  {
    id: 'ongoing-3',
    title: 'Pedicure & Foot Reflexology',
    duration: '50m',
    rating: '4.7',
    price: '₦28,000',
    numericPrice: 28000,
    image: require('../../assets/images/appointments/nail_art.png'),
    status: 'in-progress',
    statusText: 'Appointment In-Progress',
    clientName: 'Kelechi Amadi',
    clientStatus: 'Subscriber Client',
    gender: 'Female',
    membership: 'Joined 1 mo ago',
    specialist: 'Tunde Adebayo',
    specialistRole: 'Senior Pedicurist',
    staff: 'Tunde Adebayo',
    customerType: 'verified',
    paymentMethod: 'transfer',
    appointmentType: 'in-person',
    bookedPackage: 'exclusive',
    elapsedTime: '0:18:40',
    appointmentDate: 'Nov 19, 2026',
    appointmentTime: '11:15am',
    note: 'Regular polish finish.',
  },
];

let ongoingAppointmentsState: OngoingAppointmentItem[] = [...DEFAULT_ONGOING_APPOINTMENTS];
const ongoingListeners = new Set<() => void>();

function notifyOngoing() {
  ongoingListeners.forEach((listener) => listener());
}

export const ongoingAppointmentStore = {
  getOngoingAppointments: (): OngoingAppointmentItem[] => {
    return ongoingAppointmentsState;
  },

  getOngoingAppointmentById: (id: string): OngoingAppointmentItem | undefined => {
    return ongoingAppointmentsState.find((item) => item.id === id);
  },

  clearOngoingAppointments: () => {
    ongoingAppointmentsState = [];
    notifyOngoing();
  },

  refreshOngoingAppointments: async () => {
    const token = await getAuthToken('business');
    if (token) {
      await hydrateProviderBookingsFromApi(true);
      return;
    }
    ongoingAppointmentsState = [...DEFAULT_ONGOING_APPOINTMENTS];
    notifyOngoing();
  },

  setOngoingAppointments: (items: OngoingAppointmentItem[]) => {
    ongoingAppointmentsState = [...items];
    notifyOngoing();
  },

  addOngoingAppointment: (item: Partial<OngoingAppointmentItem>) => {
    const newItem: OngoingAppointmentItem = {
      id: item.id || `ongoing-${Date.now()}`,
      title: item.title || 'Men Brade',
      duration: item.duration || '1hr',
      rating: String(item.rating || '3.6'),
      price: item.price || '₦14,200',
      numericPrice: item.numericPrice || 14200,
      image: item.image || require('../../assets/images/appointments/men_braids.jpg'),
      status: 'in-progress',
      statusText: 'Appointment In-Progress',
      clientName: item.clientName || 'Jude Fabulous',
      clientStatus: item.clientStatus || 'Returning Client',
      gender: item.gender || 'Male',
      membership: item.membership || 'Joined 5 days ago',
      staffId: item.staffId,
      specialist: item.specialist || 'Bisola Olarewaju',
      specialistRole: item.specialistRole || 'Hair Stylist',
      staff: item.staff || 'Bisola Olarewaju',
      customerType: item.customerType || 'verified',
      paymentMethod: item.paymentMethod || 'transfer',
      appointmentType: item.appointmentType || 'in-person',
      bookedPackage: item.bookedPackage || 'basic',
      elapsedTime: item.elapsedTime || '0:00:00',
      appointmentDate: item.appointmentDate || 'Today',
      appointmentTime: item.appointmentTime || 'Now',
      note: item.note || '',
    };
    ongoingAppointmentsState = [newItem, ...ongoingAppointmentsState.filter((a) => a.id !== newItem.id)];
    notifyOngoing();
    getAuthToken('business')
      .then((token) => (token ? trendApi.bookings.start(newItem.id, 'business') : null))
      .catch(() => {});
  },
};

export function useOngoingAppointments() {
  const [ongoingAppointments, setOngoingAppointments] = useState<OngoingAppointmentItem[]>(ongoingAppointmentsState);

  useEffect(() => {
    hydrateProviderBookingsFromApi();
    const handleUpdate = () => {
      setOngoingAppointments([...ongoingAppointmentsState]);
    };
    ongoingListeners.add(handleUpdate);
    return () => {
      ongoingListeners.delete(handleUpdate);
    };
  }, []);

  return {
    ongoingAppointments,
    refreshOngoingAppointments: ongoingAppointmentStore.refreshOngoingAppointments,
    clearOngoingAppointments: ongoingAppointmentStore.clearOngoingAppointments,
    getOngoingAppointmentById: ongoingAppointmentStore.getOngoingAppointmentById,
  };
}

export function useAppointments() {
  const [appointments, setAppointments] = useState<AppointmentItem[]>(appointmentsState);

  useEffect(() => {
    hydrateProviderBookingsFromApi();
    const handleUpdate = () => {
      setAppointments([...appointmentsState]);
    };
    listeners.add(handleUpdate);
    return () => {
      listeners.delete(handleUpdate);
    };
  }, []);

  return {
    appointments,
    cancelAppointment: appointmentStore.cancelAppointment,
    resetAppointments: appointmentStore.resetAppointments,
    getAppointmentById: appointmentStore.getAppointmentById,
  };
}

// ── Awaiting Client Appointments Store ──────────────────────────────────────

export interface AwaitingAppointmentItem {
  id: string;
  title: string;
  duration: string;
  rating: string;
  price: string;
  numericPrice: number;
  image: any;
  status: 'awaiting';
  statusText: string;
  clientName: string;
  clientStatus: string;
  gender?: string;
  membership?: string;
  staffId?: string;
  specialist: string;
  specialistRole: string;
  staff: string;
  customerType: 'verified' | 'non-verified';
  paymentMethod: 'cash' | 'transfer';
  appointmentType: 'in-person' | 'home-service';
  bookedPackage: 'basic' | 'premium' | 'exclusive';
  appointmentDate?: string;
  appointmentTime?: string;
  note?: string;
}

export const DEFAULT_AWAITING_APPOINTMENTS: AwaitingAppointmentItem[] = [
  {
    id: 'awaiting-1',
    title: 'Crystal Nail Art',
    duration: '1hr',
    rating: '3.5',
    price: '₦22,700',
    numericPrice: 22700,
    image: require('../../assets/images/appointments/nail_art.png'),
    status: 'awaiting',
    statusText: 'Awaiting client arrival',
    clientName: 'Ayobami Isaac',
    clientStatus: 'Verified Client',
    gender: 'Female',
    membership: 'Joined 2 wks ago',
    specialist: 'Bisola Olarewaju',
    specialistRole: 'Master Stylist',
    staff: 'Bisola Olarewaju',
    customerType: 'verified',
    paymentMethod: 'transfer',
    appointmentType: 'in-person',
    bookedPackage: 'basic',
    appointmentDate: 'Nov 19, 2026',
    appointmentTime: '9:30am',
    note: 'Special crystal glitter overlay.',
  },
];

let awaitingAppointmentsState: AwaitingAppointmentItem[] = [...DEFAULT_AWAITING_APPOINTMENTS];
const awaitingListeners = new Set<() => void>();

function notifyAwaiting() {
  awaitingListeners.forEach((listener) => listener());
}

export const awaitingAppointmentStore = {
  getAwaitingAppointments: (): AwaitingAppointmentItem[] => {
    return awaitingAppointmentsState;
  },

  getAwaitingAppointmentById: (id: string): AwaitingAppointmentItem | undefined => {
    return awaitingAppointmentsState.find((item) => item.id === id);
  },

  removeAwaitingAppointmentLocally: (id: string): boolean => {
    const prevCount = awaitingAppointmentsState.length;
    awaitingAppointmentsState = awaitingAppointmentsState.filter((item) => item.id !== id);
    if (awaitingAppointmentsState.length !== prevCount) {
      notifyAwaiting();
      return true;
    }
    return false;
  },

  acceptPendingAppointment: async (id: string): Promise<boolean> => {
    const target = appointmentsState.find((item) => item.id === id);
    if (target) {
      appointmentsState = appointmentsState.filter((item) => item.id !== id);
      notify();
      const awaitingItem: AwaitingAppointmentItem = {
        id: target.id,
        title: target.title,
        duration: target.duration,
        rating: target.rating,
        price: target.price,
        numericPrice: target.numericPrice ?? (parseFloat(target.price.replace(/[^0-9.]/g, '')) || 0),
        image: target.image,
        status: 'awaiting',
        statusText: 'Awaiting client arrival',
        clientName: target.clientName || 'Client',
        clientStatus: target.clientStatus || 'Verified Client',
        gender: target.gender,
        membership: target.membership,
        staffId: target.staffId,
        specialist: target.staff || 'Specialist',
        specialistRole: target.specialistRole || 'Specialist',
        staff: target.staff || 'Specialist',
        customerType: target.customerType || 'verified',
        paymentMethod: target.paymentMethod || 'transfer',
        appointmentType: target.appointmentType || 'in-person',
        bookedPackage: target.bookedPackage || 'basic',
        appointmentDate: target.date || 'Today',
        appointmentTime: target.time || 'Now',
      };
      awaitingAppointmentsState = [
        awaitingItem,
        ...awaitingAppointmentsState.filter((a) => a.id !== awaitingItem.id),
      ];
      notifyAwaiting();
    }
    try {
      const token = await getAuthToken('business');
      if (token) {
        const res = await trendApi.bookings.accept(id);
        return res.ok;
      }
    } catch {
      // Offline fallback
    }
    return true;
  },

  cancelAwaitingAppointment: (id: string): boolean => {
    const target = awaitingAppointmentsState.find((item) => item.id === id);
    const prevCount = awaitingAppointmentsState.length;
    awaitingAppointmentsState = awaitingAppointmentsState.filter((item) => item.id !== id);
    if (awaitingAppointmentsState.length !== prevCount) {
      notifyAwaiting();
      if (target) {
        cancelledAppointmentStore.addCancelledAppointment({
          id: target.id,
          title: target.title,
          duration: target.duration,
          rating: target.rating,
          price: target.price,
          image: target.image,
          cancelledDate: formatBookingFullDate(target.appointmentDate),
          time: target.appointmentTime || 'Now',
          clientName: target.clientName || 'Client',
          clientStatus: target.clientStatus || 'Verified Client',
          gender: target.gender || 'Client',
          membership: target.membership || 'TREND Client',
          specialist: target.specialist || target.staff || 'Specialist',
          specialistRole: target.specialistRole || 'Specialist',
          type: target.appointmentType === 'home-service' ? 'Home Service' : 'In-Person',
          paymentType: target.paymentMethod === 'cash' ? 'Cash Payment' : 'Inter - Bank Transfer',
        });
      }
      getAuthToken('business')
        .then((token) =>
          token ? trendApi.bookings.cancel(id, 'Cancelled by business', 'business') : null
        )
        .catch(() => {});
      return true;
    }
    return false;
  },

  clearAwaitingAppointments: () => {
    awaitingAppointmentsState = [];
    notifyAwaiting();
  },

  refreshAwaitingAppointments: async () => {
    const token = await getAuthToken('business');
    if (token) {
      await hydrateProviderBookingsFromApi(true);
      return;
    }
    awaitingAppointmentsState = [...DEFAULT_AWAITING_APPOINTMENTS];
    notifyAwaiting();
  },

  setAwaitingAppointments: (items: AwaitingAppointmentItem[]) => {
    awaitingAppointmentsState = [...items];
    notifyAwaiting();
  },
};

export function useAwaitingAppointments() {
  const [awaitingAppointments, setAwaitingAppointments] = useState<AwaitingAppointmentItem[]>(awaitingAppointmentsState);

  useEffect(() => {
    hydrateProviderBookingsFromApi();
    const handleUpdate = () => {
      setAwaitingAppointments([...awaitingAppointmentsState]);
    };
    awaitingListeners.add(handleUpdate);
    return () => {
      awaitingListeners.delete(handleUpdate);
    };
  }, []);

  return {
    awaitingAppointments,
    cancelAwaitingAppointment: awaitingAppointmentStore.cancelAwaitingAppointment,
    refreshAwaitingAppointments: awaitingAppointmentStore.refreshAwaitingAppointments,
    clearAwaitingAppointments: awaitingAppointmentStore.clearAwaitingAppointments,
    getAwaitingAppointmentById: awaitingAppointmentStore.getAwaitingAppointmentById,
  };
}

// ── Cancelled Appointments Store ────────────────────────────────────────────

export interface CancelledAppointmentItem {
  id: string;
  title: string;
  duration: string;
  rating: string;
  price: string;
  image: any;
  cancelledDate: string;
  time: string;
  clientName: string;
  clientStatus: string;
  gender: string;
  membership: string;
  specialist: string;
  specialistRole: string;
  type: string;
  paymentType: string;
}

export const DEFAULT_CANCELLED_APPOINTMENTS: CancelledAppointmentItem[] = [
  {
    id: 'canc-201',
    title: 'Full Men Grooming Package',
    duration: '1hr 30m',
    rating: '4.2',
    price: '₦35,000',
    image: require('../../assets/images/appointments/hair_cut.jpg'),
    cancelledDate: '9 May, 2024',
    time: '11:00 AM',
    clientName: 'Ibrahim Danjuma',
    clientStatus: 'New Client',
    gender: 'Male',
    membership: 'Joined 2 wks ago',
    specialist: 'Tunde Adebayo',
    specialistRole: 'Master Barber',
    type: 'In-Person',
    paymentType: 'Inter - Bank Transfer',
  },
  {
    id: 'canc-202',
    title: 'Deluxe Pedicure & Foot Scrub',
    duration: '50m',
    rating: '3.8',
    price: '₦25,000',
    image: require('../../assets/images/appointments/nail_art.png'),
    cancelledDate: '9 May, 2024',
    time: '01:30 PM',
    clientName: 'Zainab Aliyu',
    clientStatus: 'Non Subscriber',
    gender: 'Female',
    membership: 'Joined 1 mo ago',
    specialist: 'Adaeze Nwosu',
    specialistRole: 'Pedicurist',
    type: 'Home Service',
    paymentType: 'Cash Payment',
  },
  {
    id: 'canc-203',
    title: 'Men Braids & Styling',
    duration: '2hrs',
    rating: '4.6',
    price: '₦32,000',
    image: require('../../assets/images/appointments/men_braids.jpg'),
    cancelledDate: '9 May, 2024',
    time: '04:00 PM',
    clientName: 'Kelechi Amadi',
    clientStatus: 'Subscriber Client',
    gender: 'Male',
    membership: 'Joined 4 months ago',
    specialist: 'Aisha Bello',
    specialistRole: 'Braider',
    type: 'In-Person',
    paymentType: 'Card Payment',
  },
];

let cancelledAppointmentsState: CancelledAppointmentItem[] = [...DEFAULT_CANCELLED_APPOINTMENTS];
const cancelledListeners = new Set<() => void>();

function notifyCancelled() {
  cancelledListeners.forEach((listener) => listener());
}

export const cancelledAppointmentStore = {
  getCancelledAppointments: (): CancelledAppointmentItem[] => cancelledAppointmentsState,
  addCancelledAppointment: (item: CancelledAppointmentItem) => {
    cancelledAppointmentsState = [
      item,
      ...cancelledAppointmentsState.filter((c) => c.id !== item.id),
    ];
    notifyCancelled();
  },
  refreshCancelledAppointments: async () => {
    const token = await getAuthToken('business');
    if (token) {
      await hydrateProviderBookingsFromApi(true);
      return;
    }
    cancelledAppointmentsState = [...DEFAULT_CANCELLED_APPOINTMENTS];
    notifyCancelled();
  },
};

export function useCancelledAppointments() {
  const [cancelledAppointments, setCancelledAppointments] = useState<CancelledAppointmentItem[]>(
    cancelledAppointmentsState
  );

  useEffect(() => {
    hydrateProviderBookingsFromApi();
    const handleUpdate = () => setCancelledAppointments([...cancelledAppointmentsState]);
    cancelledListeners.add(handleUpdate);
    return () => {
      cancelledListeners.delete(handleUpdate);
    };
  }, []);

  return {
    cancelledAppointments,
    refreshCancelledAppointments: cancelledAppointmentStore.refreshCancelledAppointments,
  };
}

// ── Completed Appointments Store ────────────────────────────────────────────

export interface CompletedAppointmentItem {
  id: string;
  title: string;
  serviceTitle: string;
  duration: string;
  rating: string;
  price: string;
  image: any;
  completedDate: string;
  time: string;
  clientName: string;
  clientStatus: string;
  gender: string;
  membership: string;
  specialist: string;
  specialistRole: string;
  type: string;
  paymentType: string;
  appointmentCost: string;
  ticketNumber: string;
  packagePrice: string;
  total: string;
}

export const DEFAULT_COMPLETED_APPOINTMENTS: CompletedAppointmentItem[] = [
  {
    id: 'comp-101',
    title: 'Men Brade',
    serviceTitle: 'Men Brade',
    duration: '1hr',
    rating: '3.6',
    price: '₦14,200',
    image: require('../../assets/images/appointments/men_braids.jpg'),
    completedDate: '8 June, 2026',
    time: '9:30am',
    clientName: 'Samuel Akunne',
    clientStatus: 'Returning Client',
    gender: 'Male',
    membership: '5 Days ago',
    specialist: 'Bisola Olarewaju',
    specialistRole: 'Nail Artist',
    type: 'Home Service',
    paymentType: 'Inter - Bank Transfer',
    appointmentCost: '₦50,000',
    ticketNumber: '#3654376',
    packagePrice: '₦4,500',
    total: '₦50,000',
  },
  {
    id: 'comp-102',
    title: 'Nail Art',
    serviceTitle: 'Nail Art',
    duration: '1hr',
    rating: '5.0',
    price: '₦14,200',
    image: require('../../assets/images/appointments/nail_art.png'),
    completedDate: '8 June, 2026',
    time: '9:30am',
    clientName: 'Samuel Akunne',
    clientStatus: 'Subscriber Client',
    gender: 'Male',
    membership: '5 Days ago',
    specialist: 'Amina Moham..',
    specialistRole: 'Nail Artist',
    type: 'In-Person',
    paymentType: 'Cash Payment',
    appointmentCost: '₦50,000',
    ticketNumber: '#3654376',
    packagePrice: '₦4,500',
    total: '₦50,000',
  },
];

let completedAppointmentsState: CompletedAppointmentItem[] = [...DEFAULT_COMPLETED_APPOINTMENTS];
const completedListeners = new Set<() => void>();

function notifyCompleted() {
  completedListeners.forEach((listener) => listener());
}

export const completedAppointmentStore = {
  getCompletedAppointments: (): CompletedAppointmentItem[] => completedAppointmentsState,
  refreshCompletedAppointments: async () => {
    const token = await getAuthToken('business');
    if (token) {
      await hydrateProviderBookingsFromApi(true);
      return;
    }
    completedAppointmentsState = [...DEFAULT_COMPLETED_APPOINTMENTS];
    notifyCompleted();
  },
};

export function useCompletedAppointments() {
  const [completedAppointments, setCompletedAppointments] = useState<CompletedAppointmentItem[]>(
    completedAppointmentsState
  );

  useEffect(() => {
    hydrateProviderBookingsFromApi();
    const handleUpdate = () => setCompletedAppointments([...completedAppointmentsState]);
    completedListeners.add(handleUpdate);
    return () => {
      completedListeners.delete(handleUpdate);
    };
  }, []);

  return {
    completedAppointments,
    refreshCompletedAppointments: completedAppointmentStore.refreshCompletedAppointments,
  };
}

// ── Upcoming (Upfront) Appointments Store ───────────────────────────────────

export interface UpcomingAppointmentItem {
  id: string;
  title: string;
  serviceTitle: string;
  duration: string;
  rating: string;
  price: string;
  beginsDate: string;
  appointmentDate: string;
  image: any;
  clientName: string;
  clientStatus: string;
  gender: string;
  membership: string;
  specialist: string;
  specialistRole: string;
  type: string;
  paymentType: string;
  packagePrice: string;
  total: string;
}

export const DEFAULT_UPCOMING_APPOINTMENTS: UpcomingAppointmentItem[] = [
  {
    id: 'up-101',
    title: 'Crystal Nail Art',
    serviceTitle: 'Crystal Nail Art',
    duration: '1hr',
    rating: '3.5',
    price: '₦22,700',
    beginsDate: 'Oct 1',
    appointmentDate: '9 May, 2024',
    image: require('../../assets/images/appointments/nail_art.png'),
    clientName: 'Samuel Akunne',
    clientStatus: 'Subscriber Client',
    gender: 'Male',
    membership: '5 Days ago',
    specialist: 'Bisola Olarewaju',
    specialistRole: 'Nail Artist',
    type: 'Home Service',
    paymentType: 'Inter - Bank Transfer',
    packagePrice: '₦4,500',
    total: '₦50,000',
  },
  {
    id: 'up-102',
    title: 'Hair wash',
    serviceTitle: 'Hair wash',
    duration: '1hr',
    rating: '3.5',
    price: '₦22,700',
    beginsDate: 'Oct 1',
    appointmentDate: '9 May, 2024',
    image: require('../../assets/images/appointments/hair_cut.jpg'),
    clientName: 'Samuel Akunne',
    clientStatus: 'Returning Client',
    gender: 'Male',
    membership: '5 Days ago',
    specialist: 'Tunde Adebayo',
    specialistRole: 'Hair Specialist',
    type: 'Home Service',
    paymentType: 'Card Payment',
    packagePrice: '₦4,500',
    total: '₦50,000',
  },
];

let upcomingAppointmentsState: UpcomingAppointmentItem[] = [...DEFAULT_UPCOMING_APPOINTMENTS];
const upcomingListeners = new Set<() => void>();

function notifyUpcoming() {
  upcomingListeners.forEach((listener) => listener());
}

export const upcomingAppointmentStore = {
  getUpcomingAppointments: (): UpcomingAppointmentItem[] => upcomingAppointmentsState,
  refreshUpcomingAppointments: async () => {
    const token = await getAuthToken('business');
    if (token) {
      await hydrateProviderBookingsFromApi(true);
      return;
    }
    upcomingAppointmentsState = [...DEFAULT_UPCOMING_APPOINTMENTS];
    notifyUpcoming();
  },
};

export function useUpcomingAppointments() {
  const [upcomingAppointments, setUpcomingAppointments] = useState<UpcomingAppointmentItem[]>(
    upcomingAppointmentsState
  );

  useEffect(() => {
    hydrateProviderBookingsFromApi();
    const handleUpdate = () => setUpcomingAppointments([...upcomingAppointmentsState]);
    upcomingListeners.add(handleUpdate);
    return () => {
      upcomingListeners.delete(handleUpdate);
    };
  }, []);

  return {
    upcomingAppointments,
    refreshUpcomingAppointments: upcomingAppointmentStore.refreshUpcomingAppointments,
  };
}

