import { fetchApi } from './api';

export interface EmployeeRecord {
  id: string;
  fullName: string;
  nationalId: string;
  phone: string;
  contractDate: string;
  jobTitle: string;
  department: string;
  monthlySalary: number;
  totalPaid: number;
  totalBonuses: number;
  totalDeductions: number;
  currentMonthPaid: number;
  currentMonthRemaining: number;
  status: 'ACTIVE' | 'ON_LEAVE' | 'SUSPENDED' | 'TERMINATED';
  email?: string;
  address?: string;
  bankName?: string;
  bankAccountNumber?: string;
  iban?: string;
  notes?: string;
  createdAt: string;
  counts?: {
    payments: number;
    achievements: number;
    attendances: number;
  };
  attendanceSummary?: {
    presentDays: number;
    absentDays: number;
  };
}

export interface EmployeeStats {
  totalEmployees: number;
  activeEmployees: number;
  totalMonthlyPayroll: number;
  totalHistoricalPaid: number;
  currentMonthPaid: number;
  todayPresentCount: number;
  todayAbsentCount: number;
  attendanceRateToday: number;
  currentMonthName: string;
}

export interface PaymentRecord {
  id: string;
  employeeId: string;
  month: number;
  year: number;
  monthName: string;
  baseSalary: number;
  amountPaid: number;
  bonusAmount: number;
  deductionAmount: number;
  remainingAmount: number;
  paymentDate: string;
  paymentMethod: 'CASH' | 'BANK_TRANSFER' | 'CHEQUE';
  referenceNumber: string;
  status: 'PAID' | 'PARTIAL' | 'PENDING';
  notes?: string;
  recordedBy?: string;
  createdAt: string;
}

export interface AttendanceDayInfo {
  id?: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
  checkInTime?: string;
  checkOutTime?: string;
  notes?: string;
}

export interface AttendanceMonthData {
  year: number;
  month: number;
  monthName: string;
  stats: {
    presentCount: number;
    absentCount: number;
    lateCount: number;
    excusedCount: number;
    totalTrackedDays: number;
    attendanceRate: number;
  };
  dateMap: Record<string, AttendanceDayInfo>;
}

export interface AchievementRecord {
  id: string;
  employeeId: string;
  date: string;
  dateString: string;
  title: string;
  description: string;
  efficiency: 'EXCELLENT' | 'VERY_GOOD' | 'GOOD' | 'ACCEPTABLE' | 'NEEDS_IMPROVEMENT';
  rating: number;
  status: 'COMPLETED' | 'IN_PROGRESS' | 'REVIEWED';
  managerNotes?: string;
  loggedBy?: string;
  createdAt: string;
}

export interface MonthlyMatrixEmployeeRow {
  id: string;
  fullName: string;
  nationalId: string;
  phone: string;
  jobTitle: string;
  department: string;
  monthlySalary: number;
  status: 'ACTIVE' | 'ON_LEAVE' | 'SUSPENDED' | 'TERMINATED';
  createdAt: string;
  attendance: Record<string, AttendanceDayInfo>;
  achievements: Record<string, AchievementRecord[]>;
  stats: {
    presentCount: number;
    absentCount: number;
    lateCount: number;
    excusedCount: number;
    totalTracked: number;
    attendanceRate: number;
    achievementsCount: number;
    avgRating: number;
  };
}

export interface MonthlyMatrixResponse {
  success: boolean;
  year: number;
  month: number;
  monthName: string;
  daysInMonth: number;
  employeesCount: number;
  metrics: {
    companyTotalPresent: number;
    companyTotalAbsent: number;
    companyTotalLate: number;
    companyTotalExcused: number;
    companyTotalAchievements: number;
  };
  rows: MonthlyMatrixEmployeeRow[];
}

export const hrService = {
  // Monthly Excel Matrix
  getMonthlyMatrix: async (year: number, month: number, params?: { department?: string; search?: string }): Promise<MonthlyMatrixResponse> => {
    const queryObj: any = { year, month, ...params };
    const qs = '?' + new URLSearchParams(
      Object.entries(queryObj)
        .filter(([_, v]) => v !== undefined && v !== '' && v !== null && v !== 'ALL')
        .reduce((acc, [k, v]) => ({ ...acc, [k]: String(v) }), {})
    ).toString();
    return fetchApi(`/admin/employees/monthly-matrix${qs}`);
  },

  toggleCellAttendance: async (data: { employeeId: string; dateString: string; targetStatus?: string; nextCycle?: boolean }) => {
    return fetchApi('/admin/employees/matrix/toggle-cell', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Statistics
  getStats: async (): Promise<{ success: boolean; stats: EmployeeStats }> => {
    return fetchApi('/admin/employees/stats');
  },

  // Employees Directory
  getEmployees: async (params?: { search?: string; status?: string; department?: string; page?: number; limit?: number }) => {
    const qs = params ? '?' + new URLSearchParams(
      Object.entries(params)
        .filter(([_, v]) => v !== undefined && v !== '' && v !== null)
        .reduce((acc, [k, v]) => ({ ...acc, [k]: String(v) }), {})
    ).toString() : '';
    return fetchApi(`/admin/employees${qs}`);
  },

  getEmployee: async (id: string): Promise<{ success: boolean; data: EmployeeRecord & { payments: PaymentRecord[]; achievements: AchievementRecord[] } }> => {
    return fetchApi(`/admin/employees/${id}`);
  },

  createEmployee: async (data: Partial<EmployeeRecord>) => {
    return fetchApi('/admin/employees', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateEmployee: async (id: string, data: Partial<EmployeeRecord>) => {
    return fetchApi(`/admin/employees/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteEmployee: async (id: string) => {
    return fetchApi(`/admin/employees/${id}`, {
      method: 'DELETE',
    });
  },

  // Payroll
  getPayments: async (employeeId: string): Promise<{ success: boolean; data: PaymentRecord[] }> => {
    return fetchApi(`/admin/employees/${employeeId}/payments`);
  },

  createPayment: async (employeeId: string, data: Partial<PaymentRecord>) => {
    return fetchApi(`/admin/employees/${employeeId}/payments`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updatePayment: async (paymentId: string, data: Partial<PaymentRecord>) => {
    return fetchApi(`/admin/employees/payments/${paymentId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deletePayment: async (paymentId: string) => {
    return fetchApi(`/admin/employees/payments/${paymentId}`, {
      method: 'DELETE',
    });
  },

  // Attendance
  getAttendance: async (employeeId: string, year?: number, month?: number): Promise<AttendanceMonthData> => {
    const qs = year && month ? `?year=${year}&month=${month}` : '';
    return fetchApi(`/admin/employees/${employeeId}/attendance${qs}`);
  },

  recordAttendance: async (employeeId: string, data: { dateString: string; status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED'; checkInTime?: string; checkOutTime?: string; notes?: string }) => {
    return fetchApi(`/admin/employees/${employeeId}/attendance`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  bulkMarkAttendance: async (data: { dateString?: string; status?: 'PRESENT' | 'ABSENT' }) => {
    return fetchApi('/admin/employees/attendance/bulk-mark', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Daily Achievements
  getAchievements: async (employeeId: string, params?: { search?: string; efficiency?: string; page?: number; limit?: number }) => {
    const qs = params ? '?' + new URLSearchParams(
      Object.entries(params)
        .filter(([_, v]) => v !== undefined && v !== '' && v !== null)
        .reduce((acc, [k, v]) => ({ ...acc, [k]: String(v) }), {})
    ).toString() : '';
    return fetchApi(`/admin/employees/${employeeId}/achievements${qs}`);
  },

  createAchievement: async (employeeId: string, data: Partial<AchievementRecord>) => {
    return fetchApi(`/admin/employees/${employeeId}/achievements`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateAchievement: async (achievementId: string, data: Partial<AchievementRecord>) => {
    return fetchApi(`/admin/employees/achievements/${achievementId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteAchievement: async (achievementId: string) => {
    return fetchApi(`/admin/employees/achievements/${achievementId}`, {
      method: 'DELETE',
    });
  },
};
