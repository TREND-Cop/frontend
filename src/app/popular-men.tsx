import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSafeRouter } from '../utils/safeNavigation';
import { ArrowLeft } from 'lucide-react-native';
import { ShareIcon } from '../components/ShareIcon';
import { theme } from '../constants/theme';
import { useLiveCatalog } from '../hooks/useLiveCatalog';
import { HorizontalSeeAllCard } from '../components/ui/HorizontalSeeAllCard';
import { NativeDockSpacer } from '../components/ui/NativeDockSpacer';
import { shareStore } from '../utils/shareStore';

export default function PopularMenScreen() {
  const safeRouter = useSafeRouter();
  const { feedCards, isLoading } = useLiveCatalog();

  const menServices = useMemo(
    () =>
      feedCards.filter((c) => {
        const hay = `${c.category} ${c.title} ${c.audience}`.toLowerCase();
        return (
          hay.includes('men') ||
          hay.includes('male') ||
          hay.includes('barber') ||
          hay.includes('fade') ||
          hay.includes('shave') ||
          hay.includes('beard') ||
          hay.includes('hair cut') ||
          hay.includes('haircut')
        );
      }),
    [feedCards]
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => (safeRouter.canGoBack() ? safeRouter.back() : safeRouter.replace('/home' as any))}
        >
          <ArrowLeft size={24} color={theme.colors.barberPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Popular Amongst Men</Text>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() =>
            shareStore.openShare({
              title: 'Popular Amongst Men',
              status: 'Available',
              statusColor: 'rgba(12, 121, 12, 0.96)',
              url: 'https://trend.org.ng/popular-men',
            })
          }
        >
          <ShareIcon size={24} color="#141B34" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={styles.scrollContent}>
        {menServices.length === 0 && !isLoading ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No men's services published yet</Text>
            <Text style={styles.emptySub}>
              Verified barbershops and men's grooming studios will appear here as soon as they publish services.
            </Text>
          </View>
        ) : (
          menServices.map((item) => (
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
