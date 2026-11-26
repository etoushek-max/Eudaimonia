// Zoom in on one life-map area (?area=Body). Pushed on top of the tabs, from Today or Settings.
import { router, useLocalSearchParams } from 'expo-router';

import { AreaDetailForm } from '@/components/area-detail-form';
import { ThemedText } from '@/components/themed-text';
import { Screen } from '@/components/ui';
import { AREA_PARTS, latestDetails } from '@/lib/area-detail';
import { HOME } from '@/lib/routes';
import { useStore } from '@/state/store';

export default function ZoomScreen() {
  const { area } = useLocalSearchParams<{ area?: string }>();
  const { data, loaded, addAreaDetail } = useStore();
  if (!loaded) return <Screen underHeader>{null}</Screen>;

  const leave = () => (router.canGoBack() ? router.back() : router.navigate(HOME));

  // The area comes from the URL, so only areas with defined parts are accepted.
  if (!area || !(area in AREA_PARTS)) {
    return (
      <Screen underHeader>
        <ThemedText>That area can’t be broken down yet.</ThemedText>
      </Screen>
    );
  }

  return (
    <Screen underHeader>
      <AreaDetailForm
        key={area}
        area={area}
        overall={data.lifeMaps.at(-1)?.scores[area]}
        previous={latestDetails(data.areaDetails).get(area) ?? null}
        onCancel={leave}
        onDone={(detail) => {
          addAreaDetail(detail);
          leave();
        }}
      />
    </Screen>
  );
}
