import React, { useState } from 'react';
import useSWR from 'swr';
import { useAuth } from '@client/context/AuthContext';
import { lmsService } from '@client/services/lmsService';
import { GraduationCap, PlayCircle, BookOpen, Clock, Calendar, ArrowRight, Award, Sparkles, CheckCircle2, X, RefreshCw } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import CertificateViewer from '@client/components/lms/CertificateViewer';
import { VideoThumbnail } from '@client/components/media/VideoThumbnail';
import { SeoHead } from '@client/components/SeoHead';
import { Portal } from '@client/components/Portal';
import { fetchApi } from '@client/services/api';

export const MyCourses: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [selectedCourseForCert, setSelectedCourseForCert] = useState<any | null>(null);
  const [certData, setCertData] = useState<any | null>(null);
  const [loadingCert, setLoadingCert] = useState<boolean>(false);

  const openCertificateModal = async (course: any) => {
    setSelectedCourseForCert(course);
    setLoadingCert(true);
    setCertData(null);
    try {
      const data = await fetchApi(`/lms/completion/status/${course.id}`, { _skipCache: true });
      if (data?.issuedCertificate) {
        setCertData({
          ...data.issuedCertificate,
          studentName: data.issuedCertificate.studentName || user?.name || "الطالب المكتمل",
          courseTitle: course.title,
        });
      } else {
        setCertData({
          studentName: user?.name || "الطالب المكتمل",
          courseTitle: course.title,
          completionDate: new Date().toISOString().split('T')[0],
          status: "VALID",
        });
      }
    } catch (err) {
      console.error("Failed to load certificate data", err);
      setCertData({
        studentName: user?.name || "الطالب المكتمل",
        courseTitle: course.title,
        completionDate: new Date().toISOString().split('T')[0],
        status: "VALID",
      });
    } finally {
      setLoadingCert(false);
    }
  };

  const { data, isLoading, error, mutate } = useSWR(
    user ? '/lms/my-courses' : null,
    () => lmsService.getMyCourses(),
    {
      revalidateOnFocus: false,
      dedupingInterval: 15000
    }
  );

  const enrollments = data?.enrollments || [];

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 space-y-4 text-neutral-100" dir="rtl">
        <div className="w-12 h-12 border-4 border-[#fbd700] border-t-transparent rounded-full animate-spin"></div>
        <p className="text-neutral-400 font-bold text-sm">جاري تحميل دوراتك التعليمية...</p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center space-y-5 text-neutral-100" dir="rtl">
        <div className="w-16 h-16 bg-rose-950/40 text-rose-400 rounded-3xl mx-auto flex items-center justify-center border border-rose-800/60 shadow-sm">
          <GraduationCap className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h3 className="text-xl font-black text-white">تعذر تحميل الدورات التدريبية</h3>
          <p className="text-sm text-neutral-400 font-medium">حدث خطأ أثناء محاولة جلب بيانات الدورات. يرجى التحقق من اتصالك بالإنترنت وإعادة المحاولة.</p>
        </div>
        <button
          type="button"
          onClick={() => mutate()}
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#fbd700] hover:bg-[#e5c400] text-black font-bold text-sm rounded-2xl shadow-md transition-all cursor-pointer"
        >
          <RefreshCw className="w-4 h-4 text-black" />
          <span>إعادة المحاولة الآن</span>
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 text-neutral-100" dir="rtl">
      <SeoHead title="دوراتي التدريبية" robots="noindex, nofollow" />
      {/* Header Banner */}
      <div className="bg-[#141414] rounded-[2.5rem] p-8 md:p-10 text-white relative overflow-hidden shadow-xl border border-neutral-800">
        <div className="absolute top-0 left-0 w-96 h-96 bg-[#fbd700]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-10 right-10 w-72 h-72 bg-[#fbd700]/5 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#fbd700]/15 border border-[#fbd700]/30 text-[#fbd700] text-xs font-bold backdrop-blur-md">
              <Sparkles className="w-4 h-4 text-[#fbd700]" />
              <span>منصة التعلم المستمر LMS</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight text-white">
              دوراتي التدريبية
            </h1>
            <p className="text-neutral-400 text-sm md:text-base leading-relaxed font-medium">
              استعرض الدورات والبرامج الرقمية المشترك بها، وتابع دروسك وفيديوهاتك الحصرية مع التفعيل الفوري.
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0 bg-[#0e0e0e]/80 backdrop-blur-md p-4 rounded-2xl border border-neutral-800">
            <div className="w-12 h-12 bg-[#fbd700]/10 rounded-xl flex items-center justify-center border border-[#fbd700]/30">
              <GraduationCap className="w-6 h-6 text-[#fbd700]" />
            </div>
            <div>
              <div className="text-2xl font-black font-mono text-[#fbd700]">{enrollments.length}</div>
              <div className="text-xs text-neutral-300 font-bold">دورة نشطة في حسابك</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      {enrollments.length === 0 ? (
        <div className="bg-[#141414] rounded-[2.5rem] p-16 text-center border border-neutral-800 shadow-xl space-y-6">
          <div className="w-24 h-24 bg-[#0e0e0e] rounded-3xl mx-auto flex items-center justify-center border border-neutral-800">
            <GraduationCap className="w-12 h-12 text-[#fbd700]" />
          </div>
          <div className="max-w-md mx-auto space-y-2">
            <h3 className="text-2xl font-black text-white">لم تشترك في أي دورة بعد</h3>
            <p className="text-neutral-400 text-sm font-medium">
              تصفح دليل الدورات التعليمية المتاحة واشترك الآن للوصول المباشر لكافة الدروس والفيديوهات المحمية.
            </p>
          </div>
          <Link
            to="/courses"
            className="inline-flex items-center gap-3 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black px-8 py-4 rounded-2xl transition-all shadow-md hover:scale-[1.02]"
          >
            <span>استكشاف الدورات التعليمية</span>
            <ArrowRight className="w-5 h-5 rtl:rotate-180" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {enrollments.map((course: any, idx: number) => {
            const levelLabel = 
              course.level === 'BEGINNER' ? 'مبتدئ' :
              course.level === 'INTERMEDIATE' ? 'متوسط' : 'متقدم';

            return (
              <motion.div
                key={course.id || idx}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className="bg-[#141414] rounded-[2rem] border border-neutral-800 overflow-hidden shadow-lg hover:shadow-2xl hover:border-[#fbd700]/50 transition-all flex flex-col group"
              >
                {/* Thumbnail */}
                <div className="relative aspect-video bg-[#0e0e0e] overflow-hidden">
                  <VideoThumbnail
                    src={course.thumbnail}
                    title={course.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
                  
                  <div className="absolute top-3 right-3 flex items-center gap-2">
                    {(() => {
                      const status = course.status;
                      if (status === "ACTIVE") {
                        return (
                          <span className="bg-emerald-950/80 backdrop-blur-md text-emerald-300 px-3 py-1 rounded-full text-xs font-bold border border-emerald-800/60 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>نشط ومصرح</span>
                          </span>
                        );
                      } else if (status === "GRACE_PERIOD") {
                        return (
                          <span className="bg-blue-950/80 backdrop-blur-md text-blue-300 px-3 py-1 rounded-full text-xs font-bold border border-blue-800/60 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            <span>فترة سماح</span>
                          </span>
                        );
                      } else if (status === "PENDING_PAYMENT") {
                        return (
                          <span className="bg-[#fbd700]/90 backdrop-blur-md text-black px-3 py-1 rounded-full text-xs font-bold border border-[#fbd700] flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            <span>بانتظار الدفع</span>
                          </span>
                        );
                      } else if (status === "SUSPENDED") {
                        return (
                          <span className="bg-rose-950/80 backdrop-blur-md text-rose-300 px-3 py-1 rounded-full text-xs font-bold border border-rose-800/60 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            <span>موقوف مؤقتاً</span>
                          </span>
                        );
                      } else if (status === "CANCELLED") {
                        return (
                          <span className="bg-neutral-800/90 backdrop-blur-md text-neutral-300 px-3 py-1 rounded-full text-xs font-bold border border-neutral-700 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            <span>اشتراك ملغى</span>
                          </span>
                        );
                      } else {
                        return (
                          <span className="bg-amber-950/80 backdrop-blur-md text-amber-300 px-3 py-1 rounded-full text-xs font-bold border border-amber-800/60 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            <span>منتهي الصلاحية</span>
                          </span>
                        );
                      }
                    })()}
                    <span className="bg-[#0e0e0e]/80 backdrop-blur-md text-neutral-300 px-3 py-1 rounded-full text-xs font-bold border border-neutral-700">
                      {levelLabel}
                    </span>
                  </div>

                  <div className="absolute bottom-3 right-3 left-3 flex items-center justify-between text-white text-xs font-bold">
                    <span className="flex items-center gap-1 text-neutral-300">
                      <BookOpen className="w-4 h-4 text-[#fbd700]" />
                      <span>{course.totalModulesCount || 0} وحدات تعليمية</span>
                    </span>
                    <span className="flex items-center gap-1 text-neutral-300">
                      <PlayCircle className="w-4 h-4 text-[#fbd700]" />
                      <span>{course.totalLessonsCount || 0} درساً</span>
                    </span>
                  </div>
                </div>

                {/* Body */}
                <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <h3 className="text-xl font-black text-white group-hover:text-[#fbd700] transition-colors line-clamp-1 leading-snug">
                      {course.title}
                    </h3>

                    {/* Progress Bar & Status */}
                    <div className="space-y-1.5 p-3 bg-[#0e0e0e] rounded-xl border border-neutral-800">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-neutral-300 flex items-center gap-1">
                          {course.isCompleted ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 text-[#fbd700]" />
                          )}
                          <span>{course.isCompleted ? "مكتمل بنجاح" : "نسبة التقدم:"}</span>
                        </span>
                        <span className={`font-mono ${course.isCompleted ? "text-emerald-400 font-extrabold" : "text-[#fbd700] font-extrabold"}`}>
                          {course.progressPercentage || 0}% ({course.completedLessonsCount || 0}/{course.totalLessonsCount || 0} درساً)
                        </span>
                      </div>
                      <div className="w-full h-2 bg-neutral-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-500 rounded-full ${
                            course.isCompleted ? "bg-emerald-500" : "bg-[#fbd700]"
                          }`}
                          style={{ width: `${course.progressPercentage || 0}%` }}
                        />
                      </div>
                    </div>

                    {course.description && (
                      <p className="text-xs text-neutral-400 line-clamp-2 font-medium leading-relaxed">
                        {course.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-neutral-800 flex flex-col gap-2.5 text-xs text-neutral-400 font-bold">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-[#fbd700]" />
                        <span>تاريخ الاشتراك:</span>
                      </div>
                      <span className="text-neutral-200 font-extrabold">
                        {course.enrolledAt ? new Date(course.enrolledAt).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' }) : 'نشط'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-neutral-800/80">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-neutral-500" />
                        <span>صلاحية الاشتراك:</span>
                      </div>
                      {course.expiresAt ? (
                        (() => {
                          const expDate = new Date(course.expiresAt);
                          const isExpired = expDate < new Date();
                          const daysLeft = Math.ceil((expDate.getTime() - Date.now()) / (1000 * 3600 * 24));
                          
                          if (isExpired) {
                            return (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-rose-950/60 text-rose-400 border border-rose-800/60">
                                <span>انتهى الاشتراك ({expDate.toLocaleDateString('ar-EG')})</span>
                              </span>
                            );
                          }
                          if (daysLeft <= 7) {
                            return (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-950/60 text-amber-400 border border-amber-800/60 animate-pulse">
                                <span>ينتهي قريباً ({daysLeft} أيام)</span>
                              </span>
                            );
                          }
                          return (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-neutral-800 text-neutral-300 border border-neutral-700">
                              <span>حتى {expDate.toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                            </span>
                          );
                        })()
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-950/60 text-emerald-400 border border-emerald-800/60">
                          <Award className="w-3 h-3 text-emerald-400" />
                          <span>اشتراك مدى الحياة (وصول غير محدود)</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Direct Action Buttons */}
                  <div className="space-y-2">
                    <Link
                      to={`/courses/${course.slug || course.id}`}
                      className="w-full py-3 bg-[#0e0e0e] hover:bg-[#1a1a1a] text-[#fbd700] font-bold text-sm rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 border border-[#fbd700]/30 hover:border-[#fbd700]"
                    >
                      <PlayCircle className="w-4 h-4 text-[#fbd700]" />
                      <span>{course.isCompleted ? "مراجعة دروس الدورة" : "متابعة التعلم والانتقال للدروس"}</span>
                    </Link>

                    {course.isCompleted && (
                      <button
                        onClick={() => openCertificateModal(course)}
                        className="w-full py-2.5 bg-[#fbd700] hover:bg-[#e5c400] text-black font-black text-xs rounded-xl transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Award className="w-4 h-4 text-black" />
                        <span>عرض وتحميل الشهادة المعتمدة</span>
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* UNIFIED CERTIFICATE VIEWER MODAL */}
      {selectedCourseForCert && (
        <Portal>
          <div className="fixed inset-0 z-[99995] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 md:p-8 overflow-y-auto print:p-0 print:bg-white print:static">
            <div className="bg-[#141414] rounded-3xl max-w-4xl w-full p-6 space-y-6 shadow-2xl relative border border-neutral-800 print:p-0 print:shadow-none print:max-w-none">
              <div className="flex items-center justify-between border-b border-neutral-800 pb-4 print:hidden">
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#fbd700]" />
                  <h3 className="font-extrabold text-white text-lg">
                    معاينة الشهادة الرسمية المعتمدة - {selectedCourseForCert.title}
                  </h3>
                </div>
                <button
                  onClick={() => {
                    setSelectedCourseForCert(null);
                    setCertData(null);
                  }}
                  className="p-2 hover:bg-neutral-800 text-neutral-400 hover:text-white rounded-full transition-all cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {loadingCert ? (
                <div className="p-12 text-center space-y-3">
                  <RefreshCw className="w-8 h-8 animate-spin text-[#fbd700] mx-auto" />
                  <p className="text-sm text-neutral-400 font-bold">جاري تحميل وثيقة الشهادة المعتمدة...</p>
                </div>
              ) : (
                <CertificateViewer
                  certificate={certData}
                  variant="modal"
                  showActions={true}
                  showStatusBanner={true}
                  showShareOption={true}
                />
              )}

              <div className="flex justify-end pt-2 border-t border-neutral-800 print:hidden">
                <button
                  onClick={() => {
                    setSelectedCourseForCert(null);
                    setCertData(null);
                  }}
                  className="px-6 py-2.5 bg-neutral-800 hover:bg-neutral-700 text-white font-bold text-xs rounded-xl transition-all cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
};
