export interface User {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'barber' | 'client';
  phone?: string;
  createdAt: Date;
}

export interface Barber extends User {
  role: 'barber';
  commissionRate: number;
  workingHours: {
    [key: string]: { start: string; end: string; };
  };
  isActive: boolean;
}

export interface Client extends User {
  role: 'client';
  lastVisit?: Date;
  totalVisits: number;
}

export interface Service {
  id: string;
  name: string;
  description: string;
  price: number;
  duration: number; // in minutes
  isActive: boolean;
  createdAt: Date;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  isActive: boolean;
  createdAt: Date;
}

export interface Appointment {
  id: string;
  clientId: string;
  barberId: string;
  serviceId: string;
  date: Date;
  startTime: string;
  endTime: string;
  status: 'scheduled' | 'completed' | 'cancelled' | 'no-show';
  totalPrice: number;
  commission: number;
  notes?: string;
  createdAt: Date;
}

export interface FinancialReport {
  id: string;
  barberId?: string;
  date: Date;
  totalRevenue: number;
  totalCommissions: number;
  appointmentsCount: number;
  servicesBreakdown: Array<{
    serviceId: string;
    serviceName: string;
    count: number;
    revenue: number;
  }>;
}