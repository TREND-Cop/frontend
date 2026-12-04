import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '../../utils/safeNavigation';
import { ArrowLeft } from 'lucide-react-native';
import { ShareIcon } from '../../components/ShareIcon';
import { theme } from '../../constants/theme';
import { useLiveCatalog } from '../../hooks/useLiveCatalog';
import { HorizontalSeeAllCard } from '../../components/ui/HorizontalSeeAllCard';
import { NativeDockSpacer } from '../../components/ui/NativeDockSpacer';
import { shareStore } from '../../utils/shareStore';

const SECTION_META: Record<string, { title: string; keywords: string[] }> = {
  'havana-body-work': { title: 'Body & Wellness', keywords: ['massage', 'spa', 'body', 'scrub', 'therapy', 'facial'] },
  'hair-removal': { title: 'Hair Removal Treatments', keywords: ['wax', 'removal', 'laser', 'thread'] },
  'special-ladies': { title: 'Special For The Ladies', keywords: ['women', 'female', 'lady', 'braid', 'nail', 'makeup', 'lash', 'wig'] },
  'beauty-plus': { title: 'Beauty Plus', keywords: ['makeup', 'lash', 'brow', 'nail', 'facial', 'skin'] },
  'non-surgical': { title: 'Non-Surgical Aesthetic', keywords: ['aesthetic', 'skin', 'facial', 'peel'] },
  'premium-ladies': { title: 'Premium Ladies Looks', keywords: ['women', 'female', 'hair', 'makeup', 'nail'] },
  'male-aesthetic': { title: 'Male Grooming', keywords: ['men', 'male', 'barber', 'fade', 'shave', 'beard'] },
};

export default function SeeAllScreen() {
  const safeRouter = useSafeRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { feedCards, isLoading } = useLiveCatalog();

  const meta = (id && SECTION_META[id]) || {
    title: id ? String(id).replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'All Services',
    keywords: [],
  };

  const filteredItems = useMemo(() => {
    if (meta.keywords.length === 0) return feedCards;
    return feedCards.filter((item) => {
      const hay = `${item.category} ${item.title} ${item.audience} ${item.description}`.toLowerCase();
      return meta.keywords.some((kw) => hay.includes(kw));
    });
  }, [feedCards, meta.keywords]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => (safeRouter.canGoBack() ? safeRouter.back() : safeRouter.replace('/home' as any))}
        >
          <ArrowLeft size={24} color={theme.colors.barberPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {meta.title}
        </Text>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() =>
            shareStore.openShare({
              title: meta.title,
              status: 'Available',
              statusColor: 'rgba(12, 121, 12, 0.96)',
              url: `https://trend.org.ng/see-all/${id || 'all'}`,
            })
          }
        >
          <ShareIcon size={24} color="#141B34" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={styles.scrollContent}>
        {filteredItems.length === 0 && !isLoading ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No services in {meta.title} yet</Text>
            <Text style={styles.emptySub}>
              Verified salons offering these services will appear here as soon as they go live.
            </Text>
          </View>
        ) : (
          filteredItems.map((item) => (
            <HorizontalSeeAllCard
              key={item.id}
              item={item}
              showFavorite={false}
              onPress={() => {
                safeRouter.push({
                  pathname: '/professional/style-details',
                  params: {
                    id: item.serviceId,
                    serviceId: item.serviceId,
                    name: item.title,
                    title: item.title,
                    serviceName: item.title,
                    price: `₦${item.price.toLocaleString()}`,
                    rating: item.rating ? item.rating.toString() : '',
                    duration: item.duration,
                    category: item.category,
                    salonName: item.salonName,
                    salonId: item.businessId,
                    location: item.location,
                    image: item.image,
                    images: JSON.stringify(item.images || []),
                  },
                } as any);
              }}
            />
          ))
        )}
      </ScrollView>
      <NativeDockSpacer />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(235, 235, 245, 0.96)',
    backgroundColor: '#FFFFFF',
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...theme.typography.h2Med,
    color: theme.colors.barberPrimary,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
    gap: 16,
  },
  emptyBox: {
    marginTop: 24,
    padding: 24,
    borderRadius: 16,
    backgroundColor: '#F7F7F9',
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000814',
  },
  emptySub: {
    fontSize: 14,
    color: 'rgba(96, 96, 102, 0.96)',
    textAlign: 'center',
    lineHeight: 20,
  },
});
