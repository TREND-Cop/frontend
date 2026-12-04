import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { trendApi, ProviderAuthRole } from '../api/trendApi';

export const DEFAULT_AI_FLAGGED_NOTICE =
  'One image has been flagged because it looks AI-generated. Our moderation team will inspect it in less than a minute — you can continue uploading your other photos.';

function AlertTriangleIcon({ size = 18, color = '#B45309' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 2L1 21h22L12 2z"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M12 9v4" stroke={color} strokeWidth="2" strokeLinecap="round" />
      <Circle cx="12" cy="17" r="1.2" fill={color} />
    </Svg>
  );
}

export async function uploadAndScanProviderPhoto(
  localUri: string,
  filename: string,
  context: 'salon_photo' | 'service_photo' | 'portfolio_photo' = 'service_photo',
  role: ProviderAuthRole = 'business'
): Promise<{
  ok: boolean;
  url?: string;
  flagged: boolean;
  notice?: string;
}> {
  if (!localUri) return { ok: false, flagged: false };
  if (/^https?:\/\//i.test(localUri)) {
    return { ok: true, url: localUri, flagged: false };
  }

  let up = await trendApi.uploads.uploadMedia(
    localUri,
    filename,
    'image/jpeg',
    role,
    context,
    { suppressNotice: true }
  );
  if (!up.ok && up.status === 0) {
    await new Promise((r) => setTimeout(r, 700));
    up = await trendApi.uploads.uploadMedia(
      localUri,
      filename,
      'image/jpeg',
      role,
      context,
      { suppressNotice: true }
    );
  }

  const remoteUrl = up.data?.url || up.data?.secure_url;
  const flagged = Boolean(
    up.ok && (up.data?.flagged || up.data?.moderation_status === 'pending_review')
  );
  return {
    ok: Boolean(up.ok && remoteUrl),
    url: remoteUrl,
    flagged,
    notice: flagged ? up.data?.notice || DEFAULT_AI_FLAGGED_NOTICE : undefined,
  };
}

export interface AiFlaggedNoticeBannerProps {
  message: string | null;
  onDismiss: () => void;
  style?: ViewStyle;
}

export const AiFlaggedNoticeBanner: React.FC<AiFlaggedNoticeBannerProps> = ({
  message,
  onDismiss,
  style,
}) => {
  if (!message) return null;

  return (
    <View style={[styles.banner, style]} accessibilityRole="alert">
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <AlertTriangleIcon size={18} color="#B45309" />
          <Text style={styles.title}>Photo Flagged for Quick Review</Text>
        </View>
        <TouchableOpacity
          onPress={onDismiss}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="Dismiss notice"
        >
          <Text style={styles.dismissText}>Dismiss</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.body}>{message}</Text>
    </View>
  );
};

export default AiFlaggedNoticeBanner;

const styles = StyleSheet.create({
  banner: {
    width: '100%',
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F59E0B',
    padding: 14,
    marginTop: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    marginRight: 8,
  },
  title: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_600SemiBold',
    fontSize: 14,
    fontWeight: '600',
    color: '#92400E',
    includeFontPadding: false,
  },
  dismissText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontSize: 12,
    fontWeight: '500',
    color: '#B45309',
    includeFontPadding: false,
  },
  body: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: '#78350F',
    includeFontPadding: false,
  },
});
