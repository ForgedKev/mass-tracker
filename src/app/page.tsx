'use client';

import React, { useState } from 'react';
import { TabId } from '@/types/tracker';
import { useTracker } from '@/context/TrackerContext';
import { AppShell } from '@/components/AppShell';
import { WorkoutsTab } from '@/components/WorkoutsTab';
import { CardioTab } from '@/components/CardioTab';
import { BodyCompTab } from '@/components/BodyCompTab';
import { AnalyticsTab } from '@/components/AnalyticsTab';
import { ProgressGalleryTab } from '@/components/ProgressGalleryTab';

export default function HomePage() {
  const { isHydrated } = useTracker();
  const [activeTab, setActiveTab] = useState<TabId>('workouts');

  return (
    <AppShell activeTab={activeTab} onTabChange={setActiveTab}>
      {!isHydrated ? (
        <div className="space-y-4 py-8">
          <div className="h-28 animate-pulse rounded-2xl border border-subtle bg-surface" />
          <div className="h-64 animate-pulse rounded-2xl border border-subtle bg-surface" />
        </div>
      ) : (
        <>
          {activeTab === 'workouts' && <WorkoutsTab />}
          {activeTab === 'cardio' && <CardioTab />}
          {activeTab === 'body' && <BodyCompTab />}
          {activeTab === 'analytics' && <AnalyticsTab />}
          {activeTab === 'gallery' && <ProgressGalleryTab />}
        </>
      )}
    </AppShell>
  );
}
