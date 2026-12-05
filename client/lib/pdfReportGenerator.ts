import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

interface PdfMatrixReportOptions {
  monthName: string;
  year: number;
  daysInfo: { day: number; dayAbbr: string; dateStr: string; isWeekend: boolean }[];
  rows: Array<{
    fullName: string;
    jobTitle: string;
    department?: string;
    attendance: Record<string, { status?: string }>;
    achievements: Record<string, any[]>;
    stats: {
      presentCount: number;
      absentCount: number;
      lateCount: number;
      excusedCount: number;
      attendanceRate: number;
      achievementsCount: number;
    };
  }>;
}

interface PdfAchievementsReportOptions {
  monthName: string;
  year: number;
  items: Array<{
    employeeName: string;
    jobTitle: string;
    department: string;
    dateString: string;
    description: string;
    efficiency: string;
    rating: number;
    status: string;
    managerNotes?: string;
  }>;
  stats: {
    total: number;
    completed: number;
    completionRate: number;
    avgRating: string;
  };
}

/**
 * High-Resolution Professional PDF Exporter for Monthly Attendance & Daily Achievements
 */
export async function exportAttendanceMatrixPdf(options: PdfMatrixReportOptions): Promise<void> {
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '1450px';
  container.style.backgroundColor = '#ffffff';
  container.style.padding = '32px';
  container.style.fontFamily = "'Tajawal', 'Cairo', sans-serif";
  container.dir = 'rtl';

  const efficiencyLabel = (eff: string) => {
    switch (eff) {
      case 'EXCELLENT': return 'ممتاز';
      case 'VERY_GOOD': return 'جيد جداً';
      case 'GOOD': return 'جيد';
      default: return 'مقبول';
    }
  };

  container.innerHTML = `
    <div style="border: 2px solid #e2e8f0; border-radius: 20px; padding: 24px; background: #ffffff;">
      <!-- Report Header -->
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #fbd700; padding-bottom: 16px; margin-bottom: 20px;">
        <div style="text-align: right;">
          <h1 style="margin: 0; font-size: 22px; font-weight: 900; color: #0f172a;">شركة AZAI - المتجر والمنصة المتكاملة</h1>
          <h2 style="margin: 4px 0 0 0; font-size: 16px; font-weight: 800; color: #b45309;">
            كشف الحضور والغياب والإنجاز المعتمد لشهر ${options.monthName} ${options.year}
          </h2>
          <p style="margin: 4px 0 0 0; font-size: 12px; color: #64748b;">
            توثيق رسمي شامل لحضور وغياب الكادر الوظيفي وإنجازات العمل اليومية
          </p>
        </div>
        <div style="text-align: left; background: #fefce8; border: 1px solid #fef08a; padding: 10px 16px; border-radius: 12px;">
          <span style="display: block; font-size: 11px; font-weight: 700; color: #854d0e;">تاريخ إصدار التقرير:</span>
          <span style="font-size: 13px; font-weight: 900; font-family: monospace; color: #0f172a;">${new Date().toLocaleDateString('ar-SA')}</span>
          <span style="display: block; font-size: 11px; color: #a16207; margin-top: 2px;">إجمالي الكادر: ${options.rows.length} موظف</span>
        </div>
      </div>

      <!-- Main Matrix Table -->
      <table style="width: 100%; border-collapse: collapse; font-size: 10px; text-align: center;">
        <thead>
          <tr style="background-color: #f1f5f9; color: #1e293b; border-bottom: 2px solid #cbd5e1;">
            <th style="padding: 8px; text-align: right; border: 1px solid #cbd5e1; min-width: 140px;">اسم الموظف / المسمى</th>
            <th style="padding: 6px; border: 1px solid #cbd5e1; background: #dcfce7; color: #166534;">حاضر</th>
            <th style="padding: 6px; border: 1px solid #cbd5e1; background: #fee2e2; color: #991b1b;">غائب</th>
            <th style="padding: 6px; border: 1px solid #cbd5e1; background: #fef3c7; color: #92400e;">تأخير</th>
            <th style="padding: 6px; border: 1px solid #cbd5e1; background: #e0f2fe; color: #075985;">إجازة</th>
            <th style="padding: 6px; border: 1px solid #cbd5e1; font-weight: 900;">الالتزام</th>
            <th style="padding: 6px; border: 1px solid #cbd5e1; background: #fef9c3; color: #854d0e;">الإنجازات</th>
            ${options.daysInfo.map(d => `
              <th style="padding: 4px; border: 1px solid #cbd5e1; font-size: 9px; ${d.isWeekend ? 'background: #f1f5f9;' : ''}">
                <div style="font-weight: 900; font-family: monospace;">${d.day}</div>
                <div style="font-size: 8px; color: #64748b;">${d.dayAbbr}</div>
              </th>
            `).join('')}
          </tr>
        </thead>
        <tbody>
          ${options.rows.map((row, rIdx) => `
            <tr style="background: ${rIdx % 2 === 1 ? '#f8fafc' : '#ffffff'}; border-bottom: 1px solid #e2e8f0;">
              <td style="padding: 6px 8px; text-align: right; border: 1px solid #cbd5e1;">
                <div style="font-weight: 900; color: #0f172a; font-size: 11px;">${row.fullName}</div>
                <div style="color: #64748b; font-size: 9px;">${row.jobTitle} • ${row.department || 'عام'}</div>
              </td>
              <td style="padding: 4px; border: 1px solid #cbd5e1; font-weight: 900; color: #166534; font-family: monospace;">${row.stats.presentCount}</td>
              <td style="padding: 4px; border: 1px solid #cbd5e1; font-weight: 900; color: #991b1b; font-family: monospace;">${row.stats.absentCount}</td>
              <td style="padding: 4px; border: 1px solid #cbd5e1; font-weight: 900; color: #92400e; font-family: monospace;">${row.stats.lateCount}</td>
              <td style="padding: 4px; border: 1px solid #cbd5e1; font-weight: 900; color: #075985; font-family: monospace;">${row.stats.excusedCount}</td>
              <td style="padding: 4px; border: 1px solid #cbd5e1; font-weight: 900; font-family: monospace;">${row.stats.attendanceRate}%</td>
              <td style="padding: 4px; border: 1px solid #cbd5e1; font-weight: 900; color: #b45309; font-family: monospace; background: #fffbeb;">⭐ ${row.stats.achievementsCount}</td>
              ${options.daysInfo.map(d => {
                const att = row.attendance[d.dateStr];
                const st = att?.status;
                let bg = '#f8fafc';
                let txt = '-';
                let color = '#94a3b8';
                if (st === 'PRESENT') { bg = '#16a34a'; txt = 'ح'; color = '#ffffff'; }
                else if (st === 'ABSENT') { bg = '#dc2626'; txt = 'غ'; color = '#ffffff'; }
                else if (st === 'LATE') { bg = '#f59e0b'; txt = 'ت'; color = '#0f172a'; }
                else if (st === 'EXCUSED') { bg = '#0284c7'; txt = 'إ'; color = '#ffffff'; }
                return `
                  <td style="padding: 2px; border: 1px solid #cbd5e1;">
                    <div style="width: 20px; height: 20px; line-height: 20px; margin: 0 auto; border-radius: 4px; background: ${bg}; color: ${color}; font-weight: 900; font-size: 10px;">
                      ${txt}
                    </div>
                  </td>
                `;
              }).join('')}
            </tr>
          `).join('')}
        </tbody>
      </table>

      <!-- Signatures Footer -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 32px; padding-top: 16px; border-top: 1px dashed #cbd5e1; font-size: 12px; color: #475569;">
        <div>
          <span>ختم واعتماد الموارد البشرية:</span>
          <div style="margin-top: 8px; border: 1px solid #cbd5e1; border-radius: 8px; width: 140px; height: 50px; text-align: center; line-height: 50px; color: #94a3b8; font-size: 11px;">
            AZAI HR APPROVED
          </div>
        </div>
        <div style="text-align: center;">
          <span>توقيع المدير العام: ___________________</span>
        </div>
        <div style="text-align: left; font-size: 10px; color: #94a3b8;">
          صفحة 1 من 1 • تم استخراج الكشف إلكترونياً عبر منصة AZAI لإدارة المؤسسات
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(container);

  try {
    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
    });

    const imgData = canvas.toDataURL('image/jpeg', 0.95);
    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
    });

    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

    pdf.addImage(imgData, 'JPEG', 0, 5, pdfWidth, pdfHeight);
    pdf.save(`AZAI_Attendance_Sheet_${options.year}_${options.monthName}.pdf`);
  } finally {
    document.body.removeChild(container);
  }
}

/**
 * High-Resolution Professional PDF Exporter for Daily Achievements Log
 */
export async function exportDailyAchievementsPdf(options: PdfAchievementsReportOptions): Promise<void> {
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '1200px';
  container.style.backgroundColor = '#ffffff';
  container.style.padding = '32px';
  container.style.fontFamily = "'Tajawal', 'Cairo', sans-serif";
  container.dir = 'rtl';

  const efficiencyLabel = (eff: string) => {
    switch (eff) {
      case 'EXCELLENT': return 'ممتاز (استثنائي)';
      case 'VERY_GOOD': return 'جيد جداً';
      case 'GOOD': return 'جيد';
      case 'ACCEPTABLE': return 'مقبول';
      default: return 'يحتاج متابعة';
    }
  };

  container.innerHTML = `
    <div style="border: 2px solid #e2e8f0; border-radius: 20px; padding: 28px; background: #ffffff;">
      <!-- Report Header -->
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #fbd700; padding-bottom: 16px; margin-bottom: 20px;">
        <div style="text-align: right;">
          <h1 style="margin: 0; font-size: 24px; font-weight: 900; color: #0f172a;">شركة AZAI - المتجر والمنصة المتكاملة</h1>
          <h2 style="margin: 4px 0 0 0; font-size: 16px; font-weight: 800; color: #b45309;">
            كشف سجل الإنجازات اليومية ومتابعة الأداء لشهر ${options.monthName} ${options.year}
          </h2>
          <p style="margin: 4px 0 0 0; font-size: 12px; color: #64748b;">
            توثيق دقيق لكافة المهام المنجزة، تقييمات الكفاءة والإنتاجية، وملاحظات الإدارة
          </p>
        </div>
        <div style="text-align: left; background: #fefce8; border: 1px solid #fef08a; padding: 12px 18px; border-radius: 14px;">
          <span style="display: block; font-size: 11px; font-weight: 700; color: #854d0e;">تاريخ الطباعة والتصدير:</span>
          <span style="font-size: 13px; font-weight: 900; font-family: monospace; color: #0f172a;">${new Date().toLocaleDateString('ar-SA')}</span>
          <span style="display: block; font-size: 11px; color: #a16207; margin-top: 2px;">
            إجمالي المهام: ${options.stats.total} | نسبة الإنجاز: ${options.stats.completionRate}%
          </span>
        </div>
      </div>

      <!-- Summary KPI Strip -->
      <div style="display: flex; gap: 12px; margin-bottom: 24px;">
        <div style="flex: 1; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px; text-align: center;">
          <span style="font-size: 11px; color: #64748b; font-weight: 700; display: block;">إجمالي المهام المنجزة</span>
          <span style="font-size: 20px; font-weight: 900; color: #0f172a; font-family: monospace;">${options.stats.total}</span>
        </div>
        <div style="flex: 1; background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 12px; padding: 12px; text-align: center;">
          <span style="font-size: 11px; color: #065f46; font-weight: 700; display: block;">نسبة المهام المكتملة</span>
          <span style="font-size: 20px; font-weight: 900; color: #047857; font-family: monospace;">${options.stats.completionRate}%</span>
        </div>
        <div style="flex: 1; background: #fffbeb; border: 1px solid #fde68a; border-radius: 12px; padding: 12px; text-align: center;">
          <span style="font-size: 11px; color: #92400e; font-weight: 700; display: block;">متوسط كفاءة الأداء</span>
          <span style="font-size: 20px; font-weight: 900; color: #b45309; font-family: monospace;">${options.stats.avgRating} / 5.0</span>
        </div>
      </div>

      <!-- Achievements Table -->
      <table style="width: 100%; border-collapse: collapse; font-size: 11px; text-align: right;">
        <thead>
          <tr style="background-color: #f1f5f9; color: #1e293b; border-bottom: 2px solid #cbd5e1;">
            <th style="padding: 10px; border: 1px solid #cbd5e1; width: 90px; text-align: center;">التاريخ</th>
            <th style="padding: 10px; border: 1px solid #cbd5e1; width: 150px;">الموظف والقسم</th>
            <th style="padding: 10px; border: 1px solid #cbd5e1;">وصف وتفاصيل المهام المنجزة</th>
            <th style="padding: 10px; border: 1px solid #cbd5e1; width: 100px; text-align: center;">مستوى الكفاءة</th>
            <th style="padding: 10px; border: 1px solid #cbd5e1; width: 90px; text-align: center;">التقييم</th>
            <th style="padding: 10px; border: 1px solid #cbd5e1; width: 80px; text-align: center;">الحالة</th>
          </tr>
        </thead>
        <tbody>
          ${options.items.map((item, idx) => `
            <tr style="background: ${idx % 2 === 1 ? '#f8fafc' : '#ffffff'}; border-bottom: 1px solid #e2e8f0;">
              <td style="padding: 8px; border: 1px solid #cbd5e1; text-align: center; font-family: monospace; font-weight: 700; color: #334155;">
                ${item.dateString}
              </td>
              <td style="padding: 8px; border: 1px solid #cbd5e1;">
                <div style="font-weight: 900; color: #0f172a;">${item.employeeName}</div>
                <div style="font-size: 9px; color: #64748b;">${item.jobTitle} • ${item.department}</div>
              </td>
              <td style="padding: 8px; border: 1px solid #cbd5e1; line-height: 1.5; color: #1e293b;">
                <div style="font-weight: 700;">${item.description}</div>
                ${item.managerNotes ? `<div style="margin-top: 4px; font-size: 10px; color: #92400e; background: #fefce8; padding: 4px 8px; border-radius: 6px;">ملاحظات الإدارة: ${item.managerNotes}</div>` : ''}
              </td>
              <td style="padding: 8px; border: 1px solid #cbd5e1; text-align: center;">
                <span style="display: inline-block; padding: 3px 6px; border-radius: 6px; font-weight: 700; font-size: 10px; background: #e0f2fe; color: #0369a1;">
                  ${efficiencyLabel(item.efficiency)}
                </span>
              </td>
              <td style="padding: 8px; border: 1px solid #cbd5e1; text-align: center; color: #d97706; font-size: 11px;">
                ${'★'.repeat(item.rating || 5)}
              </td>
              <td style="padding: 8px; border: 1px solid #cbd5e1; text-align: center;">
                <span style="font-weight: 800; font-size: 10px; color: ${item.status === 'COMPLETED' ? '#15803d' : '#4338ca'};">
                  ${item.status === 'COMPLETED' ? 'مكتمل' : 'معتمد'}
                </span>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <!-- Signatures Footer -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 32px; padding-top: 16px; border-top: 1px dashed #cbd5e1; font-size: 12px; color: #475569;">
        <div>
          <span>ختم واعتماد الموارد البشرية:</span>
          <div style="margin-top: 8px; border: 1px solid #cbd5e1; border-radius: 8px; width: 140px; height: 50px; text-align: center; line-height: 50px; color: #94a3b8; font-size: 11px;">
            AZAI HR APPROVED
          </div>
        </div>
        <div style="text-align: center;">
          <span>توقيع المشرف العام: ___________________</span>
        </div>
        <div style="text-align: left; font-size: 10px; color: #94a3b8;">
          وثيقة رسمية صادرة من نظام الموارد البشرية - شركة AZAI
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(container);

  try {
    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
    });

    const imgData = canvas.toDataURL('image/jpeg', 0.95);
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

    pdf.addImage(imgData, 'JPEG', 0, 5, pdfWidth, pdfHeight);
    pdf.save(`AZAI_Daily_Achievements_${options.year}_${options.monthName}.pdf`);
  } finally {
    document.body.removeChild(container);
  }
}
