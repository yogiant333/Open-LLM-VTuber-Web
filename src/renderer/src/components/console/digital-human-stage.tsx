import {
  Badge,
  Box,
  Button,
  HStack,
  Input,
  Spinner,
  Stack,
  Text,
  VStack,
} from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Live2D } from "@/components/canvas/live2d";
import { useAvatarRenderer } from "@/context/avatar-renderer-context";
import { AvatarRendererMode } from "@/types/avatar-renderer";

const rendererModes: Array<{ mode: AvatarRendererMode; label: string }> = [
  { mode: "live2d", label: "Live2D" },
  { mode: "livetalking", label: "LiveTalking" },
  { mode: "ue5", label: "UE5" },
];

function getStatusPalette(status: string) {
  if (status === "error") {
    return "red";
  }

  if (status === "ready" || status === "speaking") {
    return "teal";
  }

  if (status === "connecting") {
    return "blue";
  }

  return "gray";
}

function LiveTalkingVideo() {
  const { liveTalkingStream } = useAvatarRenderer();
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;

    if (!video) {
      return undefined;
    }

    video.srcObject = liveTalkingStream;

    return () => {
      if (video.srcObject === liveTalkingStream) {
        video.srcObject = null;
      }
    };
  }, [liveTalkingStream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      controls={false}
      style={{
        width: "100%",
        height: "100%",
        objectFit: "cover",
        background: "#111827",
        display: "block",
      }}
    />
  );
}

function Live2DStageSlot() {
  const { t } = useTranslation();
  const hostRef = useRef<HTMLDivElement>(null);
  const [canMountLive2D, setCanMountLive2D] = useState(false);

  useEffect(() => {
    const updateMountState = () => {
      const existingCanvas = document.getElementById("canvas");
      setCanMountLive2D(
        !existingCanvas || Boolean(hostRef.current?.contains(existingCanvas)),
      );
    };

    updateMountState();
    const frame = window.requestAnimationFrame(updateMountState);
    const observer = new MutationObserver(updateMountState);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return (
    <Box ref={hostRef} h="100%" w="100%" minH="0" position="relative">
      {canMountLive2D ? (
        <Live2D stageMode />
      ) : (
        <VStack h="100%" justify="center" gap="2" px="6" textAlign="center">
          <Text fontWeight="semibold" color="gray.700">
            {t("console.stage.live2dMountedTitle")}
          </Text>
          <Text
            fontSize="sm"
            color="gray.500"
            maxW="420px"
            overflowWrap="anywhere"
          >
            {t("console.stage.live2dMountedDescription")}
          </Text>
        </VStack>
      )}
    </Box>
  );
}

export function DigitalHumanStage() {
  const { t } = useTranslation();
  const {
    mode,
    status,
    statusMessage,
    liveTalking,
    ue5,
    liveTalkingStream,
    setMode,
    setUe5Config,
    connectLiveTalking,
  } = useAvatarRenderer();
  const isConnectingLiveTalking =
    mode === "livetalking" && status === "connecting";

  const handleConnectLiveTalking = () => {
    connectLiveTalking().catch((error) => {
      console.error("LiveTalking connection failed:", error);
    });
  };

  return (
    <Box
      h="100%"
      minH="0"
      bg="white"
      border="1px solid"
      borderColor="gray.200"
      borderRadius="8px"
      overflow="hidden"
      display="flex"
      flexDirection="column"
    >
      <Stack
        direction={{ base: "column", md: "row" }}
        justify="space-between"
        align={{ base: "stretch", md: "flex-start" }}
        gap="3"
        px="4"
        py="3"
        borderBottom="1px solid"
        borderColor="gray.100"
      >
        <HStack gap="2" flexWrap="wrap" minW="0">
          {rendererModes.map((item) => (
            <Button
              key={item.mode}
              size="sm"
              minW="0"
              px="3"
              whiteSpace="nowrap"
              variant={mode === item.mode ? "solid" : "outline"}
              colorPalette={mode === item.mode ? "teal" : "gray"}
              onClick={() => setMode(item.mode)}
            >
              {item.label}
            </Button>
          ))}
        </HStack>
        <HStack
          gap="2"
          justify={{ base: "flex-start", md: "flex-end" }}
          minW="0"
          maxW={{ base: "100%", md: "55%" }}
          flex={{ base: "initial", md: "1" }}
          flexWrap="wrap"
        >
          <Badge colorPalette={getStatusPalette(status)} flexShrink="0">
            {status}
          </Badge>
          <Text
            fontSize="xs"
            color={status === "error" ? "red.600" : "gray.600"}
            lineClamp={2}
            textAlign="right"
            overflowWrap="anywhere"
          >
            {statusMessage}
          </Text>
        </HStack>
      </Stack>

      <Box flex="1" minH="0" bg="gray.50" position="relative" overflow="hidden">
        <Box
          position="absolute"
          inset="0"
          visibility={mode === "live2d" ? "visible" : "hidden"}
          pointerEvents={mode === "live2d" ? "auto" : "none"}
        >
          <Live2DStageSlot />
        </Box>

        {mode === "livetalking" && (
          <VStack
            h="100%"
            gap="0"
            align="stretch"
            position="absolute"
            inset="0"
          >
            <Box flex="1" w="100%" minH="0" position="relative">
              <LiveTalkingVideo />
              {!liveTalkingStream && (
                <VStack
                  position="absolute"
                  inset="0"
                  justify="center"
                  gap="2"
                  bg="rgba(17, 24, 39, 0.72)"
                  color="white"
                  px="6"
                  textAlign="center"
                >
                  {isConnectingLiveTalking && <Spinner size="sm" />}
                  <Text fontSize="sm" fontWeight="semibold">
                    {isConnectingLiveTalking
                      ? t("console.stage.liveTalkingConnecting")
                      : t("console.stage.liveTalkingDisconnected")}
                  </Text>
                  <Text fontSize="xs" color="gray.200" lineClamp={2}>
                    {statusMessage}
                  </Text>
                </VStack>
              )}
            </Box>
            <HStack
              w="100%"
              p="3"
              gap="3"
              borderTop="1px solid"
              borderColor="gray.200"
              bg="white"
              align="center"
            >
              <Button
                size="sm"
                colorPalette="teal"
                loading={isConnectingLiveTalking}
                onClick={handleConnectLiveTalking}
                minW="fit-content"
                whiteSpace="normal"
                lineHeight="1.2"
              >
                {t("console.stage.connectLiveTalking")}
              </Button>
              <Text
                fontSize="sm"
                color="gray.600"
                minW="0"
                lineClamp={2}
                overflowWrap="anywhere"
              >
                {liveTalking.serviceUrl} · {liveTalking.avatarId}
              </Text>
            </HStack>
          </VStack>
        )}

        {mode === "ue5" && (
          <VStack
            h="100%"
            p="6"
            gap="4"
            align="stretch"
            minH="0"
            position="absolute"
            inset="0"
          >
            <VStack gap="1" textAlign="center" flexShrink="0">
              <Text fontWeight="semibold" color="gray.700">
                {t("console.stage.ue5PendingTitle")}
              </Text>
              <Text fontSize="sm" color="gray.500">
                {t("console.stage.ue5PendingDescription")}
              </Text>
            </VStack>
            <Input
              value={ue5.pixelStreamingUrl}
              onChange={(event) =>
                setUe5Config({
                  ...ue5,
                  pixelStreamingUrl: event.target.value,
                })
              }
              placeholder="http://localhost:80"
              maxW="420px"
              alignSelf="center"
              bg="white"
              flexShrink="0"
            />
            {ue5.pixelStreamingUrl && (
              <Box w="100%" flex="1" minH="0" bg="black" overflow="hidden">
                <iframe
                  src={ue5.pixelStreamingUrl}
                  title="UE5 Pixel Streaming"
                  style={{
                    width: "100%",
                    height: "100%",
                    border: 0,
                    display: "block",
                  }}
                />
              </Box>
            )}
          </VStack>
        )}
      </Box>
    </Box>
  );
}
