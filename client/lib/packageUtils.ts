import { ClientPackageDetails } from '@shared/types';

export const parseClientPackageDetails = (
  notes?: string | null, 
  fallbackStartDate?: string | null, 
  fallbackEndDate?: string | null
): ClientPackageDetails => {
  const defaultPackage: ClientPackageDetails = {
    packageName: 'الباقة المخصصة',
    designsCount: 12,
    reelsCount: 6,
    adsCount: 2,
    startDate: fallbackStartDate ? fallbackStartDate.split('T')[0] : new Date().toISOString().split('T')[0],
    endDate: fallbackEndDate ? fallbackEndDate.split('T')[0] : new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString().split('T')[0],
  };

  if (!notes) return defaultPackage;

  try {
    const parsed = JSON.parse(notes);
    if (parsed && typeof parsed === 'object') {
      return {
        packageName: parsed.packageName || parsed.package_name || defaultPackage.packageName,
        designsCount: Number(parsed.designsCount ?? parsed.designs_count ?? defaultPackage.designsCount),
        reelsCount: Number(parsed.reelsCount ?? parsed.reels_count ?? defaultPackage.reelsCount),
        adsCount: Number(parsed.adsCount ?? parsed.ads_count ?? defaultPackage.adsCount),
        startDate: parsed.startDate || parsed.start_date || defaultPackage.startDate,
        endDate: parsed.endDate || parsed.end_date || defaultPackage.endDate,
        customNotes: parsed.customNotes || parsed.custom_notes || parsed.userNotes || '',
      };
    }
  } catch {
    // If notes is plain text, preserve it as customNotes
    return {
      ...defaultPackage,
      customNotes: notes,
    };
  }

  return defaultPackage;
};

export const serializeClientPackageDetails = (details: ClientPackageDetails): string => {
  return JSON.stringify({
    packageName: details.packageName.trim(),
    designsCount: Number(details.designsCount) || 0,
    reelsCount: Number(details.reelsCount) || 0,
    adsCount: Number(details.adsCount) || 0,
    startDate: details.startDate,
    endDate: details.endDate,
    customNotes: details.customNotes?.trim() || '',
  });
};
