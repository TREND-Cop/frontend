import React, { createContext, useContext, useState, useMemo, useEffect, useCallback } from 'react';
import { Review } from '../constants/reviews.config';
import {
  MOCK_SAMPLE_STAFF_REVIEWS,
} from '../constants/staffReviews.config';
import { trendApi, getAuthToken, extractArray } from '../api/trendApi';
import { useStaffLoginStore } from './StaffLoginContext';

export interface StaffReviewsContextType {
  reviews: Review[];
  refreshReviews: () => Promise<void>;
  // Staff reviews are read-only; no postReply, no reportReview
}

const StaffReviewsContext = createContext<StaffReviewsContextType | undefined>(undefined);

export const StaffReviewsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { verifiedCode } = useStaffLoginStore();
  // Seeds sample reviews from MOCK_SAMPLE_STAFF_REVIEWS as fallback until live reviews exist
  const [reviews, setReviews] = useState<Review[]>(() => {
    return MOCK_SAMPLE_STAFF_REVIEWS && MOCK_SAMPLE_STAFF_REVIEWS.length > 0
      ? MOCK_SAMPLE_STAFF_REVIEWS
      : [];
  });

  const refreshReviews = useCallback(async () => {
    try {
      const token = await getAuthToken('staff');
      if (!token) return;
      const res = await trendApi.staff.getStats();
      if (!res.ok || !res.data) return;
      const rows = extractArray<any>(res.data, ['reviews']);
      if (rows.length === 0) return;

      const mapped: Review[] = rows.map((r: any, idx: number) => ({
        id: String(r.id || `staff-review-${idx}`),
        client: {
          name: r.client_name || r.client || 'Client',
          photoUri: r.client_image || null,
          isVerified: true,
        },
        text: r.comment || '',
        images: Array.isArray(r.images) ? r.images : [],
        createdAt: r.created_at || new Date().toISOString(),
        ...(r.reply && String(r.reply).trim().length > 0
          ? {
              reply: {
                text: String(r.reply).trim(),
                createdAt: r.reply_at || r.created_at || new Date().toISOString(),
              },
            }
          : {}),
      }));
      if (mapped.length > 0) {
        setReviews(mapped);
      }
    } catch {
      // Keep fallback reviews intact if offline
    }
  }, []);

  useEffect(() => {
    refreshReviews();
  }, [refreshReviews, verifiedCode]);

  const value = useMemo(
    () => ({
      reviews,
      refreshReviews,
    }),
    [reviews, refreshReviews]
  );

  return (
    <StaffReviewsContext.Provider value={value}>
      {children}
    </StaffReviewsContext.Provider>
  );
};

export function useStaffReviews(): StaffReviewsContextType {
  const context = useContext(StaffReviewsContext);
  if (!context) {
    // Provide safe empty fallback if used outside provider
    return { reviews: [], refreshReviews: async () => {} };
  }
  return context;
}
