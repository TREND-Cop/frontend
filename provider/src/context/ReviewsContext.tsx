import React, { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react';
import {
  Review,
  DEV_SAMPLE_REVIEWS,
  MOCK_SAMPLE_REVIEWS,
  POST_REPLY_MOCK_MS,
  REPORT_SUBMIT_MOCK_MS,
  ReportSubmission,
} from '../constants/reviews.config';
import { trendApi, getAuthToken, extractArray } from '../api/trendApi';

export interface ReviewsContextType {
  reviews: Review[];
  refreshReviews: () => Promise<void>;
  addReply: (reviewId: string, text: string) => void;
  postReply: (reviewId: string, text: string) => Promise<void>;
  reportReview: (submission: ReportSubmission) => Promise<void>;
  getReviewById: (id: string) => Review | undefined;
  resetReviews: () => void;
}

const ReviewsContext = createContext<ReviewsContextType | undefined>(undefined);

export const ReviewsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Seeds with MOCK_SAMPLE_REVIEWS as fallback until live reviews exist
  const [reviews, setReviews] = useState<Review[]>(() => {
    return MOCK_SAMPLE_REVIEWS && MOCK_SAMPLE_REVIEWS.length > 0 ? MOCK_SAMPLE_REVIEWS : [];
  });
  const [reportedReviews, setReportedReviews] = useState<ReportSubmission[]>([]);

  const refreshReviews = useCallback(async () => {
    try {
      const token = await getAuthToken('business');
      if (!token) return;
      const res = await trendApi.business.listReviews();
      if (!res.ok || !res.data) return;
      const rows = extractArray<any>(res.data, ['reviews']);
      if (rows.length === 0) return;

      const mapped: Review[] = rows.map((r: any, idx: number) => ({
        id: String(r.id || `remote-review-${idx}`),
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
      // Keep existing reviews resilient if offline
    }
  }, []);

  useEffect(() => {
    refreshReviews();
  }, [refreshReviews]);

  const addReply = useCallback((reviewId: string, text: string) => {
    setReviews((prev) =>
      prev.map((r) => {
        if (r.id !== reviewId) return r;
        return {
          ...r,
          reply: {
            text: text.trim(),
            createdAt: new Date().toISOString(),
          },
        };
      })
    );
  }, []);

  const postReply = useCallback(
    async (reviewId: string, text: string): Promise<void> => {
      const trimmed = text.trim();
      try {
        const token = await getAuthToken('business');
        if (token && !reviewId.startsWith('rev-')) {
          await trendApi.business.replyReview(reviewId, trimmed).catch(() => null);
        } else {
          await new Promise((resolve) => setTimeout(resolve, POST_REPLY_MOCK_MS));
        }
      } catch {
        // Keep local reply resilient if offline
      }
      addReply(reviewId, trimmed);
    },
    [addReply]
  );

  /**
   * Stub for submitting an abusive comment report
   */
  const reportReview = useCallback(
    async (submission: ReportSubmission): Promise<void> => {
      await new Promise((resolve) => setTimeout(resolve, REPORT_SUBMIT_MOCK_MS));
      setReportedReviews((prev) => [...prev, submission]);
    },
    []
  );

  const getReviewById = useCallback(
    (id: string): Review | undefined => {
      return reviews.find((r) => r.id === id);
    },
    [reviews]
  );

  const resetReviews = useCallback(() => {
    setReviews(DEV_SAMPLE_REVIEWS ? MOCK_SAMPLE_REVIEWS : []);
    setReportedReviews([]);
  }, []);

  const value = useMemo(
    () => ({
      reviews,
      refreshReviews,
      addReply,
      postReply,
      reportReview,
      getReviewById,
      resetReviews,
    }),
    [reviews, refreshReviews, addReply, postReply, reportReview, getReviewById, resetReviews]
  );

  return <ReviewsContext.Provider value={value}>{children}</ReviewsContext.Provider>;
};

/**
 * Hook to access Reviews state and actions
 * TODO (Backend): Connect to real backend query
 */
export function useReviews(): ReviewsContextType {
  const context = useContext(ReviewsContext);
  if (!context) {
    throw new Error('useReviews must be used within a ReviewsProvider');
  }
  return context;
}
