import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useState } from "react";
import { FlatList, StyleSheet, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { useApp } from "~/app-state";
import { siteUrl } from "~/site";
import { strings } from "~/strings";
import { Icon, ltr, SiteImage, Tap, Text } from "~/ui";
import { openedShots } from "~/viewer";

const MAX_ZOOM = 4;

export default function Photos() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { locale } = useApp();
  const params = useLocalSearchParams<{ index?: string }>();
  const [shots] = useState(openedShots);
  const [index, setIndex] = useState(
    Math.min(Math.max(Number(params.index) || 0, 0), shots.length - 1),
  );
  const [zoomed, setZoomed] = useState(false);
  const caption = shots[index]?.caption;
  // Up or down puts the photo away: it follows the finger, the page shows.
  const lift = useSharedValue(0);
  const close = () => router.back();
  const putAway = Gesture.Pan()
    .enabled(!zoomed)
    .maxPointers(1)
    .activeOffsetY([-14, 14])
    .failOffsetX([-14, 14])
    .onUpdate((event) => lift.set(event.translationY))
    .onEnd((event) => {
      const way = Math.sign(event.translationY);
      if (
        Math.abs(event.translationY) < height * 0.14 &&
        event.velocityY * way < 700
      ) {
        lift.set(withTiming(0));
        return;
      }
      lift.set(
        withTiming(way * height, { duration: 180 }, () => scheduleOnRN(close)),
      );
    })
    .onFinalize((_, done) => {
      if (!done) lift.set(withTiming(0));
    });
  const moved = useAnimatedStyle(() => ({
    transform: [{ translateY: lift.get() }],
  }));
  const shade = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(1, Math.abs(lift.get()) / (height * 0.6)),
  }));
  const extras = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(1, Math.abs(lift.get()) / 80),
  }));
  return (
    <View style={{ flex: 1 }}>
      <StatusBar style="light" />
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: "#000000" }, shade]}
      />
      <GestureDetector gesture={putAway}>
        <Animated.View testID="photos" style={[{ flex: 1 }, moved]}>
          <FlatList
            data={shots}
            horizontal
            pagingEnabled
            scrollEnabled={!zoomed}
            initialScrollIndex={Math.max(index, 0)}
            getItemLayout={(_, item) => ({
              index: item,
              length: width,
              offset: width * item,
            })}
            keyExtractor={(shot, item) => `${item}:${shot.path}`}
            showsHorizontalScrollIndicator={false}
            windowSize={3}
            onMomentumScrollEnd={(event) =>
              setIndex(Math.round(event.nativeEvent.contentOffset.x / width))
            }
            renderItem={({ item, index: position }) => (
              <View style={{ height, width }}>
                {item.video ? (
                  <Video path={item.video} active={position === index} />
                ) : (
                  <Zoomable
                    path={item.path}
                    width={width}
                    height={height}
                    onZoom={setZoomed}
                  />
                )}
              </View>
            )}
          />
        </Animated.View>
      </GestureDetector>
      <Animated.View style={[styles.top, { top: insets.top + 8 }, extras]}>
        <Tap
          onPress={close}
          testID="photos-close"
          accessibilityLabel={strings[locale].close}
          style={styles.close}
        >
          <Icon name="close" color="#ffffff" />
        </Tap>
        {shots.length > 1 && (
          <Text style={styles.count}>
            {ltr(`${index + 1} / ${shots.length}`)}
          </Text>
        )}
        <View style={{ width: 44 }} />
      </Animated.View>
      {Boolean(caption) && !shots[index].video && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.caption,
            { paddingBottom: insets.bottom + 16 },
            extras,
          ]}
        >
          <Text style={{ color: "#ffffff", textAlign: "center" }}>
            {caption}
          </Text>
        </Animated.View>
      )}
    </View>
  );
}

function Video({ path, active }: { path: string; active: boolean }) {
  const player = useVideoPlayer(siteUrl(path));
  useEffect(() => {
    if (active) player.play();
    else player.pause();
  }, [active, player]);
  return (
    <VideoView
      player={player}
      contentFit="contain"
      nativeControls
      style={{ flex: 1, marginVertical: 72 }}
    />
  );
}

function Zoomable({
  path,
  width,
  height,
  onZoom,
}: {
  path: string;
  width: number;
  height: number;
  onZoom: (zoomed: boolean) => void;
}) {
  const [big, setBig] = useState(false);
  const scale = useSharedValue(1);
  const start = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);

  function report(next: boolean) {
    setBig(next);
    onZoom(next);
  }
  const settle = () => {
    "worklet";
    if (scale.get() <= 1.05) {
      scale.set(withTiming(1));
      x.set(withTiming(0));
      y.set(withTiming(0));
      scheduleOnRN(report, false);
      return;
    }
    const maxX = (width * (scale.get() - 1)) / 2;
    const maxY = (height * (scale.get() - 1)) / 2;
    x.set(withTiming(Math.min(maxX, Math.max(-maxX, x.get()))));
    y.set(withTiming(Math.min(maxY, Math.max(-maxY, y.get()))));
    scheduleOnRN(report, true);
  };
  const pinch = Gesture.Pinch()
    .onStart(() => start.set(scale.get()))
    .onUpdate((event) =>
      scale.set(Math.min(MAX_ZOOM, Math.max(0.8, start.get() * event.scale))),
    )
    .onEnd(settle);
  const pan = Gesture.Pan()
    .enabled(big)
    .onStart(() => {
      startX.set(x.get());
      startY.set(y.get());
    })
    .onUpdate((event) => {
      x.set(startX.get() + event.translationX);
      y.set(startY.get() + event.translationY);
    })
    .onEnd(settle);
  const twice = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      const zoomIn = scale.get() <= 1.05;
      scale.set(withTiming(zoomIn ? 2.5 : 1));
      x.set(withTiming(0));
      y.set(withTiming(0));
      scheduleOnRN(report, zoomIn);
    });
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.get() },
      { translateY: y.get() },
      { scale: scale.get() },
    ],
  }));
  return (
    <GestureDetector gesture={Gesture.Simultaneous(pinch, pan, twice)}>
      <Animated.View style={[{ flex: 1 }, style]}>
        <SiteImage path={path} contentFit="contain" style={{ flex: 1 }} />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  caption: {
    backgroundColor: "rgba(0,0,0,0.45)",
    bottom: 0,
    end: 0,
    paddingHorizontal: 24,
    paddingTop: 14,
    position: "absolute",
    start: 0,
  },
  close: {
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.45)",
    borderRadius: 22,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  count: { color: "#ffffff" },
  top: {
    alignItems: "center",
    end: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    position: "absolute",
    start: 12,
  },
});
